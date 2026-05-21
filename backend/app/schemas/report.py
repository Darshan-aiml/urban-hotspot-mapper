import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class ReportBase(BaseModel):
    title: str = Field(..., max_length=255)
    description: str = Field(..., max_length=1000)
    category: str = Field(..., description="Type of emission reported")
    severity: int = Field(1, ge=1, le=5, description="Severity from 1 to 5")
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    is_anonymous: bool = False


class ReportCreate(ReportBase):
    pass


class ReportUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    severity: Optional[int] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    media_url: Optional[str] = None
    is_anonymous: Optional[bool] = None
    status: Optional[str] = None # Pending, Verified, Rejected, Resolved
    hotspot_id: Optional[uuid.UUID] = None


class ReportResponse(ReportBase):
    id: uuid.UUID
    media_url: Optional[str] = None
    status: str
    user_id: Optional[uuid.UUID] = None
    hotspot_id: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
