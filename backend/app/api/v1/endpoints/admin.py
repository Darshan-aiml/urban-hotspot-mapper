import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import desc, func

from app.api import deps
from app.db.session import get_db
from app.models.user import User
from app.models.report import Report
from app.models.audit import AuditLog
from app.schemas.user import UserResponse, UserUpdate
from app.schemas.audit import AuditLogResponse

router = APIRouter()


async def log_audit_action(
    db: AsyncSession,
    user_id: uuid.UUID,
    action: str,
    details: dict,
    request: Request
):
    """
    Helper function to log administrative actions to the database.
    """
    ip_address = request.client.host if request.client else None
    db_log = AuditLog(
        user_id=user_id,
        action=action,
        details=details,
        ip_address=ip_address
    )
    db.add(db_log)
    await db.flush()


@router.get("/users", response_model=List[UserResponse])
async def list_users(
    role: Optional[str] = Query(None, description="Filter by role"),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.check_role(["Admin"]))
):
    """
    List all users in the system. Admin access only.
    """
    query = select(User)
    if role:
        query = query.where(User.role == role)
    query = query.order_by(desc(User.created_at)).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.put("/users/{user_id}/role", response_model=UserResponse)
async def update_user_role(
    user_id: uuid.UUID,
    role_update: str = Query(..., description="New role: Citizen, Analyst, Moderator, Admin"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.check_role(["Admin"])),
    request: Request = None
):
    """
    Update a user's access control role. Admin access only.
    """
    allowed_roles = ["Citizen", "Analyst", "Moderator", "Admin"]
    if role_update not in allowed_roles:
         raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Allowed: {allowed_roles}"
        )

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    old_role = user.role
    user.role = role_update
    
    # Log to audit log
    await log_audit_action(
        db=db,
        user_id=current_user.id,
        action="update_user_role",
        details={"target_user_id": str(user_id), "old_role": old_role, "new_role": role_update},
        request=request
    )
    
    await db.flush()
    return user


@router.get("/audit-logs", response_model=List[AuditLogResponse])
async def list_audit_logs(
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.check_role(["Admin", "Moderator"]))
):
    """
    List platform audit logs. Admin and Moderator access only.
    """
    query = select(AuditLog).order_by(desc(AuditLog.timestamp)).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/reports/{report_id}/verify", status_code=status.HTTP_200_OK)
async def verify_report(
    report_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.check_role(["Moderator", "Admin"])),
    request: Request = None
):
    """
    Verify a carbon emission report. Triggers AI clustering re-eval.
    """
    result = await db.execute(select(Report).where(Report.id == report_id))
    report = result.scalars().first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    report.status = "Verified"
    
    # Create audit log
    await log_audit_action(
        db=db,
        user_id=current_user.id,
        action="verify_report",
        details={"report_id": str(report_id)},
        request=request
    )
    
    await db.flush()

    # Trigger Celery background workers for hotspot clustering
    try:
        from app.tasks.clustering import check_report_for_clustering
        check_report_for_clustering.delay(str(report.id))
    except Exception as e:
        print(f"Failed to queue background clustering: {e}")

    return {"message": f"Report {report_id} has been verified."}


@router.post("/reports/{report_id}/reject", status_code=status.HTTP_200_OK)
async def reject_report(
    report_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.check_role(["Moderator", "Admin"])),
    request: Request = None
):
    """
    Reject a report as spam or incorrect. Triggers hotspot clustering updates.
    """
    result = await db.execute(select(Report).where(Report.id == report_id))
    report = result.scalars().first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    report.status = "Rejected"
    
    # Clear hotspot association if any
    old_hotspot_id = report.hotspot_id
    report.hotspot_id = None
    
    # Create audit log
    await log_audit_action(
        db=db,
        user_id=current_user.id,
        action="reject_report",
        details={"report_id": str(report_id), "old_hotspot_id": str(old_hotspot_id) if old_hotspot_id else None},
        request=request
    )
    
    await db.flush()

    # Trigger Celery worker to re-evaluate the old hotspot clusters
    try:
        if old_hotspot_id:
             from app.tasks.clustering import check_report_for_clustering
             # We trigger a full re-clustering tasks to clean empty or shrinking hotspots
             check_report_for_clustering.delay(None)
    except Exception as e:
        print(f"Failed to queue background re-clustering: {e}")

    return {"message": f"Report {report_id} has been rejected."}
