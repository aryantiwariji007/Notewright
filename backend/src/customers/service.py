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
        data_dict = data.model_dump()
        company_name = data_dict.pop("company_name", None)
        
        if company_name and not data_dict.get("company_id"):
            company = await self.get_or_create_company(company_name)
            data_dict["company_id"] = company.id
            
        customer = Customer(**data_dict)
        self.session.add(customer)
        await self.session.commit()
        await self.session.refresh(customer)
        return customer

    async def list_customers(self, limit: int = 100) -> List[Customer]:
        query = select(Customer).order_by(Customer.created_at.desc()).limit(limit)
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def delete_customer(self, id: UUID) -> bool:
        customer = await self.get_customer(id)
        if not customer:
            return False
        await self.session.delete(customer)
        await self.session.commit()
        return True

    async def get_customer_notes(self, customer_id: UUID) -> List:
        """Get all notes linked to a specific customer."""
        from src.notes.models import Note
        from src.shared.associations import customer_notes
        
        query = select(Note).join(customer_notes).where(customer_notes.c.customer_id == customer_id).order_by(Note.created_at.desc())
        result = await self.session.execute(query)
        return list(result.scalars().all())

    async def get_company(self, id: UUID) -> Optional[Company]:
        query = select(Company).where(Company.id == id)
        result = await self.session.execute(query)
        return result.scalars().first()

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

    async def get_company_notes(self, company_id: UUID) -> List:
        """Get all notes linked to any customer of a specific company."""
        from src.notes.models import Note
        from src.shared.associations import customer_notes
        
        query = (
            select(Note)
            .join(customer_notes)
            .join(Customer, customer_notes.c.customer_id == Customer.id)
            .where(Customer.company_id == company_id)
            .order_by(Note.created_at.desc())
            .distinct()
        )
        result = await self.session.execute(query)
        return list(result.scalars().all())
