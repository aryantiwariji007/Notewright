"""Add user_context and output_preferences fields for context-aware analysis

Revision ID: 002
Revises: 001
Create Date: 2025-02-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '002'
down_revision: Union[str, None] = '001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add user_context field for storing user-provided context about what the note is about
    op.add_column(
        'notes',
        sa.Column('user_context', sa.Text(), nullable=True)
    )

    # Add output_preferences field for storing what the user wants extracted
    # (action_items, reminders, key_information)
    op.add_column(
        'notes',
        sa.Column(
            'output_preferences',
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True
        )
    )

    # Note: The 'awaiting_context' status is now valid for the processing_status column
    # No schema change needed as it's stored as a string


def downgrade() -> None:
    op.drop_column('notes', 'output_preferences')
    op.drop_column('notes', 'user_context')
