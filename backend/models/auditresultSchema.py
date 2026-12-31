# models/audit_result.py

from sqlalchemy import (
    Column, Integer, String, ForeignKey,
    Numeric, JSON, Text
)
from sqlalchemy.orm import relationship

from database.database import Base


class AuditResult(Base):
    __tablename__ = "audit_results"

    id = Column(Integer, primary_key=True, index=True)

    audit_id = Column(
        Integer,
        ForeignKey("audits.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    invoice_line_id = Column(
        Integer,
        ForeignKey("invoice_lines.id"),
        nullable=True
    )

    rate_card_item_id = Column(
        Integer,
        ForeignKey("rate_card_items.id"),
        nullable=True
    )

    expected_amount = Column(Numeric(14, 2), nullable=True)

    billed_amount = Column(Numeric(14, 2), nullable=True)

    difference = Column(Numeric(14, 2), nullable=True)

    status = Column(String(30), nullable=False)
    # matched, overcharged, undercharged, unmatched, needs_review

    explanation = Column(Text, nullable=True)

    evidence = Column(JSON, nullable=True)

    audit = relationship("Audit", back_populates="results")