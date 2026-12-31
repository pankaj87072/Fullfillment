from fastapi import APIRouter , Depends
from schemas.auth_schema import Registration,Login
from database.database import get_db
from services.auth import register_user,login,get_current_user

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


@router.post('/register')
def register(user:Registration , db = Depends(get_db)):
    return register_user(user,db)

@router.post('/login')
def login_route(user:Login , db = Depends(get_db)):
    return login(user,db)

@router.get("/get_current_user")
def current_user(user=Depends(get_current_user)):
    return {
        "id": user.id,
        "email": user.email,
        "plan": user.plan,
        "audits_used": user.audits_used,
    }
