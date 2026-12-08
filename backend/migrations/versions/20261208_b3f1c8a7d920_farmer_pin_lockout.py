"""Farmer PIN sign-in: count wrong PINs and lock the account for a while.

Revision ID: b3f1c8a7d920
Revises: 9a4d3c2b1e10
Create Date: 2026-12-08 09:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "b3f1c8a7d920"
down_revision: str | None = "9a4d3c2b1e10"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("pin_failed_attempts", sa.Integer(), server_default="0", nullable=False),
    )
    op.add_column("users", sa.Column("pin_locked_until", sa.DateTime(timezone=True)))


def downgrade() -> None:
    op.drop_column("users", "pin_locked_until")
    op.drop_column("users", "pin_failed_attempts")
