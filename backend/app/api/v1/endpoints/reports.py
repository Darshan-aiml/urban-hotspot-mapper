import os
import uuid
from datetime import datetime
from typing import Optional, List
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
    UploadFile,
    File,
    Query,
)
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import and_, or_, desc, func
from geoalchemy2.functions import ST_DWithin, ST_GeomFromText, ST_Distance

from app.api import deps
from app.db.session import get_db
from app.models.user import User
from app.models.report import Report
from app.schemas.report import ReportCreate, ReportResponse, ReportUpdate
from app.core.config import settings

router = APIRouter()


@router.post("/", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
async def create_report(
    report_in: ReportCreate,
    db: AsyncSession = Depends(get_db),
    # Optional authentication
    token: Optional[str] = Depends(deps.oauth2_scheme),
):
    """
    Submit a citizen report. If token is provided, link report to user.
    """
    user_id = None
    if token:
        try:
            current_user = await deps.get_current_user(db=db, token=token)
            user_id = current_user.id
        except HTTPException:
            # Token is invalid or expired, continue as anonymous
            pass

    # Create WKT point from coordinates
    wkt_point = f"POINT({report_in.longitude} {report_in.latitude})"

    db_report = Report(
        title=report_in.title,
        description=report_in.description,
        category=report_in.category,
        severity=report_in.severity,
        latitude=report_in.latitude,
        longitude=report_in.longitude,
        location=wkt_point, # GeoAlchemy2 converts WKT string automatically
        is_anonymous=report_in.is_anonymous,
        user_id=user_id if not report_in.is_anonymous else None,
        status="Pending",
    )
    db.add(db_report)
    await db.flush()
    
    # Trigger Celery background workers for hotspot duplicate checks and AI scoring
    try:
        from app.tasks.clustering import check_report_for_clustering
        # We can delay the task asynchronously
        check_report_for_clustering.delay(str(db_report.id))
    except Exception as e:
        # Fallback if Celery/Redis is not running in test mode
        print(f"Failed to queue background clustering: {e}")

    return db_report


@router.post("/upload")
async def upload_media(
    file: UploadFile = File(...),
    # Require login to prevent spam uploads
    current_user: User = Depends(deps.get_current_user),
):
    """
    Upload media files (images/videos) associated with a carbon emission report.
    """
    # Check file extension
    allowed_extensions = {".jpg", ".jpeg", ".png", ".webp", ".mp4", ".mov"}
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in allowed_extensions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type. Allowed: {allowed_extensions}"
        )

    # Validate size (10MB limit)
    contents = await file.read()
    if len(contents) > settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds maximum size limit of {settings.MAX_UPLOAD_SIZE_MB}MB"
        )
    await file.seek(0) # reset pointer

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    unique_filename = f"{uuid.uuid4()}{file_ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, unique_filename)

    with open(file_path, "wb") as f:
        f.write(contents)

    # Return URL of file
    media_url = f"/uploads/{unique_filename}"
    return {"media_url": media_url}


@router.get("/", response_model=List[ReportResponse])
async def list_reports(
    category: Optional[str] = Query(None, description="Filter by report category"),
    status: Optional[str] = Query(None, description="Filter by status (Pending, Verified, Rejected, Resolved)"),
    severity: Optional[int] = Query(None, ge=1, le=5, description="Filter by exact severity"),
    lat: Optional[float] = Query(None, description="Geospatial center latitude"),
    lng: Optional[float] = Query(None, description="Geospatial center longitude"),
    radius_km: Optional[float] = Query(None, description="Geospatial radius search limit in kilometers"),
    search: Optional[str] = Query(None, description="Search keyword in title/description"),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
):
    """
    List reports with filters, text search, server pagination, and geospatial querying.
    """
    query = select(Report)
    conditions = []

    if category:
        conditions.append(Report.category == category)
    if status:
        conditions.append(Report.status == status)
    if severity:
        conditions.append(Report.severity == severity)
        
    if search:
        search_filter = or_(
            Report.title.ilike(f"%{search}%"),
            Report.description.ilike(f"%{search}%")
        )
        conditions.append(search_filter)

    # Geospatial filter: reports within radius of (lat, lng)
    if lat is not None and lng is not None and radius_km is not None:
        # Convert radius from km to meters
        radius_meters = radius_km * 1000.0
        # PostGIS ST_DWithin queries (uses spatial index)
        # ST_GeomFromText expects longitude first
        center_point = ST_GeomFromText(f"POINT({lng} {lat})", 4326)
        
        # In PostGIS, geometry measurements depend on the coordinate system.
        # We cast location and center_point to geography type to get distance in meters.
        from geoalchemy2 import Geography
        conditions.append(
            func.ST_DWithin(
                func.cast(Report.location, Geography), 
                func.cast(center_point, Geography), 
                radius_meters
            )
        )

    if conditions:
        query = query.where(and_(*conditions))

    # Order by newest
    query = query.order_by(desc(Report.created_at)).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{report_id}", response_model=ReportResponse)
async def get_report(report_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """
    Get detailed information about a report.
    """
    result = await db.execute(select(Report).where(Report.id == report_id))
    report = result.scalars().first()
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Report not found"
        )
    return report


@router.put("/{report_id}", response_model=ReportResponse)
async def update_report(
    report_id: uuid.UUID,
    report_in: ReportUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """
    Update standard fields or status of a report. Access control is role-restricted.
    """
    result = await db.execute(select(Report).where(Report.id == report_id))
    db_report = result.scalars().first()
    if not db_report:
        raise HTTPException(status_code=404, detail="Report not found")

    # Author/Citizen can update draft details if status is Pending
    # Staff (Analyst, Moderator, Admin) can update everything, including status
    is_staff = current_user.role in ["Analyst", "Moderator", "Admin"]
    is_owner = db_report.user_id == current_user.id
    
    if not is_staff and not is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to update this report."
        )

    if not is_staff and db_report.status != "Pending":
         raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot edit report once it has been processed."
        )

    update_data = report_in.model_dump(exclude_unset=True)
    
    # Restrict status changes to staff only
    if "status" in update_data and not is_staff:
        del update_data["status"]
        
    # Restrict hotspot assignment to staff only
    if "hotspot_id" in update_data and not is_staff:
        del update_data["hotspot_id"]

    for field, value in update_data.items():
        if field == "longitude" or field == "latitude":
            setattr(db_report, field, value)
            db_report.location = f"POINT({db_report.longitude} {db_report.latitude})"
        else:
            setattr(db_report, field, value)

    await db.flush()
    return db_report


@router.delete("/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_report(
    report_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    # Only Moderator or Admin can delete reports
    current_user: User = Depends(deps.check_role(["Moderator", "Admin"]))
):
    """
    Delete a citizen report. Restricted to Moderator and Admin roles.
    """
    result = await db.execute(select(Report).where(Report.id == report_id))
    report = result.scalars().first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    await db.delete(report)
    await db.flush()
    return None
