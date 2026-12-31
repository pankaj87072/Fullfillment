from database.database import Base
from sqlalchemy import Column,Integer,String,ForeignKey,JSON,func,DateTime
from sqlalchemy.orm import relationship

class Warehouse(Base):
    __tablename__ = 'warehouses'
    id = Column(Integer, primary_key = True, index = True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable = False, index = True)
    warehouse_name = Column(String(255), nullable=False)

    currency = Column(String(3), nullable=False)

    rate_cards = relationship("RateCard", back_populates="warehouse", cascade="all, delete-orphan")

    column_mapping = Column(JSON, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    user = relationship("User", back_populates="warehouses")
