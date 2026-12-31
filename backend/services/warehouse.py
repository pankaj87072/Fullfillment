from models.warehouseSchema import Warehouse
def allwarehouse(db,user):
    warehouses = db.query(Warehouse).filter(
        Warehouse.user_id == user.id
    ).all()
    return warehouses