from fastapi import HTTPException , Header,Depends
from models.userSchema import User
from pwdlib import PasswordHash
from jose import jwt, JWTError
from datetime import datetime, timedelta, timezone
from database.database import get_db
import os
password_hash = PasswordHash.recommended()

def hash_password(password: str):
    return password_hash.hash(password)

def verify_password(plain_password: str, hashed_password: str):
    return password_hash.verify(
        plain_password,
        hashed_password
    )



def create_token(data):
    token = jwt.encode(
         {"id": int(data.id), "email": data.email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=30)},
         os.getenv('SECRET_KEY'),
         algorithm = os.getenv('ALGORITHM'))
    return {"access_token":token,"user" : {"id": int(data.id), "email": data.email, 'plan':data.plan,"audits_used":data.audits_used}}

def verify_token(token: str | None = Header(None), authorization: str | None = Header(None)):
    value = authorization[7:] if authorization and authorization.startswith("Bearer ") else token
    try:
        payload = jwt.decode(value or "", os.getenv('SECRET_KEY'), algorithms=[os.getenv('ALGORITHM')])
        if not isinstance(payload.get("id"), int): raise ValueError("Missing user")
        return payload
    except (JWTError, ValueError):
        raise HTTPException(status_code=401, detail="Please sign in again")

def get_current_user(db = Depends(get_db),payload=Depends(verify_token)):
    print('payload',payload)
    user = db.get(User, payload["id"])
    if user is None: raise HTTPException(status_code=401, detail="User not found")
    return user

def register_user(user,db):
        if db.query(User).filter(User.email == user.email).first():
            raise HTTPException(status_code=409, detail="An account with that email already exists")
        new_user = User(email = user.email , password = password_hash.hash(user.password))
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        return create_token(new_user)

def login(user,db):
     print('user in login',user)
     valid_user =  db.query(User).filter(User.email == user.email).first()
     if valid_user and verify_password(user.password,valid_user.password):
         return create_token(valid_user) 
     else:
        raise HTTPException(status_code=401, detail="Incorrect name or password")