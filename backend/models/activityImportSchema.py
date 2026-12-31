# models/activity.py

from sqlalchemy import (
    Column, Integer, String, ForeignKey,
    Numeric, JSON, DateTime, func
)
from sqlalchemy.orm import relationship

from database.database import Base


class ActivityImport(Base):
    __tablename__ = "activity_imports"

    id = Column(Integer, primary_key=True, index=True)

    audit_id = Column(
        Integer,
        ForeignKey("audits.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    source_type = Column(String(50), nullable=False)
    # shopify, warehouse_report, manual

    file_path = Column(String(500), nullable=True)

    column_mapping = Column(JSON, nullable=True)

    import_status = Column(String(30), default="pending")

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    audit = relationship("Audit", back_populates="activity_imports")

    records = relationship(
        "ActivityRecord",
        back_populates="activity_import",
        cascade="all, delete-orphan"
    )


class ActivityRecord(Base):
    __tablename__ = "activity_records"

    id = Column(Integer, primary_key=True, index=True)

    activity_import_id = Column(
        Integer,
        ForeignKey("activity_imports.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    activity_key = Column(String(100), nullable=False)
    # orders, additional_items, packages, pallets, etc.

    quantity = Column(Numeric(14, 4), nullable=False)

    unit = Column(String(100), nullable=False)

    metadata_json = Column(JSON, nullable=True)

    activity_import = relationship(
        "ActivityImport",
        back_populates="records"
    )