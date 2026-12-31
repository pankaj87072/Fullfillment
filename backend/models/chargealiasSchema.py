# models/charge_alias.py

from sqlalchemy import (
    Column, Integer, String, ForeignKey,
    UniqueConstraint
)

from database.database import Base


class ChargeAlias(Base):
    __tablename__ = "charge_aliases"

    id = Column(Integer, primary_key=True, index=True)

    warehouse_id = Column(
        Integer,
        ForeignKey("warehouses.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    original_name = Column(String(255), nullable=False)

    normalized_name = Column(String(255), nullable=False)

    category_id = Column(
        Integer,
        ForeignKey("charge_categories.id"),
        nullable=True
    )

    # Which rate-card item an invoice description refers to.
    rate_card_item_id = Column(
        Integer,
        ForeignKey("rate_card_items.id"),
        nullable=True
    )

    source_type = Column(String(30), nullable=False)
    # rate_card or invoice

    created_by = Column(String(30), default="user")
    # user or ai_confirmed

    __table_args__ = (
        UniqueConstraint(
            "warehouse_id",
            "normalized_name",
            "source_type",
            name="uq_warehouse_charge_alias"
        ),
    )