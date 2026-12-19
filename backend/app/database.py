from datetime import UTC, datetime
from uuid import uuid4

from fastapi import Request
from sqlalchemy import (
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    Numeric,
    String,
    Table,
    Text,
    create_engine,
    delete,
    event,
    insert,
    select,
    update,
)
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import IntegrityError
from sqlalchemy.schema import CreateSchema

from .config import BACKEND_DIR, Settings
from .schemas.deal import Deal, DealCreate
from .schemas.interaction import Interaction, InteractionCreate, MemorySyncStatus
from .schemas.task import Task, TaskCreate


class Database:
    def __init__(self, settings: Settings):
        schema = None
        if settings.supabase_db_url:
            url = make_url(settings.supabase_db_url.get_secret_value())
            if url.get_backend_name() not in {"postgres", "postgresql"}:
                raise ValueError("SUPABASE_DB_URL must be a PostgreSQL connection string")
            url = url.set(drivername="postgresql+psycopg").update_query_dict(
                {"sslmode": url.query.get("sslmode", "require")}
            )
            schema = "dealmind"
            self.engine = create_engine(url, pool_pre_ping=True, hide_parameters=True)
        else:
            path = BACKEND_DIR / settings.sqlite_path
            path.parent.mkdir(parents=True, exist_ok=True)
            self.engine = create_engine(
                URL.create("sqlite", database=str(path)), hide_parameters=True
            )
            event.listen(self.engine, "connect", self._enable_foreign_keys)

        self.metadata = MetaData(schema=schema)
        self.deals = Table(
            "deals",
            self.metadata,
            Column("id", Integer, primary_key=True),
            Column("company_name", String(200), nullable=False),
            Column("deal_value", Numeric(12, 2), nullable=False),
            Column("stage", String(80), nullable=False),
            Column("status", String(80), nullable=False),
            Column("created_at", DateTime(timezone=True), nullable=False),
        )
        self.interactions = Table(
            "interactions",
            self.metadata,
            Column("id", Integer, primary_key=True),
            Column("deal_id", ForeignKey(self.deals.c.id), nullable=False),
            Column("interaction_type", String(80), nullable=False),
            Column("title", String(200), nullable=False),
            Column("content", Text, nullable=False),
            Column("timestamp", DateTime(timezone=True), nullable=False),
            Column("memory_sync_status", String(32), nullable=False),
        )
        Index("ix_interactions_deal_id_id", self.interactions.c.deal_id, self.interactions.c.id)
        self.memory_banks = Table(
            "memory_banks",
            self.metadata,
            Column("deal_id", ForeignKey(self.deals.c.id), primary_key=True),
            Column("bank_id", String(64), nullable=False, unique=True),
        )
        self.tasks = Table(
            "tasks",
            self.metadata,
            Column("id", Integer, primary_key=True),
            Column("title", String(200), nullable=False),
            Column("description", Text, nullable=False, default=""),
            Column("deal_id", ForeignKey(self.deals.c.id, ondelete="SET NULL")),
            Column("due_date", Date),
            Column("status", String(4), nullable=False, default="open"),
            Column("created_at", DateTime(timezone=True), nullable=False),
        )
        Index("ix_tasks_due_date_id", self.tasks.c.due_date, self.tasks.c.id)

    @staticmethod
    def _enable_foreign_keys(connection, _record):
        connection.execute("PRAGMA foreign_keys = ON")

    def initialize(self) -> None:
        with self.engine.begin() as connection:
            if self.metadata.schema:
                connection.execute(CreateSchema(self.metadata.schema, if_not_exists=True))
            self.metadata.create_all(connection)

    def list_deals(self, search: str = "") -> list[Deal]:
        statement = select(self.deals).order_by(self.deals.c.id.desc())
        term = search.strip()
        if term:
            statement = statement.where(self.deals.c.company_name.ilike(f"%{term}%"))
        with self.engine.connect() as connection:
            rows = connection.execute(statement)
            return [Deal.model_validate(row) for row in rows.mappings()]

    def create_deal(self, deal: DealCreate) -> Deal:
        with self.engine.begin() as connection:
            row = connection.execute(
                insert(self.deals)
                .values(**deal.model_dump(), created_at=datetime.now(UTC))
                .returning(self.deals)
            ).mappings().one()
            return Deal.model_validate(row)

    def get_deal(self, deal_id: int) -> Deal | None:
        with self.engine.connect() as connection:
            row = connection.execute(
                select(self.deals).where(self.deals.c.id == deal_id)
            ).mappings().one_or_none()
            return Deal.model_validate(row) if row is not None else None

    def update_deal(self, deal_id: int, changes: dict) -> Deal | None:
        if not changes:
            return self.get_deal(deal_id)
        with self.engine.begin() as connection:
            row = connection.execute(
                update(self.deals)
                .where(self.deals.c.id == deal_id)
                .values(**changes)
                .returning(self.deals)
            ).mappings().one_or_none()
            return Deal.model_validate(row) if row is not None else None

    def delete_deal(self, deal_id: int) -> bool:
        with self.engine.begin() as connection:
            connection.execute(
                update(self.tasks)
                .where(self.tasks.c.deal_id == deal_id)
                .values(deal_id=None)
            )
            connection.execute(delete(self.interactions).where(self.interactions.c.deal_id == deal_id))
            connection.execute(delete(self.memory_banks).where(self.memory_banks.c.deal_id == deal_id))
            result = connection.execute(delete(self.deals).where(self.deals.c.id == deal_id))
            return result.rowcount > 0

    def list_tasks(self) -> list[Task]:
        statement = select(self.tasks).order_by(
            self.tasks.c.due_date.asc().nulls_last(), self.tasks.c.id.asc()
        )
        with self.engine.connect() as connection:
            rows = connection.execute(statement)
            return [Task.model_validate(row) for row in rows.mappings()]

    def create_task(self, task: TaskCreate) -> Task:
        with self.engine.begin() as connection:
            row = connection.execute(
                insert(self.tasks)
                .values(**task.model_dump(), status="open", created_at=datetime.now(UTC))
                .returning(self.tasks)
            ).mappings().one()
            return Task.model_validate(row)

    def get_task(self, task_id: int) -> Task | None:
        with self.engine.connect() as connection:
            row = connection.execute(
                select(self.tasks).where(self.tasks.c.id == task_id)
            ).mappings().one_or_none()
            return Task.model_validate(row) if row is not None else None

    def update_task(self, task_id: int, changes: dict) -> Task | None:
        if not changes:
            return self.get_task(task_id)
        with self.engine.begin() as connection:
            row = connection.execute(
                update(self.tasks)
                .where(self.tasks.c.id == task_id)
                .values(**changes)
                .returning(self.tasks)
            ).mappings().one_or_none()
            return Task.model_validate(row) if row is not None else None

    def delete_task(self, task_id: int) -> bool:
        with self.engine.begin() as connection:
            result = connection.execute(delete(self.tasks).where(self.tasks.c.id == task_id))
            return result.rowcount > 0

    def list_interactions(self, deal_id: int) -> list[Interaction]:
        with self.engine.connect() as connection:
            rows = connection.execute(
                select(self.interactions)
                .where(self.interactions.c.deal_id == deal_id)
                .order_by(self.interactions.c.id)
            )
            return [Interaction.model_validate(row) for row in rows.mappings()]

    def get_interaction(self, deal_id: int, interaction_id: int) -> Interaction | None:
        with self.engine.connect() as connection:
            row = connection.execute(
                select(self.interactions).where(
                    self.interactions.c.deal_id == deal_id,
                    self.interactions.c.id == interaction_id,
                )
            ).mappings().one_or_none()
            return Interaction.model_validate(row) if row is not None else None

    def create_interaction(
        self, deal_id: int, interaction: InteractionCreate, memory_sync_status: MemorySyncStatus
    ) -> Interaction:
        timestamp = interaction.date or datetime.now(UTC)
        with self.engine.begin() as connection:
            row = connection.execute(
                insert(self.interactions)
                .values(
                    **interaction.model_dump(exclude={"date"}),
                    deal_id=deal_id,
                    timestamp=timestamp.astimezone(UTC),
                    memory_sync_status=memory_sync_status,
                )
                .returning(self.interactions)
            ).mappings().one()
            return Interaction.model_validate(row)

    def update_interaction(
        self,
        deal_id: int,
        interaction_id: int,
        changes: dict,
        memory_sync_status: MemorySyncStatus | None = None,
    ) -> Interaction | None:
        values = dict(changes)
        if "date" in values:
            values["timestamp"] = values.pop("date").astimezone(UTC)
        if memory_sync_status is not None:
            values["memory_sync_status"] = memory_sync_status
        if not values:
            return self.get_interaction(deal_id, interaction_id)
        with self.engine.begin() as connection:
            row = connection.execute(
                update(self.interactions)
                .where(
                    self.interactions.c.deal_id == deal_id,
                    self.interactions.c.id == interaction_id,
                )
                .values(**values)
                .returning(self.interactions)
            ).mappings().one_or_none()
            return Interaction.model_validate(row) if row is not None else None

    def delete_interaction(self, deal_id: int, interaction_id: int) -> bool:
        with self.engine.begin() as connection:
            result = connection.execute(
                delete(self.interactions).where(
                    self.interactions.c.deal_id == deal_id,
                    self.interactions.c.id == interaction_id,
                )
            )
            return result.rowcount > 0

    def update_memory_status(self, interaction_id: int, status: MemorySyncStatus) -> Interaction:
        with self.engine.begin() as connection:
            row = connection.execute(
                update(self.interactions)
                .where(self.interactions.c.id == interaction_id)
                .values(memory_sync_status=status)
                .returning(self.interactions)
            ).mappings().one()
            return Interaction.model_validate(row)

    def get_memory_bank(self, deal_id: int) -> str | None:
        with self.engine.connect() as connection:
            return connection.scalar(
                select(self.memory_banks.c.bank_id).where(self.memory_banks.c.deal_id == deal_id)
            )

    def ensure_memory_bank(self, deal_id: int) -> str:
        existing = self.get_memory_bank(deal_id)
        if existing is not None:
            return existing
        bank_id = f"dealmind-{uuid4().hex}"
        try:
            with self.engine.begin() as connection:
                connection.execute(insert(self.memory_banks).values(deal_id=deal_id, bank_id=bank_id))
        except IntegrityError:
            # Another request may have already assigned a bank to this deal.
            existing = self.get_memory_bank(deal_id)
            if existing is None:
                raise
            return existing
        return bank_id

    def list_portfolio_interactions(self, deal_ids: list[int] | None = None) -> list[Interaction]:
        statement = select(self.interactions).order_by(self.interactions.c.id)
        if deal_ids is not None:
            if not deal_ids:
                return []
            statement = statement.where(self.interactions.c.deal_id.in_(deal_ids))
        with self.engine.connect() as connection:
            rows = connection.execute(statement)
            return [Interaction.model_validate(row) for row in rows.mappings()]


def get_database(request: Request) -> Database:
    return request.app.state.database
