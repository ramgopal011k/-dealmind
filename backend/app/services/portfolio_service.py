import re
from collections import defaultdict
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from ..database import Database
from ..schemas.deal import Deal
from ..schemas.interaction import Interaction
from ..schemas.portfolio import Dashboard, DashboardMetrics, DealDetail, PipelineStage, RecentInteraction, Signal


CONCERN = re.compile(r"\b(concerns?|security review|compliance review|data residency)\b", re.I)
OBJECTION = re.compile(r"\b(unresolved|still pending|has not approved|blocked|will not proceed)\b", re.I)
RESOLVED = re.compile(r"\b(resolved|approved|cleared)\b", re.I)
POSTPONEMENT = re.compile(r"\b(postponed|deferred|rescheduled|delayed)\b", re.I)
NEGATIVE = re.compile(r"\b(negative feedback|unhappy|dissatisfied|disappointed)\b", re.I)
NEGATION = re.compile(r"\b(?:no|never|(?:was|were|did|is|are) not)\b", re.I)
CLOSED_STAGES = {"closed won", "closed lost"}


def _signals(history: list[Interaction], now: datetime) -> tuple[list[Signal], list[Signal], list[Signal]]:
    concerns, objections, risks = [], [], []
    postponed = []
    for record in history:
        text = record.content
        if RESOLVED.search(text) and not OBJECTION.search(text) and not NEGATION.search(text):
            continue
        source = {
            "detail": text,
            "raised_at": record.timestamp,
            "source_interaction_ids": [str(record.id)],
        }
        if CONCERN.search(text) and not NEGATION.search(text):
            concerns.append(Signal(
                id=f"concern-{record.id}", label="Concern mentioned", category="general",
                severity="medium", **source,
            ))
        if OBJECTION.search(text):
            objections.append(Signal(
                id=f"objection-{record.id}", label="Possible unresolved objection", category="general",
                severity="high", **source,
            ))
        if NEGATIVE.search(text) and not NEGATION.search(text):
            risks.append(Signal(
                id=f"feedback-{record.id}", label="Negative feedback mentioned", category="feedback",
                severity="medium", **source,
            ))
        if record.timestamp >= now - timedelta(days=30) and POSTPONEMENT.search(text) and not NEGATION.search(text):
            postponed.append(record)

    if len(postponed) >= 2:
        risks.append(Signal(
            id="repeated-postponements", label="Repeated postponement mentions",
            detail="Two or more interactions in the last 30 days mention a delay.",
            category="timing", severity="high", raised_at=postponed[-1].timestamp,
            source_interaction_ids=[str(record.id) for record in postponed],
        ))
    return concerns, objections, risks


def assess_deal(deal: Deal, history: list[Interaction], now: datetime) -> DealDetail:
    history = sorted(history, key=lambda record: (record.timestamp, record.id))
    last = history[-1] if history else None
    concerns, objections, risks = _signals(history, now)
    closed = deal.stage.lower() in CLOSED_STAGES or deal.status.lower() in {"won", "lost"}
    last_activity = last.timestamp if last else deal.created_at
    if not closed and last_activity < now - timedelta(days=14):
        risks.append(Signal(
            id="follow-up-gap", label="Follow-up gap",
            detail="No interaction has been logged for more than 14 days.",
            category="activity", severity="medium", raised_at=last_activity,
            source_interaction_ids=[str(last.id)] if last else [],
        ))
    risks.extend(objections)
    level = "Low"
    if not closed:
        if deal.status == "At Risk" or any(signal.severity == "high" for signal in risks):
            level = "High"
        elif deal.status == "Stalled" or risks:
            level = "Medium"

    fields = deal.model_dump()
    if level == "High":
        fields["status"] = "At Risk"
    return DealDetail(
        **fields,
        recorded_status=deal.status,
        last_interaction_at=last.timestamp if last else None,
        interaction_count=len(history),
        open_concerns=len(concerns),
        open_objections=len(objections),
        risk_level=level,
        interactions=history,
        concerns=concerns,
        objections=objections,
        risks=risks,
    )


def load_portfolio(
    database: Database, now: datetime, search: str = ""
) -> tuple[list[DealDetail], list[Interaction]]:
    history = database.list_portfolio_interactions()
    by_deal = defaultdict(list)
    for record in history:
        by_deal[record.deal_id].append(record)
    deals = [
        assess_deal(deal, by_deal[deal.id], now)
        for deal in database.list_deals()
        if search in deal.company_name.casefold()
    ]
    return deals, history


def build_dashboard(database: Database) -> Dashboard:
    now = datetime.now(UTC)
    deals, history = load_portfolio(database, now)
    deals.sort(key=lambda deal: (deal.last_interaction_at or deal.created_at, deal.id), reverse=True)
    companies = {deal.id: deal.company_name for deal in deals}
    recent = sorted(history, key=lambda record: (record.timestamp, record.id), reverse=True)
    stage_totals = defaultdict(list)
    for deal in deals:
        stage_totals[deal.stage].append(deal.deal_value)

    return Dashboard(
        metrics=DashboardMetrics(
            total_deals=len(deals),
            pipeline_value=sum(
                (deal.deal_value for deal in deals if deal.stage.lower() not in CLOSED_STAGES),
                Decimal(0),
            ),
            at_risk_deals=sum(deal.status == "At Risk" for deal in deals),
            recent_activity=sum(record.timestamp >= now - timedelta(days=7) for record in recent),
            won_value=sum(
                (deal.deal_value for deal in deals if deal.stage.lower() == "closed won"), Decimal(0)
            ),
        ),
        deals=deals,
        interactions=[
            RecentInteraction(
                **record.model_dump(exclude={"memory_status"}), company_name=companies[record.deal_id]
            )
            for record in recent[:6]
        ],
        pipeline=[
            PipelineStage(stage=stage, count=len(values), value=sum(values))
            for stage, values in stage_totals.items()
        ],
    )
