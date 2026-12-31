# models/invoice.py

from sqlalchemy import (
    Column, Integer, String, ForeignKey,
    Numeric, DateTime, func
)
from sqlalchemy.orm import relationship

from database.database import Base


class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(Integer, primary_key=True, index=True)

    audit_id = Column(
        Integer,
        ForeignKey("audits.id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )

    invoice_number = Column(String(100), nullable=True)

    file_path = Column(String(500), nullable=False)

    total_amount = Column(Numeric(14, 2), nullable=True)

    parse_status = Column(String(30), default="pending")

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    audit = relationship("Audit", back_populates="invoice")

    lines = relationship(
        "InvoiceLine",
        back_populates="invoice",
        cascade="all, delete-orphan"
    )


class InvoiceLine(Base):
    __tablename__ = "invoice_lines"

    id = Column(Integer, primary_key=True, index=True)

    invoice_id = Column(
        Integer,
        ForeignKey("invoices.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    original_description = Column(String(500), nullable=False)

    quantity = Column(Numeric(14, 4), nullable=True)

    unit = Column(String(100), nullable=True)

    billed_rate = Column(Numeric(12, 4), nullable=True)

    billed_amount = Column(Numeric(14, 2), nullable=False)

    matched_rate_card_item_id = Column(
        Integer,
        ForeignKey("rate_card_items.id"),
        nullable=True
    )

    mapping_status = Column(String(30), default="pending")
    # pending, suggested, confirmed, unmatched

    invoice = relationship("Invoice", back_populates="lines")