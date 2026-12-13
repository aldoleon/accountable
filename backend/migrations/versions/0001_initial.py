"""The four tables, their checks, foreign keys and indexes (spec 3.4).

Revision ID: 0001
Revises:
Create Date: 2026-12-12
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from accountable.tables import UTCDateTime

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

NAME = sa.String(200, collation="NOCASE")


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", NAME, nullable=False),
        sa.Column("website", sa.String(500)),
        sa.Column("industry", sa.String(100, collation="NOCASE")),
        sa.Column("notes", sa.Text()),
        sa.Column("created_at", UTCDateTime(), nullable=False),
        sa.Column("updated_at", UTCDateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_organizations"),
    )
    op.create_index("ix_organizations_name", "organizations", ["name"])

    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", NAME, nullable=False),
        sa.Column("email", sa.String(320, collation="NOCASE")),
        sa.Column("phone", sa.String(50)),
        sa.Column("job_title", sa.String(200, collation="NOCASE")),
        sa.Column("organization_id", sa.Integer()),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("created_at", UTCDateTime(), nullable=False),
        sa.Column("updated_at", UTCDateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_contacts"),
        sa.ForeignKeyConstraint(
            ["organization_id"],
            ["organizations.id"],
            name="fk_contacts_organization_id_organizations",
            ondelete="SET NULL",
        ),
        sa.CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="ck_contacts_status"),
    )
    op.create_index("ix_contacts_name", "contacts", ["name"])
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])

    op.create_table(
        "deals",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", NAME, nullable=False),
        sa.Column("organization_id", sa.Integer()),
        sa.Column("contact_id", sa.Integer()),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("value", sa.Integer(), nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("close_date", sa.Date(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("furthest_stage", sa.String(20), nullable=False),
        sa.Column("created_at", UTCDateTime(), nullable=False),
        sa.Column("updated_at", UTCDateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_deals"),
        sa.ForeignKeyConstraint(
            ["organization_id"],
            ["organizations.id"],
            name="fk_deals_organization_id_organizations",
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["contact_id"], ["contacts.id"], name="fk_deals_contact_id_contacts", ondelete="SET NULL"
        ),
        sa.CheckConstraint(
            "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')", name="ck_deals_stage"
        ),
        sa.CheckConstraint(
            "furthest_stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won')",
            name="ck_deals_furthest_stage",
        ),
        sa.CheckConstraint("value >= 0", name="ck_deals_value"),
        sa.CheckConstraint("probability >= 0 AND probability <= 100", name="ck_deals_probability"),
    )
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_contact_id", "deals", ["contact_id"])
    op.create_index("ix_deals_name", "deals", ["name"])

    op.create_table(
        "activities",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("contact_id", sa.Integer()),
        sa.Column("deal_id", sa.Integer()),
        sa.Column("description", sa.Text()),
        sa.Column("from_stage", sa.String(20)),
        sa.Column("to_stage", sa.String(20)),
        sa.Column("happened_at", UTCDateTime(), nullable=False),
        sa.Column("follow_up_date", sa.Date()),
        sa.Column("done", sa.Boolean(), nullable=False),
        sa.Column("created_at", UTCDateTime(), nullable=False),
        sa.Column("updated_at", UTCDateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_activities"),
        sa.ForeignKeyConstraint(
            ["contact_id"], ["contacts.id"], name="fk_activities_contact_id_contacts", ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["deal_id"], ["deals.id"], name="fk_activities_deal_id_deals", ondelete="CASCADE"),
        sa.CheckConstraint("type IN ('note', 'call', 'email', 'stage_change')", name="ck_activities_type"),
        sa.CheckConstraint(
            "(contact_id IS NULL AND deal_id IS NOT NULL) OR (contact_id IS NOT NULL AND deal_id IS NULL)",
            name="ck_activities_one_record",
        ),
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])
    op.create_index("ix_activities_happened_at", "activities", ["happened_at"])
    op.create_index("ix_activities_follow_up_date_done", "activities", ["follow_up_date", "done"])


def downgrade() -> None:
    op.drop_table("activities")
    op.drop_table("deals")
    op.drop_table("contacts")
    op.drop_table("organizations")
