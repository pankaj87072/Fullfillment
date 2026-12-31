from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, base,declarative_base
import os
load_dotenv()

db_username = os.getenv('db_username')
db_pass = os.getenv('db_pass')

DB_URL = 'sqlite:///./users.db'

engine = create_engine(
    DB_URL,
    connect_args={
    "check_same_thread": False,
    "timeout": 5
    }
)

seassion = sessionmaker(bind = engine)
Base = declarative_base()

def get_db():
    db = seassion()
    try:
        yield db
    finally:
        db.close()

