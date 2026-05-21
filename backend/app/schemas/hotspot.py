import uuid
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel
from app.schemas.report import ReportResponse


class HotspotBase(BaseModel):
    title: str
    description: Optional[str] = None
    category: str
    latitude: float
    longitude: float
    radius_meters: float
    report_count: int
    severity_score: float
    risk_score: float
    status: str


class HotspotResponse(HotspotBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class HotspotWithReportsResponse(HotspotResponse):
    reports: List[ReportResponse] = []

    class Config:
        from_attributes = True
