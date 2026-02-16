"""add_lead_gen_fields

Revision ID: 49a4f8189ca4
Revises: 003
Create Date: 2026-02-13 12:52:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '49a4f8189ca4'
down_revision: Union[str, None] = '003'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Adding columns for lead generation
    op.add_column('companies', sa.Column('location', sa.String(length=255), nullable=True))
    op.add_column('customers', sa.Column('linkedin_url', sa.String(length=255), nullable=True))
    op.add_column('customers', sa.Column('location', sa.String(length=255), nullable=True))


def downgrade() -> None:
    op.drop_column('customers', 'location')
    op.drop_column('customers', 'linkedin_url')
    op.drop_column('companies', 'location')
