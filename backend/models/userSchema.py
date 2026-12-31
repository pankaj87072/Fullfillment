from database.database import Base
from sqlalchemy import Column,Integer,String
from sqlalchemy.orm import relationship

class User(Base):
    __tablename__ = 'users'
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True)
    password = Column(String,nullable=False)
    plan = Column(String, default='free')
    audits_used = Column(Integer, default=0)
    warehouses = relationship(
    "Warehouse",
    back_populates="user",
    cascade="all, delete-orphan"
    )