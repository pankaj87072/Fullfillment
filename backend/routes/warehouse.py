from fastapi import APIRouter , Depends
from database.database import get_db
from services.warehouse import allwarehouse
from services.auth import get_current_user
router  = APIRouter(prefix="/api/v1/warehouses", tags=["warehouse"])

@router.get('')
def list_warehouse(db = Depends(get_db) , user = Depends(get_current_user)):
    print('user in warehouse',user)
    return allwarehouse(db,user)