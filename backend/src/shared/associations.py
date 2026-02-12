from sqlalchemy import Table, Column, ForeignKey
from src.database import Base

# Association table for Customer <-> Note
customer_notes = Table(
    "customer_notes",
    Base.metadata,
    Column("customer_id", ForeignKey("customers.id", ondelete="CASCADE"), primary_key=True),
    Column("note_id", ForeignKey("notes.id", ondelete="CASCADE"), primary_key=True),
)
# Association table for Note <-> Category
note_categories = Table(
    "note_categories",
    Base.metadata,
    Column("note_id", ForeignKey("notes.id", ondelete="CASCADE"), primary_key=True),
    Column("category_id", ForeignKey("categories.id", ondelete="CASCADE"), primary_key=True),
)
