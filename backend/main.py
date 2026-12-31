from fastapi import FastAPI
from routes.auth import router as auth_router
from routes.warehouse  import router as warehouse_route
import models
from fastapi.middleware.cors import CORSMiddleware
from database.database import engine, Base

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "jarvis://app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


Base.metadata.create_all(bind=engine)

app.include_router(auth_router)
app.include_router(warehouse_route)

