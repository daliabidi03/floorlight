"""Audit de la provenance des prix (EXT-58) : la nature de chaque valeur affichée, comptée par
classe d'actif et par place, et la raison exacte de chaque instrument simulé.

Fonctions pures : la commande `app.commands.audit_prices` lit le catalogue, la dernière cotation
publiée de chaque instrument et l'état du fil, puis imprime le relevé en Markdown.
"""

from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app.domain.instrument import AssetClass, Instrument
from app.domain.price_provenance import NATURE_LABELS, PriceNature, nature_of, simulated_reason
from app.domain.provider_health import FallbackReason
from app.domain.quote import Quote
from app.domain.quote_route import PROVIDER_NAMES, QuoteProvider

# Un vrai cours plus ancien que ce délai est signalé : valeur retirée de la cote, place fermée
# depuis longtemps, symbole à corriger
STALE_AFTER = timedelta(days=5)
DISPLAY_TIMEZONE = ZoneInfo("UTC")
NO_QUOTE = "Aucun cours publié"

ASSET_CLASS_LABELS = {
    AssetClass.EQUITY: "Actions",
    AssetClass.BOND: "Obligations",
    AssetClass.COMMODITY: "Matières premières",
    AssetClass.FOREX: "Devises",
    AssetClass.INDEX: "Indices",
}
FALLBACK_LABELS = {
    FallbackReason.QUOTA: "quota atteint",
    FallbackReason.UNAVAILABLE: "source indisponible",
}
NATURE_ORDER = (
    PriceNature.OFFICIAL,
    PriceNature.DELAYED,
    PriceNature.COMPUTED,
    PriceNature.SIMULATED,
)


@dataclass(frozen=True, slots=True)
class ProviderState:
    """Ce que le fil publie d'un fournisseur : repli éventuel, symboles qu'il ne connaît pas."""

    fallback_reason: FallbackReason | None
    not_found: frozenset[str]


@dataclass(frozen=True, slots=True)
class AuditLine:
    """Un instrument : sa nature (None : aucun cours publié), l'heure de son cours, et, s'il est
    simulé ou sans cours, pourquoi."""

    instrument: Instrument
    nature: PriceNature | None
    quoted_at: datetime | None
    reason: str | None


@dataclass(frozen=True, slots=True)
class PriceAudit:
    measured_at: datetime
    mode: str
    lines: tuple[AuditLine, ...]
    market_names: Mapping[str, str]

    def real_share(self) -> float:
        """Part des instruments dont la valeur est officielle, différée ou calculée."""
        real = sum(1 for line in self.lines if line.nature not in (None, PriceNature.SIMULATED))
        return real / len(self.lines) if self.lines else 0.0


def build_audit(
    instruments: Sequence[Instrument],
    quotes: Mapping[str, Quote],
    providers: Mapping[QuoteProvider, ProviderState],
    market_names: Mapping[str, str],
    mode: str,
    now: datetime,
) -> PriceAudit:
    lines = tuple(
        _line(instrument, quotes.get(instrument.symbol), providers) for instrument in instruments
    )
    return PriceAudit(now, mode, lines, market_names)


def _line(
    instrument: Instrument, quote: Quote | None, providers: Mapping[QuoteProvider, ProviderState]
) -> AuditLine:
    route = instrument.quote_route
    provider = None if route is None else route.provider
    if quote is None:
        return AuditLine(instrument, None, None, _simulated_reason(instrument, providers))
    nature = nature_of(quote.source, provider)
    quoted_at = quote.quoted_at or quote.generated_at
    if nature is not PriceNature.SIMULATED:
        return AuditLine(instrument, nature, quoted_at, None)
    return AuditLine(instrument, nature, quoted_at, _simulated_reason(instrument, providers))


def _simulated_reason(
    instrument: Instrument, providers: Mapping[QuoteProvider, ProviderState]
) -> str:
    """La raison exacte d'un prix simulé : pas de source, symbole inconnu, source muette sans
    aucun vrai cours connu, ou attente de la première réponse."""
    route = instrument.quote_route
    if route is None:
        return simulated_reason(instrument) or NO_QUOTE
    name = PROVIDER_NAMES[route.provider]
    state = providers.get(route.provider)
    if state is None:
        return "Plateforme hors du mode Réel différé : prix simulé choisi par l'administrateur."
    if instrument.symbol in state.not_found:
        return f"Symbole inconnu de {name} ({route.ticker}, HTTP 404) : à corriger au catalogue."
    if state.fallback_reason is not None:
        return (
            f"{name} ne répond plus ({FALLBACK_LABELS[state.fallback_reason]}) et aucun vrai "
            "cours n'est encore connu pour cet instrument."
        )
    return f"En attente du premier vrai cours de {name} ({route.ticker})."


# --- Relevé en Markdown ------------------------------------------------------------------------


def render_audit(audit: PriceAudit) -> str:
    """Le relevé complet : totaux, classes, places, instruments simulés, vrais cours anciens."""
    sections = [
        f"Relevé du {_moment(audit.measured_at)}, mode « {audit.mode} » : "
        f"{len(audit.lines)} instruments actifs, **{_percent(audit.real_share())} de valeurs "
        "réelles** (officielles, différées ou calculées).",
        _counts_table("Nature", [("Tous", list(audit.lines))]),
        "### Par classe d'actif",
        _counts_table(
            "Classe d'actif",
            [
                (label, [line for line in audit.lines if line.instrument.asset_class is cls])
                for cls, label in ASSET_CLASS_LABELS.items()
            ],
        ),
        "### Par place",
        _counts_table(
            "Place",
            [
                (audit.market_names.get(code, code), lines)
                for code, lines in _by_market(audit.lines).items()
            ],
        ),
        "### Chaque instrument simulé, et pourquoi",
        _simulated_table(audit),
        "### Vrais cours anciens (plus de 5 jours)",
        _stale_table(audit),
    ]
    return "\n\n".join(sections) + "\n"


def _by_market(lines: Sequence[AuditLine]) -> dict[str, list[AuditLine]]:
    grouped: dict[str, list[AuditLine]] = {}
    for line in lines:
        grouped.setdefault(line.instrument.market_code, []).append(line)
    return dict(sorted(grouped.items(), key=lambda item: (-len(item[1]), item[0])))


def _counts_table(heading: str, groups: Sequence[tuple[str, list[AuditLine]]]) -> str:
    natures = " | ".join(NATURE_LABELS[nature] for nature in NATURE_ORDER)
    rows = [
        f"| {heading} | Instruments | {natures} | {NO_QUOTE} |",
        "|---|---:|" + "---:|" * (len(NATURE_ORDER) + 1),
    ]
    for label, lines in groups:
        if not lines:
            continue
        counts = Counter(line.nature for line in lines)
        cells = " | ".join(str(counts[nature]) for nature in NATURE_ORDER)
        rows.append(f"| {label} | {len(lines)} | {cells} | {counts[None]} |")
    return "\n".join(rows)


def _simulated_table(audit: PriceAudit) -> str:
    simulated = [line for line in audit.lines if line.nature in (None, PriceNature.SIMULATED)]
    if not simulated:
        return "Aucun."
    rows = ["| Instrument | Classe | Place | Raison |", "|---|---|---|---|"]
    rows.extend(
        f"| {line.instrument.symbol} — {line.instrument.name} | "
        f"{ASSET_CLASS_LABELS[line.instrument.asset_class]} | "
        f"{audit.market_names.get(line.instrument.market_code, line.instrument.market_code)} | "
        f"{line.reason} |"
        for line in simulated
    )
    return "\n".join(rows)


def _stale_table(audit: PriceAudit) -> str:
    stale = sorted(
        (
            line
            for line in audit.lines
            if line.nature not in (None, PriceNature.SIMULATED)
            and line.quoted_at is not None
            and audit.measured_at - line.quoted_at > STALE_AFTER
        ),
        key=lambda line: (line.quoted_at, line.instrument.symbol),
    )
    if not stale:
        return "Aucun."
    rows = ["| Instrument | Nature | Dernier vrai cours |", "|---|---|---|"]
    rows.extend(
        f"| {line.instrument.symbol} — {line.instrument.name} | "
        f"{NATURE_LABELS[line.nature] if line.nature else NO_QUOTE} | "
        f"{_moment(line.quoted_at) if line.quoted_at else '—'} |"
        for line in stale
    )
    return "\n".join(rows)


def _moment(moment: datetime) -> str:
    return moment.astimezone(DISPLAY_TIMEZONE).strftime("%d/%m/%Y %H:%M UTC")


def _percent(ratio: float) -> str:
    return f"{ratio * 100:.1f} %".replace(".", ",")
