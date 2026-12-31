# models/rate_card_item.py

from sqlalchemy import (
    Column, Integer, String, ForeignKey,
    Numeric, JSON, Text
)
from sqlalchemy.orm import relationship

from database.database import Base


class RateCardItem(Base):
    __tablename__ = "rate_card_items"

    id = Column(Integer, primary_key=True, index=True)

    rate_card_id = Column(
        Integer,
        ForeignKey("rate_cards.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    original_name = Column(String(255), nullable=False)

    description = Column(Text, nullable=True)

    # AI suggestion
    suggested_category_id = Column(
        Integer,
        ForeignKey("charge_categories.id"),
        nullable=True
    )

    # Owner-confirmed category
    category_id = Column(
        Integer,
        ForeignKey("charge_categories.id"),
        nullable=True
    )

    mapping_status = Column(String(30), default="pending")
    # pending, suggested, confirmed, unclassified

    rate = Column(Numeric(12, 4), nullable=True)

    unit = Column(String(100), nullable=True)
    # per_order, per_item, per_pallet_month, etc.

    pricing_model = Column(String(50), nullable=True)
    # flat, percentage, tiered, minimum, etc.

    calculation_config = Column(JSON, nullable=True)

    source_page = Column(Integer, nullable=True)

    rate_card = relationship("RateCard", back_populates="items")

    suggested_category = relationship(
        "ChargeCategory",
        foreign_keys=[suggested_category_id]
    )

    category = relationship(
        "ChargeCategory",
        foreign_keys=[category_id]
    )