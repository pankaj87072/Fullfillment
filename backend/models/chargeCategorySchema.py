# models/charge_category.py

from sqlalchemy import Column, Integer, String, Text ,Boolean

from database.database import Base


class ChargeCategory(Base):
    __tablename__ = "charge_categories"

    id = Column(Integer, primary_key=True, index=True)

    code = Column(
        String(100),
        unique=True,
        nullable=False,
        index=True
    )

    name = Column(String(255), nullable=False)

    description = Column(Text, nullable=True)

    is_active = Column(Boolean, default=True)