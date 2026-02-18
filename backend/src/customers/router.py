from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.database import get_async_session
from src.customers.schemas import CustomerResponse, CustomerCreate, CompanyResponse, CompanyCreate
from src.customers.service import CustomerService
from src.notes.schemas import NoteListItem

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

@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_customer(
    customer_id: UUID,
    service: CustomerService = Depends(get_customer_service),
):
    success = await service.delete_customer(customer_id)
    if not success:
        from src.shared.exceptions import NotFoundError
        raise NotFoundError("Customer", str(customer_id))
    return None

@router.get("/{customer_id}/notes", response_model=List[NoteListItem])
async def get_customer_notes(
    customer_id: UUID,
    service: CustomerService = Depends(get_customer_service),
) -> List[NoteListItem]:
    """Get history of notes for a customer."""
    return await service.get_customer_notes(customer_id)

@companies_router.get("", response_model=List[CompanyResponse])
async def list_companies(
    limit: int = Query(50, ge=1, le=100),
    service: CustomerService = Depends(get_customer_service),
) -> List[CompanyResponse]:
    return await service.list_companies(limit=limit)

@companies_router.get("/{company_id}", response_model=CompanyResponse)
async def get_company(
    company_id: UUID,
    service: CustomerService = Depends(get_customer_service),
) -> CompanyResponse:
    company = await service.get_company(company_id)
    if not company:
        from src.shared.exceptions import NotFoundError
        raise NotFoundError("Company", str(company_id))
    return company

@companies_router.get("/{company_id}/notes", response_model=List[NoteListItem])
async def get_company_notes(
    company_id: UUID,
    service: CustomerService = Depends(get_customer_service),
) -> List[NoteListItem]:
    """Get history of notes for a company."""
    return await service.get_company_notes(company_id)
