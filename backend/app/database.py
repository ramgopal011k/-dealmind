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
    inspect,
    literal,
    select,
    text,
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
            Column("owner_id", String(36), nullable=True),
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
            Column("owner_id", String(36), nullable=True),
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
            inspector = inspect(connection)
            for table_name in ("deals", "tasks"):
                columns = {
                    column["name"]
                    for column in inspector.get_columns(table_name, schema=self.metadata.schema)
                }
                if "owner_id" not in columns:
                    table = (
                        f'"{self.metadata.schema}"."{table_name}"'
                        if self.metadata.schema
                        else f'"{table_name}"'
                    )
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN owner_id VARCHAR(36)"))

    def list_deals(self, user_id: str, search: str = "") -> list[Deal]:
        statement = (
            select(self.deals)
            .where(self.deals.c.owner_id == user_id)
            .order_by(self.deals.c.id.desc())
        )
        term = search.strip()
        if term:
            statement = statement.where(self.deals.c.company_name.ilike(f"%{term}%"))
        with self.engine.connect() as connection:
            rows = connection.execute(statement)
            return [Deal.model_validate(row) for row in rows.mappings()]

    def create_deal(self, user_id: str, deal: DealCreate) -> Deal:
        with self.engine.begin() as connection:
            row = connection.execute(
                insert(self.deals)
                .values(**deal.model_dump(), owner_id=user_id, created_at=datetime.now(UTC))
                .returning(self.deals)
            ).mappings().one()
            return Deal.model_validate(row)

    def create_deals(self, user_id: str, deals: list[DealCreate]) -> list[Deal]:
        created_at = datetime.now(UTC)
        with self.engine.begin() as connection:
            rows = [
                connection.execute(
                    insert(self.deals)
                    .values(
                        **deal.model_dump(),
                        owner_id=user_id,
                        created_at=created_at,
                    )
                    .returning(self.deals)
                ).mappings().one()
                for deal in deals
            ]
        return [Deal.model_validate(row) for row in rows]

    def get_deal(self, user_id: str, deal_id: int) -> Deal | None:
        with self.engine.connect() as connection:
            row = connection.execute(
                select(self.deals).where(
                    self.deals.c.id == deal_id, self.deals.c.owner_id == user_id
                )
            ).mappings().one_or_none()
            return Deal.model_validate(row) if row is not None else None

    def update_deal(self, user_id: str, deal_id: int, changes: dict) -> Deal | None:
        if not changes:
            return self.get_deal(user_id, deal_id)
        with self.engine.begin() as connection:
            row = connection.execute(
                update(self.deals)
                .where(self.deals.c.id == deal_id, self.deals.c.owner_id == user_id)
                .values(**changes)
                .returning(self.deals)
            ).mappings().one_or_none()
            return Deal.model_validate(row) if row is not None else None

    def delete_deal(self, user_id: str, deal_id: int) -> bool:
        with self.engine.begin() as connection:
            owned_deal = select(self.deals.c.id).where(
                self.deals.c.id == deal_id, self.deals.c.owner_id == user_id
            )
            connection.execute(
                update(self.tasks)
                .where(
                    self.tasks.c.deal_id == deal_id,
                    self.tasks.c.owner_id == user_id,
                    self.tasks.c.deal_id.in_(owned_deal),
                )
                .values(deal_id=None)
            )
            connection.execute(
                delete(self.interactions).where(self.interactions.c.deal_id.in_(owned_deal))
            )
            connection.execute(
                delete(self.memory_banks).where(self.memory_banks.c.deal_id.in_(owned_deal))
            )
            result = connection.execute(
                delete(self.deals).where(
                    self.deals.c.id == deal_id, self.deals.c.owner_id == user_id
                )
            )
            return result.rowcount > 0

    def list_tasks(self, user_id: str) -> list[Task]:
        statement = select(self.tasks).order_by(
            self.tasks.c.due_date.asc().nulls_last(), self.tasks.c.id.asc()
        ).where(self.tasks.c.owner_id == user_id)
        with self.engine.connect() as connection:
            rows = connection.execute(statement)
            return [Task.model_validate(row) for row in rows.mappings()]

    def create_task(self, user_id: str, task: TaskCreate) -> Task:
        if task.deal_id is not None and self.get_deal(user_id, task.deal_id) is None:
            raise LookupError("Deal not found")
        with self.engine.begin() as connection:
            row = connection.execute(
                insert(self.tasks)
                .values(
                    **task.model_dump(),
                    owner_id=user_id,
                    status="open",
                    created_at=datetime.now(UTC),
                )
                .returning(self.tasks)
            ).mappings().one()
            return Task.model_validate(row)

    def get_task(self, user_id: str, task_id: int) -> Task | None:
        with self.engine.connect() as connection:
            row = connection.execute(
                select(self.tasks).where(
                    self.tasks.c.id == task_id, self.tasks.c.owner_id == user_id
                )
            ).mappings().one_or_none()
            return Task.model_validate(row) if row is not None else None

    def update_task(self, user_id: str, task_id: int, changes: dict) -> Task | None:
        if not changes:
            return self.get_task(user_id, task_id)
        if changes.get("deal_id") is not None and self.get_deal(user_id, changes["deal_id"]) is None:
            raise LookupError("Deal not found")
        with self.engine.begin() as connection:
            row = connection.execute(
                update(self.tasks)
                .where(self.tasks.c.id == task_id, self.tasks.c.owner_id == user_id)
                .values(**changes)
                .returning(self.tasks)
            ).mappings().one_or_none()
            return Task.model_validate(row) if row is not None else None

    def delete_task(self, user_id: str, task_id: int) -> bool:
        with self.engine.begin() as connection:
            result = connection.execute(
                delete(self.tasks).where(
                    self.tasks.c.id == task_id, self.tasks.c.owner_id == user_id
                )
            )
            return result.rowcount > 0

    def list_interactions(self, user_id: str, deal_id: int) -> list[Interaction]:
        with self.engine.connect() as connection:
            rows = connection.execute(
                select(self.interactions)
                .join(self.deals, self.interactions.c.deal_id == self.deals.c.id)
                .where(self.interactions.c.deal_id == deal_id, self.deals.c.owner_id == user_id)
                .order_by(self.interactions.c.id)
            )
            return [Interaction.model_validate(row) for row in rows.mappings()]

    def get_interaction(
        self, user_id: str, deal_id: int, interaction_id: int
    ) -> Interaction | None:
        with self.engine.connect() as connection:
            row = connection.execute(
                select(self.interactions)
                .join(self.deals, self.interactions.c.deal_id == self.deals.c.id)
                .where(
                    self.interactions.c.deal_id == deal_id,
                    self.interactions.c.id == interaction_id,
                    self.deals.c.owner_id == user_id,
                )
            ).mappings().one_or_none()
            return Interaction.model_validate(row) if row is not None else None

    def create_interaction(
        self,
        user_id: str,
        deal_id: int,
        interaction: InteractionCreate,
        memory_sync_status: MemorySyncStatus,
    ) -> Interaction:
        if self.get_deal(user_id, deal_id) is None:
            raise LookupError("Deal not found")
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
        user_id: str,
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
            return self.get_interaction(user_id, deal_id, interaction_id)
        with self.engine.begin() as connection:
            owned_deal = select(self.deals.c.id).where(
                self.deals.c.id == deal_id, self.deals.c.owner_id == user_id
            )
            row = connection.execute(
                update(self.interactions)
                .where(
                    self.interactions.c.deal_id == deal_id,
                    self.interactions.c.id == interaction_id,
                    self.interactions.c.deal_id.in_(owned_deal),
                )
                .values(**values)
                .returning(self.interactions)
            ).mappings().one_or_none()
            return Interaction.model_validate(row) if row is not None else None

    def delete_interaction(self, user_id: str, deal_id: int, interaction_id: int) -> bool:
        with self.engine.begin() as connection:
            owned_deal = select(self.deals.c.id).where(
                self.deals.c.id == deal_id, self.deals.c.owner_id == user_id
            )
            result = connection.execute(
                delete(self.interactions).where(
                    self.interactions.c.deal_id == deal_id,
                    self.interactions.c.id == interaction_id,
                    self.interactions.c.deal_id.in_(owned_deal),
                )
            )
            return result.rowcount > 0

    def update_memory_status(
        self, user_id: str, interaction_id: int, status: MemorySyncStatus
    ) -> Interaction | None:
        with self.engine.begin() as connection:
            owned_deal = select(self.deals.c.id).where(self.deals.c.owner_id == user_id)
            row = connection.execute(
                update(self.interactions)
                .where(
                    self.interactions.c.id == interaction_id,
                    self.interactions.c.deal_id.in_(owned_deal),
                )
                .values(memory_sync_status=status)
                .returning(self.interactions)
            ).mappings().one_or_none()
            return Interaction.model_validate(row) if row is not None else None

    def get_memory_bank(self, user_id: str, deal_id: int) -> str | None:
        with self.engine.connect() as connection:
            return connection.scalar(
                select(self.memory_banks.c.bank_id)
                .join(self.deals, self.memory_banks.c.deal_id == self.deals.c.id)
                .where(self.memory_banks.c.deal_id == deal_id, self.deals.c.owner_id == user_id)
            )

    def ensure_memory_bank(self, user_id: str, deal_id: int) -> str:
        if self.get_deal(user_id, deal_id) is None:
            raise LookupError("Deal not found")
        existing = self.get_memory_bank(user_id, deal_id)
        if existing is not None:
            return existing
        bank_id = f"dealmind-{uuid4().hex}"
        try:
            with self.engine.begin() as connection:
                connection.execute(
                    insert(self.memory_banks).from_select(
                        ["deal_id", "bank_id"],
                        select(self.deals.c.id, literal(bank_id)).where(
                            self.deals.c.id == deal_id, self.deals.c.owner_id == user_id
                        ),
                    )
                )
        except IntegrityError:
            # Another request may have already assigned a bank to this deal.
            existing = self.get_memory_bank(user_id, deal_id)
            if existing is None:
                raise
            return existing
        return bank_id

    def list_portfolio_interactions(
        self, user_id: str, deal_ids: list[int] | None = None
    ) -> list[Interaction]:
        statement = select(self.interactions).order_by(self.interactions.c.id)
        owned_deals = select(self.deals.c.id).where(self.deals.c.owner_id == user_id)
        statement = statement.where(self.interactions.c.deal_id.in_(owned_deals))
        if deal_ids is not None:
            if not deal_ids:
                return []
            statement = statement.where(self.interactions.c.deal_id.in_(deal_ids))
        with self.engine.connect() as connection:
            rows = connection.execute(statement)
            return [Interaction.model_validate(row) for row in rows.mappings()]


def get_database(request: Request) -> Database:
    return request.app.state.database
