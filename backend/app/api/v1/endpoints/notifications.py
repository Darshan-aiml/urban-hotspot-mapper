import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import and_, or_, desc, func

from app.api import deps
from app.db.session import get_db
from app.models.user import User
from app.models.audit import Notification
from app.schemas.audit import NotificationResponse

router = APIRouter()


@router.get("/", response_model=List[NotificationResponse])
async def list_notifications(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user),
    limit: int = 50
):
    """
    List notifications for the logged-in user. Global notifications are also included.
    """
    query = (
        select(Notification)
        .where(
            or_(
                Notification.user_id == current_user.id,
                Notification.user_id == None  # Global announcements
            )
        )
        .order_by(desc(Notification.created_at))
        .limit(limit)
    )
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/{notification_id}/read", response_model=NotificationResponse)
async def mark_notification_read(
    notification_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """
    Mark a specific notification as read.
    """
    result = await db.execute(
        select(Notification).where(
            and_(
                Notification.id == notification_id,
                or_(
                    Notification.user_id == current_user.id,
                    Notification.user_id == None
                )
            )
        )
    )
    notification = result.scalars().first()
    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found"
        )
        
    notification.is_read = True
    await db.flush()
    return notification


@router.post("/read-all", status_code=status.HTTP_200_OK)
async def mark_all_notifications_read(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """
    Mark all notifications for the current user as read.
    """
    result = await db.execute(
        select(Notification).where(
            and_(
                Notification.user_id == current_user.id,
                Notification.is_read == False
            )
        )
    )
    unread_notifications = result.scalars().all()
    for notification in unread_notifications:
        notification.is_read = True
        
    await db.flush()
    return {"message": f"All ({len(unread_notifications)}) notifications marked as read."}


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_notification(
    notification_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(deps.get_current_user)
):
    """
    Delete a notification.
    """
    result = await db.execute(
        select(Notification).where(
            and_(
                Notification.id == notification_id,
                Notification.user_id == current_user.id
            )
        )
    )
    notification = result.scalars().first()
    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found"
        )
        
    await db.delete(notification)
    await db.flush()
    return None
