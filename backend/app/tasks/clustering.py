import asyncio
import json
import logging
import uuid
from collections import Counter
from datetime import datetime, timedelta
from typing import Optional

import numpy as np
import redis
from sklearn.cluster import DBSCAN
from sqlalchemy import select, and_, delete, update, text, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.celery_app import celery_app
from app.core.config import settings
from app.db.session import SessionLocal
from app.models.hotspot import Hotspot
from app.models.report import Report
from app.models.user import User
from app.models.audit import Notification

logger = logging.getLogger(__name__)


# Helper to run async db calls inside Celery sync worker thread
def run_async(coro):
    return asyncio.get_event_loop().run_until_complete(coro)


@celery_app.task(name="check_report_for_clustering")
def check_report_for_clustering(report_id_str: Optional[str] = None):
    """
    Celery task running DBSCAN clustering on active carbon reports.
    Triggered when a report is created/updated/verified/rejected.
    """
    logger.info("Starting background report re-clustering process...")
    return run_async(async_clustering_process(report_id_str))


async def async_clustering_process(report_id_str: Optional[str] = None):
    async with SessionLocal() as db:
        try:
            # 1. If a specific report was submitted, run spam & duplicate check
            if report_id_str:
                report_id = uuid.UUID(report_id_str)
                await run_pre_processing_checks(db, report_id)

            # 2. Fetch all reports that are verified or pending (active, not resolved/rejected)
            result = await db.execute(
                select(Report).where(
                    Report.status.in_(["Verified", "Pending"])
                )
            )
            reports = result.scalars().all()
            
            if len(reports) < 3:
                logger.info("Not enough active reports to perform clustering (need at least 3).")
                # Reset all hotspot links if reports are too few
                await db.execute(
                    update(Report).values(hotspot_id=None)
                )
                await db.execute(
                    delete(Hotspot).where(Hotspot.status == "Active")
                )
                await db.commit()
                # Notify UI to refresh anyway
                publish_ui_update({"event": "MAP_UPDATED"})
                return "Not enough reports for clustering"

            # 3. Compile report coords
            coords = np.array([[r.latitude, r.longitude] for r in reports])
            
            # DBSCAN Parameters
            # eps = 0.001 is roughly 110 meters. min_samples = 3
            dbscan = DBSCAN(eps=0.001, min_samples=3, metric="euclidean")
            labels = dbscan.fit_predict(coords)
            
            # 4. Clear current active hotspots (to rebuild them dynamically)
            # Set reports referencing active hotspots to null
            active_hotspots_query = select(Hotspot.id).where(Hotspot.status == "Active")
            active_hotspots_result = await db.execute(active_hotspots_query)
            active_ids = active_hotspots_result.scalars().all()
            
            if active_ids:
                await db.execute(
                    update(Report)
                    .where(Report.hotspot_id.in_(active_ids))
                    .values(hotspot_id=None)
                )
                await db.execute(
                    delete(Hotspot).where(Hotspot.id.in_(active_ids))
                )
            
            # 5. Create new Hotspots based on clustered labels
            unique_labels = set(labels)
            created_hotspots_count = 0
            
            for label in unique_labels:
                if label == -1:
                    # Noise (unclustered reports)
                    continue
                
                # Get indices of reports in this cluster
                indices = np.where(labels == label)[0]
                cluster_reports = [reports[idx] for idx in indices]
                
                # Compute centroid
                cluster_coords = coords[indices]
                centroid_lat = float(np.mean(cluster_coords[:, 0]))
                centroid_lng = float(np.mean(cluster_coords[:, 1]))
                
                # Find dominant category
                categories = [r.category for r in cluster_reports]
                category_counter = Counter(categories)
                dominant_category = category_counter.most_common(1)[0][0]
                
                # Calculate average severity
                avg_severity = float(np.mean([r.severity for r in cluster_reports]))
                
                # Calculate AI Environmental Risk Score (0-100)
                # Weighted based on density (number of reports) and severity
                report_count = len(cluster_reports)
                category_weight = get_category_weight(dominant_category)
                raw_risk = (report_count * 5) + (avg_severity * 12) * category_weight
                risk_score = min(100.0, max(10.0, raw_risk))
                
                # Spread radius (max distance in meters)
                radius_meters = calculate_max_radius(centroid_lat, centroid_lng, cluster_reports)
                
                # Insert Hotspot record
                db_hotspot = Hotspot(
                    title=f"Carbon Hazard Zone ({dominant_category.title()})",
                    description=f"Automated AI cluster grouping {report_count} active citizen reports of {dominant_category}.",
                    category=dominant_category,
                    latitude=centroid_lat,
                    longitude=centroid_lng,
                    location=f"POINT({centroid_lng} {centroid_lat})",
                    radius_meters=radius_meters,
                    report_count=report_count,
                    severity_score=round(avg_severity, 2),
                    risk_score=round(risk_score, 2),
                    status="Active"
                )
                db.add(db_hotspot)
                await db.flush()
                
                # Assign reports to this hotspot
                report_ids = [r.id for r in cluster_reports]
                await db.execute(
                    update(Report)
                    .where(Report.id.in_(report_ids))
                    .values(hotspot_id=db_hotspot.id)
                )
                
                created_hotspots_count += 1
                
                # Create nearby citizen notifications if risk is high
                if risk_score > 60:
                    await notify_nearby_users(db, db_hotspot)

            await db.commit()
            logger.info(f"Clustering complete. Created {created_hotspots_count} active hotspots.")
            
            # 6. Publish real-time WS alert
            publish_ui_update({
                "event": "MAP_UPDATED",
                "hotspots_count": created_hotspots_count,
                "timestamp": datetime.utcnow().isoformat()
            })
            
            return f"Clustering succeeded. Created {created_hotspots_count} hotspots."
            
        except Exception as e:
            await db.rollback()
            logger.error(f"Error during background clustering: {e}")
            raise e


async def run_pre_processing_checks(db: AsyncSession, report_id: uuid.UUID):
    """
    Checks if a report is a duplicate or part of an anomaly (spam).
    """
    result = await db.execute(select(Report).where(Report.id == report_id))
    report = result.scalars().first()
    if not report:
        return

    # A. Duplicate detection (within 100 meters, same category, submitted in last 24h)
    time_limit = datetime.utcnow() - timedelta(hours=24)
    duplicate_query = select(Report).where(
        and_(
            Report.id != report.id,
            Report.category == report.category,
            Report.status.in_(["Pending", "Verified"]),
            Report.created_at >= time_limit,
            # Simple distance approximation: ~100m is roughly 0.001 degrees
            func.abs(Report.latitude - report.latitude) < 0.001,
            func.abs(Report.longitude - report.longitude) < 0.001
        )
    )
    dup_result = await db.execute(duplicate_query)
    duplicate = dup_result.scalars().first()
    
    if duplicate:
        logger.info(f"Report {report.id} flagged as duplicate of {duplicate.id}")
        report.status = "Duplicate"
        # If the existing duplicate belongs to a hotspot, link this one too!
        if duplicate.hotspot_id:
            report.hotspot_id = duplicate.hotspot_id
        await db.flush()
        return

    # B. User spam detection: limit citizen reports to 5 per hour
    if report.user_id:
        hour_limit = datetime.utcnow() - timedelta(hours=1)
        user_reports_query = select(func.count(Report.id)).where(
            and_(
                Report.user_id == report.user_id,
                Report.created_at >= hour_limit
            )
        )
        count_result = await db.execute(user_reports_query)
        recent_count = count_result.scalar() or 0
        
        if recent_count > 5:
            logger.warning(f"User {report.user_id} triggered spam rate limiting (submitted {recent_count} reports).")
            # Auto-reject report as suspected spam
            report.status = "Rejected"
            await db.flush()


def get_category_weight(category: str) -> float:
    """
    Category weighting factors based on carbon concentration.
    """
    weights = {
        "industrial smoke": 1.5,
        "waste burning": 1.3,
        "traffic congestion": 1.1,
        "illegal dumping": 1.2,
        "energy wastage": 0.8,
        "construction dust": 1.0
    }
    return weights.get(category.lower(), 1.0)


def calculate_max_radius(center_lat: float, center_lng: float, reports: list) -> float:
    """
    Calculate maximum spread radius of cluster in meters.
    """
    max_dist_deg = 0.0
    for r in reports:
        dist = np.sqrt((r.latitude - center_lat)**2 + (r.longitude - center_lng)**2)
        if dist > max_dist_deg:
            max_dist_deg = dist
            
    # Roughly convert degrees to meters (~111,320 meters per degree)
    radius_meters = max_dist_deg * 111320.0
    return max(100.0, min(1000.0, radius_meters)) # clip between 100m and 1km


async def notify_nearby_users(db: AsyncSession, hotspot: Hotspot):
    """
    Find users who live near the new high-risk hotspot and create notifications.
    For this citizen demo, we simulate notification generation for active users.
    """
    # Select active citizens
    users_result = await db.execute(select(User).where(User.is_active == True))
    users = users_result.scalars().all()
    
    for user in users:
        # In a real environment, we'd check if user's location is within hotspot.radius
        # Here we generate an alert for analysts/moderators and selected citizens.
        if user.role in ["Admin", "Moderator", "Analyst"]:
            alert = Notification(
                user_id=user.id,
                title="High-Risk Hotspot Alert",
                message=f"A high-risk carbon hotspot ({hotspot.category}) has formed with score {hotspot.risk_score}.",
                is_read=False
            )
            db.add(alert)
    await db.flush()


def publish_ui_update(data: dict):
    """
    Publishes a message to Redis pub/sub channel.
    """
    try:
        r = redis.Redis.from_url(settings.REDIS_URL)
        r.publish("carbon_updates", json.dumps(data))
    except Exception as e:
        logger.error(f"Failed to publish UI update to Redis: {e}")
