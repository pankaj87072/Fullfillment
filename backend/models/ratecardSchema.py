# models/rate_card.py

from sqlalchemy import (
    Column, Integer, String, ForeignKey,
    Date, DateTime, func
)
from sqlalchemy.orm import relationship

from database.database import Base


class RateCard(Base):
    __tablename__ = "rate_cards"

    id = Column(Integer, primary_key=True, index=True)

    warehouse_id = Column(
        Integer,
        ForeignKey("warehouses.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    name = Column(String(255), nullable=True)

    source_file_path = Column(String(500), nullable=True)

    effective_from = Column(Date, nullable=True)
    effective_to = Column(Date, nullable=True)

    status = Column(String(30), default="draft")
    # draft, active, expired

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    warehouse = relationship(
        "Warehouse",
        back_populates="rate_cards"
    )

    items = relationship(
        "RateCardItem",
        back_populates="rate_card",
        cascade="all, delete-orphan"
    )