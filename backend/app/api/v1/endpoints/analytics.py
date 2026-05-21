import csv
import io
from typing import List, Optional
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func, desc, and_

from app.api import deps
from app.db.session import get_db
from app.models.user import User
from app.models.report import Report
from app.models.hotspot import Hotspot

router = APIRouter()


@router.get("/summary")
async def get_summary_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """
    Retrieve platform-wide summary statistics (Total Reports, Verified, Resolved, Active Hotspots, Average Severity).
    """
    # Count reports by status
    status_counts_query = select(Report.status, func.count(Report.id)).group_by(Report.status)
    status_counts_result = await db.execute(status_counts_query)
    status_counts = {r[0]: r[1] for r in status_counts_result.all()}
    
    total_reports = sum(status_counts.values())
    
    # Active hotspots count
    hotspots_query = select(func.count(Hotspot.id)).where(Hotspot.status == "Active")
    hotspots_result = await db.execute(hotspots_query)
    active_hotspots = hotspots_result.scalar() or 0

    # User count
    users_query = select(func.count(User.id))
    users_result = await db.execute(users_query)
    total_users = users_result.scalar() or 0

    # Average severity score
    avg_severity_query = select(func.avg(Report.severity))
    avg_severity_result = await db.execute(avg_severity_query)
    avg_severity = float(avg_severity_result.scalar() or 0.0)

    # Average risk score
    avg_risk_query = select(func.avg(Hotspot.risk_score))
    avg_risk_result = await db.execute(avg_risk_query)
    avg_risk = float(avg_risk_result.scalar() or 0.0)

    return {
        "total_reports": total_reports,
        "pending_reports": status_counts.get("Pending", 0),
        "verified_reports": status_counts.get("Verified", 0),
        "resolved_reports": status_counts.get("Resolved", 0),
        "rejected_reports": status_counts.get("Rejected", 0),
        "active_hotspots": active_hotspots,
        "total_citizens": total_users,
        "average_severity": round(avg_severity, 2),
        "average_risk_score": round(avg_risk, 2),
    }


@router.get("/category-breakdown")
async def get_category_breakdown(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """
    Get breakdown of reports by environmental category.
    """
    query = select(Report.category, func.count(Report.id), func.avg(Report.severity)).group_by(Report.category)
    result = await db.execute(query)
    
    breakdown = []
    for row in result.all():
        breakdown.append({
            "category": row[0],
            "count": row[1],
            "average_severity": round(float(row[2] or 0.0), 2)
        })
        
    return breakdown


@router.get("/trends")
async def get_trends(
    days: int = Query(30, description="Number of days to trace back"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """
    Get daily counts of reports submitted in the last N days.
    """
    start_date = datetime.utcnow() - timedelta(days=days)
    
    # We truncate date to day
    query = (
        select(
            func.date_trunc("day", Report.created_at).label("day"),
            func.count(Report.id).label("count")
        )
        .where(Report.created_at >= start_date)
        .group_by("day")
        .order_by("day")
    )
    result = await db.execute(query)
    
    trends = []
    # Fill in potential zero days
    date_map = {r[0].date() if isinstance(r[0], datetime) else r[0]: r[1] for r in result.all()}
    
    current_day = start_date.date()
    today = datetime.utcnow().date()
    while current_day <= today:
        trends.append({
            "date": current_day.isoformat(),
            "count": date_map.get(current_day, 0)
        })
        current_day += timedelta(days=1)
        
    return trends


@router.get("/export-csv")
async def export_csv(
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.check_role(["Analyst", "Moderator", "Admin"]))
):
    """
    Export reports as a CSV stream. Restricted to dashboard staff roles.
    """
    query = select(Report)
    conditions = []
    
    if category:
        conditions.append(Report.category == category)
    if status:
        conditions.append(Report.status == status)
        
    if conditions:
        query = query.where(and_(*conditions))
        
    query = query.order_by(desc(Report.created_at))
    result = await db.execute(query)
    reports = result.scalars().all()

    # Generate CSV stream in memory
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Headers
    writer.writerow([
        "ID", "Title", "Category", "Severity", "Latitude", "Longitude", 
        "Status", "Media URL", "Is Anonymous", "Created At"
    ])
    
    for report in reports:
        writer.writerow([
            str(report.id),
            report.title,
            report.category,
            report.severity,
            report.latitude,
            report.longitude,
            report.status,
            report.media_url or "",
            report.is_anonymous,
            report.created_at.isoformat()
        ])
        
    output.seek(0)
    
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode("utf-8")),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=reports_export.csv"}
    )


@router.get("/export-pdf")
async def export_pdf(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.check_role(["Analyst", "Moderator", "Admin"]))
):
    """
    Download a summary PDF report. 
    In production, this generates a formatted report (e.g., using reportlab or weasyprint).
    For this implementation, we return a mock PDF with plain text content to demonstrate formatting.
    """
    # A simple mock PDF structure
    pdf_buffer = io.BytesIO()
    
    # Simple plain text representation representing PDF formatting
    summary = f"""%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [ 3 0 R ] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 612 792 ] /Contents 4 0 R /Resources << >> >>
endobj
4 0 obj
<< /Length 200 >>
stream
BT
/F1 12 Tf
70 700 Td
(Urban Carbon Hotspot Mapper Sustainability Report) Tj
0 -20 Td
(Generated on: {datetime.utcnow().isoformat()}) Tj
0 -20 Td
(This document outlines current emission hotspots and dashboard analytics.) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000056 00000 n 
0000000111 00000 n 
0000000212 00000 n 
trailer
<< /Size 5 /Root 1 0 R >>
startxref
462
%%EOF
"""
    pdf_buffer.write(summary.encode("ascii", errors="ignore"))
    pdf_buffer.seek(0)
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=sustainability_report.pdf"}
    )
