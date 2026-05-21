import uuid
from datetime import datetime
from typing import List, Any
from sqlalchemy import String, Integer, Float, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from geoalchemy2 import Geometry

from app.db.base_class import Base


class Hotspot(Base):
    __tablename__ = "hotspots"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(String(1000), nullable=True)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    
    # centroid coordinates of the hotspot cluster
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    
    # PostGIS geometry point for spatial querying
    location: Mapped[Any] = mapped_column(
        Geometry(geometry_type="POINT", srid=4326), nullable=True
    )
    
    # spread radius in meters
    radius_meters: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    report_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    
    # severity score is average of reports' severity
    severity_score: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    # risk score is AI-derived environmental index (0 to 100)
    risk_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    
    # status: Active, Monitored, Resolved, Merged
    status: Mapped[str] = mapped_column(String(50), default="Active", nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )

    # Relationships
    reports = relationship("Report", back_populates="hotspot")
