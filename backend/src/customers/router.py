from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_async_session
from src.customers.schemas import CustomerResponse, CustomerCreate, CompanyResponse, CompanyCreate
from src.customers.service import CustomerService

router = APIRouter(prefix="/customers", tags=["customers"])
companies_router = APIRouter(prefix="/companies", tags=["companies"])

def get_customer_service(
    session: AsyncSession = Depends(get_async_session),
) -> CustomerService:
    return CustomerService(session)

@router.get("", response_model=List[CustomerResponse])
async def list_customers(
    limit: int = Query(50, ge=1, le=100),
    service: CustomerService = Depends(get_customer_service),
) -> List[CustomerResponse]:
    try:
        print("API: list_customers called")
        customers = await service.list_customers(limit=limit)
        print(f"API: found {len(customers)} customers")
        return customers
    except Exception as e:
        print(f"API: Error in list_customers: {e}")
        import traceback
        traceback.print_exc()
        raise e

@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
async def create_customer(
    data: CustomerCreate,
    service: CustomerService = Depends(get_customer_service),
) -> CustomerResponse:
    return await service.create_customer(data)

@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: UUID,
    service: CustomerService = Depends(get_customer_service),
) -> CustomerResponse:
    customer = await service.get_customer(customer_id)
    if not customer:
        from src.shared.exceptions import NotFoundError
        raise NotFoundError("Customer", str(customer_id))
    return customer

@companies_router.get("", response_model=List[CompanyResponse])
async def list_companies(
    limit: int = Query(50, ge=1, le=100),
    service: CustomerService = Depends(get_customer_service),
) -> List[CompanyResponse]:
    return await service.list_companies(limit=limit)
