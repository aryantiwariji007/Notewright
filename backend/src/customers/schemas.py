from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict
from src.shared.schemas import BaseSchema

class CompanyBase(BaseModel):
    name: str
    industry: str | None = None
    website: str | None = None
    description: str | None = None
    location: str | None = None

class CompanyCreate(CompanyBase):
    pass

class CompanyResponse(BaseSchema, CompanyBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

class CustomerBase(BaseModel):
    name: str
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    company_id: UUID | None = None
    company_name: str | None = None
    linkedin_url: str | None = None
    location: str | None = None

class CustomerCreate(CustomerBase):
    pass

class CustomerResponse(BaseSchema, CustomerBase):
    id: UUID
    created_at: datetime
    updated_at: datetime
    company: CompanyResponse | None = None
