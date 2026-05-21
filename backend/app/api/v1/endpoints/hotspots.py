import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import and_, desc, func
from geoalchemy2 import Geography
from geoalchemy2.functions import ST_DWithin, ST_GeomFromText

from app.api import deps
from app.db.session import get_db
from app.models.user import User
from app.models.hotspot import Hotspot
from app.models.report import Report
from app.schemas.hotspot import HotspotResponse, HotspotWithReportsResponse
from app.schemas.report import ReportResponse

router = APIRouter()


@router.get("/", response_model=List[HotspotResponse])
async def list_hotspots(
    category: Optional[str] = Query(None, description="Filter by category"),
    status: Optional[str] = Query(None, description="Filter by status (Active, Monitored, Resolved, Merged)"),
    min_severity: Optional[float] = Query(None, description="Minimum severity score"),
    search: Optional[str] = Query(None, description="Search keyword in title/description"),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
):
    """
    List hotspots with category, status, and severity scoring filters.
    """
    query = select(Hotspot)
    conditions = []

    if category:
        conditions.append(Hotspot.category == category)
    if status:
        conditions.append(Hotspot.status == status)
    if min_severity is not None:
        conditions.append(Hotspot.severity_score >= min_severity)
    if search:
        conditions.append(
            func.or_(
                Hotspot.title.ilike(f"%{search}%"),
                Hotspot.description.ilike(f"%{search}%")
            )
        )

    if conditions:
        query = query.where(and_(*conditions))

    query = query.order_by(desc(Hotspot.risk_score)).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/nearby", response_model=List[HotspotResponse])
async def get_nearby_hotspots(
    lat: float = Query(..., description="Latitude of location"),
    lng: float = Query(..., description="Longitude of location"),
    radius_km: float = Query(5.0, description="Radius in kilometers"),
    db: AsyncSession = Depends(get_db),
):
    """
    Get hotspots near a specific point. Useful for localized citizen notification.
    """
    radius_meters = radius_km * 1000.0
    center_point = ST_GeomFromText(f"POINT({lng} {lat})", 4326)
    
    query = select(Hotspot).where(
        ST_DWithin(
            func.cast(Hotspot.location, Geography),
            func.cast(center_point, Geography),
            radius_meters
        )
    ).order_by(desc(Hotspot.risk_score))
    
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{hotspot_id}", response_model=HotspotWithReportsResponse)
async def get_hotspot(hotspot_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """
    Get details of a hotspot and all linked citizen reports.
    """
    result = await db.execute(select(Hotspot).where(Hotspot.id == hotspot_id))
    hotspot = result.scalars().first()
    if not hotspot:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Hotspot not found"
        )
        
    # Query reports linked to this hotspot
    reports_result = await db.execute(
        select(Report).where(Report.hotspot_id == hotspot_id)
    )
    reports = reports_result.scalars().all()
    
    # Construct response
    response_data = HotspotWithReportsResponse.model_validate(hotspot)
    response_data.reports = [ReportResponse.model_validate(r) for r in reports]
    
    return response_data


@router.get("/{hotspot_id}/reports", response_model=List[ReportResponse])
async def get_hotspot_reports(
    hotspot_id: uuid.UUID, db: AsyncSession = Depends(get_db)
):
    """
    List reports inside a specific hotspot.
    """
    result = await db.execute(select(Report).where(Report.hotspot_id == hotspot_id))
    return result.scalars().all()


@router.post("/{hotspot_id}/resolve", response_model=HotspotResponse)
async def resolve_hotspot(
    hotspot_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    # Restricted to Analyst, Moderator, Admin
    current_user: User = Depends(deps.check_role(["Analyst", "Moderator", "Admin"]))
):
    """
    Mark a hotspot and all its grouped reports as resolved.
    """
    result = await db.execute(select(Hotspot).where(Hotspot.id == hotspot_id))
    hotspot = result.scalars().first()
    if not hotspot:
        raise HTTPException(status_code=404, detail="Hotspot not found")
        
    hotspot.status = "Resolved"
    hotspot.updated_at = datetime.utcnow()
    
    # Resolve all reports inside it
    reports_result = await db.execute(
        select(Report).where(Report.hotspot_id == hotspot_id)
    )
    reports = reports_result.scalars().all()
    for report in reports:
        report.status = "Resolved"
        report.updated_at = datetime.utcnow()
        
    await db.flush()
    return hotspot
