# models/audit.py

from sqlalchemy import (
    Column, Integer, String, ForeignKey,
    DateTime, func, Date
)
from sqlalchemy.orm import relationship

from database.database import Base


class Audit(Base):
    __tablename__ = "audits"

    id = Column(Integer, primary_key=True, index=True)

    warehouse_id = Column(
        Integer,
        ForeignKey("warehouses.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    rate_card_id = Column(
        Integer,
        ForeignKey("rate_cards.id"),
        nullable=False
    )

    billing_period = Column(Date, nullable=False)

    status = Column(String(30), default="queued")
    # queued, parsing, auditing, completed, failed

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    invoice = relationship(
        "Invoice",
        back_populates="audit",
        uselist=False
    )

    activity_imports = relationship(
        "ActivityImport",
        back_populates="audit",
        cascade="all, delete-orphan"
    )

    results = relationship(
        "AuditResult",
        back_populates="audit",
        cascade="all, delete-orphan"
    )