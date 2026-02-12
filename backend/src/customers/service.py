from typing import List, Optional
from uuid import UUID
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from src.customers.models import Customer, Company
from src.customers.schemas import CustomerCreate, CompanyCreate

class CustomerService:
    """Service for managing customers and companies."""

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_customer(self, id: UUID) -> Optional[Customer]:
        query = select(Customer).where(Customer.id == id)
        result = await self.session.execute(query)
        return result.scalars().first()

    async def get_customer_by_email(self, email: str) -> Optional[Customer]:
        query = select(Customer).where(Customer.email == email)
        result = await self.session.execute(query)
        return result.scalars().first()

    async def find_customer_by_name(self, name: str) -> Optional[Customer]:
        query = select(Customer).where(Customer.name.ilike(f"%{name}%"))
        result = await self.session.execute(query)
        return result.scalars().first()

    async def create_customer(self, data: CustomerCreate) -> Customer:
        customer = Customer(**data.model_dump())
        self.session.add(customer)
        await self.session.commit()
        await self.session.refresh(customer)
        return customer

    async def list_customers(self, limit: int = 100) -> List[Customer]:
        query = select(Customer).order_by(Customer.name).limit(limit)
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def get_or_create_company(self, name: str) -> Company:
        query = select(Company).where(Company.name == name)
        result = await self.session.execute(query)
        company = result.scalars().first()
        
        if not company:
            company = Company(name=name)
            self.session.add(company)
            await self.session.commit()
            await self.session.refresh(company)
        
        return company

    async def list_companies(self, limit: int = 100) -> List[Company]:
        query = select(Company).order_by(Company.name).limit(limit)
        result = await self.session.execute(query)
        return list(result.scalars().all())
