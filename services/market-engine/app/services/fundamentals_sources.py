"""Comptes annuels des actions du catalogue (ANA-02, ADR-007 D15) : où les lire, et comment.

Deux sources officielles, gratuites et sans clé, citées à l'écran :
- SEC EDGAR (`companyfacts`) : chiffres XBRL des rapports annuels déposés à la SEC, 10-K des
  sociétés américaines et 20-F des sociétés étrangères cotées aux États-Unis (étape 3, ADR-014) ;
- filings.xbrl.org : rapports annuels européens au format ESEF (xBRL-JSON).

Chaque société balise ses comptes à sa façon : la table `COMPANY_FILINGS` dit, indicateur par
indicateur, quels concepts XBRL lire (et additionner, pour la dette). Un indicateur n'y figure que
si la société le balise avec un concept standard : sinon il reste « non publié » à l'écran plutôt
qu'approché (la dette de Caterpillar, dont la part à moins d'un an n'a pas de concept standard).
Les sociétés sans source structurée, gratuite et vérifiée sont dans `ACCOUNTS_NOT_AVAILABLE`, avec
la raison affichée à l'écran. Fonctions de lecture pures : un document JSON en entrée, des chiffres
datés et sourcés en sortie.
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any

from app.domain.fundamentals import CompanyFigure, DividendBasis, FundamentalMetric

SEC_SOURCE = "SEC_EDGAR"
ESEF_SOURCE = "ESEF_FILINGS"
SEC_COMPANY_FACTS_URL = "https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json"
SEC_ARCHIVES_URL = "https://www.sec.gov/Archives/edgar/data/{cik}/{accession}/"
ESEF_BASE_URL = "https://filings.xbrl.org"
ESEF_FILINGS_API = f"{ESEF_BASE_URL}/api/filings"
# Rapports annuels : 10-K (sociétés américaines), 20-F (sociétés étrangères)
SEC_ANNUAL_FORMS = frozenset({"10-K", "20-F"})
# Un exercice dure un an : on écarte les trimestres et les cumuls de 9 mois.
MIN_FISCAL_YEAR_DAYS = 350
MAX_FISCAL_YEAR_DAYS = 380
# L'exercice publié et le précédent : assez pour lire une croissance sur un an.
FISCAL_YEARS_KEPT = 2

Metric = FundamentalMetric
COMMON_SEC = {
    Metric.REVENUE: ("us-gaap:Revenues",),
    Metric.NET_INCOME: ("us-gaap:NetIncomeLoss",),
    Metric.DILUTED_EPS: ("us-gaap:EarningsPerShareDiluted",),
    Metric.CASH: ("us-gaap:CashAndCashEquivalentsAtCarryingValue",),
    Metric.EQUITY: ("us-gaap:StockholdersEquity",),
}
COMMON_IFRS = {
    Metric.NET_INCOME: ("ifrs-full:ProfitLossAttributableToOwnersOfParent",),
    Metric.DILUTED_EPS: ("ifrs-full:DilutedEarningsLossPerShare",),
    Metric.CASH: ("ifrs-full:CashAndCashEquivalents",),
    Metric.EQUITY: ("ifrs-full:EquityAttributableToOwnersOfParent",),
}
IFRS_BORROWINGS = (
    "ifrs-full:LongtermBorrowings",
    "ifrs-full:CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings",
)
SEC_REVENUE_FROM_CUSTOMERS = ("us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax",)
# Dette à long terme : part à moins d'un an et part à plus d'un an
SEC_LONG_TERM_DEBT = ("us-gaap:LongTermDebtCurrent", "us-gaap:LongTermDebtNoncurrent")
SEC_DECLARED_DIVIDEND = ("us-gaap:CommonStockDividendsPerShareDeclared",)
SEC_PAID_DIVIDEND = ("us-gaap:CommonStockDividendsPerShareCashPaid",)
# Capitaux propres, intérêts minoritaires compris : seul concept publié par J&J et Caterpillar
SEC_TOTAL_EQUITY = (
    "us-gaap:StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
)
IFRS_PROPOSED_DIVIDEND = (
    "ifrs-full:DividendsProposedOrDeclaredBeforeFinancialStatementsAuthorisedForIssue"
    "ButNotRecognisedAsDistributionToOwnersPerShare"
)


@dataclass(frozen=True, slots=True)
class CompanyFiling:
    """Où lire les comptes d'une société, et quels concepts XBRL additionner par indicateur."""

    symbol: str
    source: str
    identifier: str  # CIK à 10 chiffres (SEC) ou LEI (ESEF)
    concepts: Mapping[FundamentalMetric, tuple[str, ...]]
    # Ce que désigne le dividende par action ; aucun pour une société qui n'en balise pas
    dividend_basis: DividendBasis | None = None

    @property
    def download_file(self) -> str:
        prefix = "sec" if self.source == SEC_SOURCE else "esef"
        return f"fundamentals/{prefix}-{self.symbol}.json"

    @property
    def listing_file(self) -> str:
        """Liste des dépôts ESEF de la société : donne l'adresse du rapport lisible."""
        return f"fundamentals/esef-{self.symbol}-filings.json"


COMPANY_FILINGS = [
    CompanyFiling(
        "KO",
        SEC_SOURCE,
        "0000021344",
        {
            **COMMON_SEC,
            Metric.DIVIDEND_PER_SHARE: ("us-gaap:CommonStockDividendsPerShareCashPaid",),
            # Emprunts à court terme, part à moins d'un an et part à plus d'un an de la dette
            Metric.FINANCIAL_DEBT: (
                "us-gaap:NotesAndLoansPayable",
                "us-gaap:LongTermDebtAndCapitalLeaseObligationsCurrent",
                "us-gaap:LongTermDebtAndCapitalLeaseObligations",
            ),
        },
        DividendBasis.PAID,
    ),
    CompanyFiling(
        "JPM",
        SEC_SOURCE,
        "0000019617",
        {
            Metric.REVENUE: COMMON_SEC[Metric.REVENUE],
            Metric.NET_INCOME: COMMON_SEC[Metric.NET_INCOME],
            Metric.DILUTED_EPS: COMMON_SEC[Metric.DILUTED_EPS],
            Metric.EQUITY: COMMON_SEC[Metric.EQUITY],
            Metric.DIVIDEND_PER_SHARE: ("us-gaap:CommonStockDividendsPerShareDeclared",),
            # Banque : levier (total de l'actif / capitaux propres) plutôt que dette nette
            Metric.TOTAL_ASSETS: ("us-gaap:Assets",),
        },
        DividendBasis.DECLARED,
    ),
    CompanyFiling(
        "IBM",
        SEC_SOURCE,
        "0000051143",
        {
            **COMMON_SEC,
            Metric.DIVIDEND_PER_SHARE: ("us-gaap:CommonStockDividendsPerShareCashPaid",),
            Metric.FINANCIAL_DEBT: (
                "us-gaap:ShortTermBorrowings",
                "us-gaap:LongTermDebtNoncurrent",
            ),
        },
        DividendBasis.PAID,
    ),
    CompanyFiling(
        "AAPL",
        SEC_SOURCE,
        "0000320193",
        {
            **COMMON_SEC,
            Metric.REVENUE: SEC_REVENUE_FROM_CUSTOMERS,
            Metric.DIVIDEND_PER_SHARE: SEC_DECLARED_DIVIDEND,
            # Billets de trésorerie, puis dette à long terme
            Metric.FINANCIAL_DEBT: ("us-gaap:CommercialPaper", *SEC_LONG_TERM_DEBT),
        },
        DividendBasis.DECLARED,
    ),
    CompanyFiling(
        "AMZN",
        SEC_SOURCE,
        "0001018724",
        {
            **COMMON_SEC,
            Metric.REVENUE: SEC_REVENUE_FROM_CUSTOMERS,
            # Amazon ne verse pas de dividende
            Metric.FINANCIAL_DEBT: ("us-gaap:ShortTermBorrowings", *SEC_LONG_TERM_DEBT),
        },
    ),
    CompanyFiling(
        "MSFT",
        SEC_SOURCE,
        "0000789019",
        {
            **COMMON_SEC,
            Metric.REVENUE: SEC_REVENUE_FROM_CUSTOMERS,
            Metric.DIVIDEND_PER_SHARE: SEC_DECLARED_DIVIDEND,
            Metric.FINANCIAL_DEBT: SEC_LONG_TERM_DEBT,
        },
        DividendBasis.DECLARED,
    ),
    CompanyFiling(
        "CAT",
        SEC_SOURCE,
        "0000018230",
        {
            Metric.REVENUE: COMMON_SEC[Metric.REVENUE],
            # Résultat revenant aux actionnaires ordinaires
            Metric.NET_INCOME: ("us-gaap:NetIncomeLossAvailableToCommonStockholdersBasic",),
            Metric.DILUTED_EPS: COMMON_SEC[Metric.DILUTED_EPS],
            Metric.CASH: COMMON_SEC[Metric.CASH],
            Metric.EQUITY: SEC_TOTAL_EQUITY,
            Metric.DIVIDEND_PER_SHARE: SEC_DECLARED_DIVIDEND,
        },
        DividendBasis.DECLARED,
    ),
    CompanyFiling(
        "JNJ",
        SEC_SOURCE,
        "0000200406",
        {
            **COMMON_SEC,
            Metric.REVENUE: SEC_REVENUE_FROM_CUSTOMERS,
            Metric.EQUITY: SEC_TOTAL_EQUITY,
            Metric.DIVIDEND_PER_SHARE: SEC_PAID_DIVIDEND,
            # Emprunts et billets à moins d'un an, puis dette à plus d'un an
            Metric.FINANCIAL_DEBT: ("us-gaap:DebtCurrent", "us-gaap:LongTermDebtNoncurrent"),
        },
        DividendBasis.PAID,
    ),
    CompanyFiling(
        "XOM",
        SEC_SOURCE,
        "0000034088",
        {
            **COMMON_SEC,
            Metric.DIVIDEND_PER_SHARE: SEC_PAID_DIVIDEND,
            Metric.FINANCIAL_DEBT: (
                "us-gaap:DebtCurrent",
                "us-gaap:LongTermDebtAndCapitalLeaseObligations",
            ),
        },
        DividendBasis.PAID,
    ),
    CompanyFiling(
        "ASML",
        SEC_SOURCE,
        "0000937966",
        {
            **COMMON_SEC,
            Metric.REVENUE: SEC_REVENUE_FROM_CUSTOMERS,
            Metric.DIVIDEND_PER_SHARE: SEC_DECLARED_DIVIDEND,
            Metric.FINANCIAL_DEBT: SEC_LONG_TERM_DEBT,
        },
        DividendBasis.DECLARED,
    ),
    CompanyFiling(
        "SAP",
        SEC_SOURCE,
        "0001000184",
        {
            **COMMON_IFRS,
            Metric.REVENUE: ("ifrs-full:Revenue",),
            Metric.DIVIDEND_PER_SHARE: (IFRS_PROPOSED_DIVIDEND,),
            Metric.FINANCIAL_DEBT: IFRS_BORROWINGS,
        },
        DividendBasis.PROPOSED,
    ),
    CompanyFiling(
        "9988",
        SEC_SOURCE,
        "0001577552",
        # Alibaba : ni dividende annuel ni dette complète balisés en concepts standard
        {**COMMON_SEC},
    ),
    CompanyFiling(
        "INFY",
        SEC_SOURCE,
        "0001067491",
        {
            **COMMON_IFRS,
            Metric.REVENUE: ("ifrs-full:RevenueFromContractsWithCustomers",),
        },
    ),
    CompanyFiling(
        "7203",
        SEC_SOURCE,
        "0001094517",
        {
            **COMMON_IFRS,
            Metric.REVENUE: ("ifrs-full:Revenue",),
            # Toyota : dette de l'industrie et du financement des ventes, ensemble
            Metric.FINANCIAL_DEBT: IFRS_BORROWINGS,
        },
    ),
    CompanyFiling(
        "6758",
        SEC_SOURCE,
        "0000313838",
        {
            **COMMON_IFRS,
            Metric.REVENUE: ("ifrs-full:Revenue",),
            # Emprunts à court terme, part à moins d'un an et part à plus d'un an de la dette.
            # Dividende écarté : les montants balisés mêlent ceux d'avant et d'après la division
            # des actions par cinq (octobre 2024).
            Metric.FINANCIAL_DEBT: (
                "ifrs-full:ShorttermBorrowings",
                "ifrs-full:CurrentPortionOfLongtermBorrowings",
                "ifrs-full:LongtermBorrowings",
            ),
        },
    ),
    CompanyFiling(
        "2330",
        SEC_SOURCE,
        "0001046179",
        {
            **COMMON_IFRS,
            Metric.REVENUE: ("ifrs-full:Revenue",),
            # Obligations émises, emprunts bancaires, et leur part à moins d'un an (une ligne)
            Metric.FINANCIAL_DEBT: (
                "ifrs-full:NoncurrentPortionOfNoncurrentBondsIssued",
                "ifrs-full:LongtermBorrowings",
                "ifrs-full:CurrentPortionOfLongtermBorrowings",
            ),
        },
    ),
    CompanyFiling(
        "PETR4",
        SEC_SOURCE,
        "0001119639",
        {
            **COMMON_IFRS,
            Metric.REVENUE: ("ifrs-full:Revenue",),
            Metric.FINANCIAL_DEBT: IFRS_BORROWINGS,
        },
    ),
    CompanyFiling(
        "VALE3",
        SEC_SOURCE,
        "0000917851",
        # Vale ne balise pas de BPA annuel dans son 20-F, ni sa dette en concepts standard
        {
            Metric.REVENUE: ("ifrs-full:Revenue",),
            Metric.NET_INCOME: COMMON_IFRS[Metric.NET_INCOME],
            Metric.CASH: COMMON_IFRS[Metric.CASH],
            Metric.EQUITY: COMMON_IFRS[Metric.EQUITY],
        },
    ),
    CompanyFiling(
        "TTE",
        ESEF_SOURCE,
        "529900S21EQ1BO4ESM68",
        {
            **COMMON_IFRS,
            # « Produits des ventes » : chiffre d'affaires hors droits d'accises
            Metric.REVENUE: ("tot:RevenueFromContractsWithCustomersExcludingExciseTax",),
            Metric.DIVIDEND_PER_SHARE: (IFRS_PROPOSED_DIVIDEND,),
            Metric.FINANCIAL_DEBT: IFRS_BORROWINGS,
        },
        DividendBasis.PROPOSED,
    ),
    CompanyFiling(
        "SAN",
        ESEF_SOURCE,
        "549300E9PC51EN656011",
        {
            **COMMON_IFRS,
            # Chiffre d'affaires publié par Sanofi : ventes nettes (hors autres revenus)
            Metric.REVENUE: ("ifrs-full:RevenueFromSaleOfGoods",),
            Metric.DIVIDEND_PER_SHARE: ("ifrs-full:DividendsPaidOrdinarySharesPerShare",),
            Metric.FINANCIAL_DEBT: IFRS_BORROWINGS,
        },
        DividendBasis.PAID,
    ),
    CompanyFiling(
        "AIR",
        ESEF_SOURCE,
        "MINO79WLOO247M1IL051",
        {
            **COMMON_IFRS,
            Metric.REVENUE: ("ifrs-full:Revenue",),
            Metric.DIVIDEND_PER_SHARE: (IFRS_PROPOSED_DIVIDEND,),
            # Airbus publie sa dette financière avec ses propres concepts
            Metric.FINANCIAL_DEBT: (
                "airbus:LongtermFinancingLiabilities",
                "airbus:ShorttermFinancingLiabilities",
            ),
        },
        DividendBasis.PROPOSED,
    ),
    CompanyFiling(
        "MC",
        ESEF_SOURCE,
        "IOG4E947OATN0KJYSD45",
        {
            **COMMON_IFRS,
            Metric.REVENUE: ("ifrs-full:Revenue",),
            Metric.DIVIDEND_PER_SHARE: (IFRS_PROPOSED_DIVIDEND,),
            Metric.FINANCIAL_DEBT: IFRS_BORROWINGS,
        },
        DividendBasis.PROPOSED,
    ),
]

# Sociétés du catalogue sans comptes structurés, gratuits et vérifiés : la raison, à l'écran
# (recherche du 29/10/2026, ADR-014).
ACCOUNTS_NOT_AVAILABLE = {
    "SIE": (
        "Siemens ne publie pas ses comptes dans une base structurée gratuite vérifiée : "
        "filings.xbrl.org ne contient aucun dépôt allemand, et le registre allemand "
        "(Unternehmensregister) n'a pas d'accès gratuit par programme."
    ),
    "NESN": (
        "La Suisse n'impose pas le format européen ESEF : aucun dépôt structuré officiel de "
        "Nestlé n'a été trouvé, et son site refuse les robots."
    ),
    "0700": (
        "La Bourse de Hong Kong (HKEXnews) publie les comptes de Tencent en documents, sans "
        "données structurées gratuites."
    ),
    "005930": (
        "Le régulateur coréen (OpenDART) publie les comptes de Samsung Electronics en données "
        "structurées, mais seulement avec une clé d'accès personnelle, que Floorlight n'utilise "
        "pas."
    ),
    "RELIANCE": (
        "La Bourse nationale de l'Inde et le registre des sociétés indien refusent l'accès "
        "automatisé : aucune source structurée vérifiable pour Reliance Industries."
    ),
}


@dataclass(frozen=True, slots=True)
class ReportedValue:
    """Une valeur publiée pour un concept : fin de période, montant, devise, dépôt d'origine."""

    period_end: date
    value: Decimal
    currency: str
    filing: str


def sec_company_facts_url(filing: CompanyFiling) -> str:
    return SEC_COMPANY_FACTS_URL.format(cik=filing.identifier)


def parse_sec_company_facts(
    document: Mapping[str, Any], filing: CompanyFiling
) -> list[CompanyFigure]:
    """Chiffres des deux derniers exercices, tirés des rapports annuels (10-K, 20-F) de
    `companyfacts`."""
    facts = document["facts"]
    by_concept = {
        concept: _sec_annual_values(facts, concept)
        for concepts in filing.concepts.values()
        for concept in concepts
    }
    cik = int(filing.identifier)

    def filing_url(accession: str) -> str:
        return SEC_ARCHIVES_URL.format(cik=cik, accession=accession.replace("-", ""))

    return _figures(filing, by_concept, filing_url)


def _sec_annual_values(facts: Mapping[str, Any], concept: str) -> dict[date, ReportedValue]:
    taxonomy, name = concept.split(":")
    units = facts.get(taxonomy, {}).get(name, {}).get("units", {})
    latest: dict[date, tuple[str, ReportedValue]] = {}
    for unit, values in units.items():
        for fact in values:
            if fact.get("form") not in SEC_ANNUAL_FORMS or not _is_annual(
                fact.get("start"), fact["end"]
            ):
                continue
            end = date.fromisoformat(fact["end"])
            reported = ReportedValue(
                end, Decimal(str(fact["val"])), unit.split("/")[0], fact["accn"]
            )
            # Un chiffre repris dans un rapport plus récent (comparatif) : la dernière version
            if end not in latest or fact["filed"] > latest[end][0]:
                latest[end] = (fact["filed"], reported)
    return {end: reported for end, (_, reported) in latest.items()}


def _is_annual(start: str | None, end: str) -> bool:
    """Un montant « à date » (bilan) ou un flux d'environ un an (compte de résultat)."""
    if start is None:
        return True
    days = (date.fromisoformat(end) - date.fromisoformat(start)).days
    return MIN_FISCAL_YEAR_DAYS <= days <= MAX_FISCAL_YEAR_DAYS


def parse_esef_report(
    document: Mapping[str, Any], filing: CompanyFiling, report_url: str
) -> list[CompanyFigure]:
    """Chiffres de l'exercice et de son comparatif, tirés d'un rapport ESEF en xBRL-JSON.

    Seuls les faits sans axe (ni ventilation par secteur, ni par composante) sont lus."""
    wanted = {concept for concepts in filing.concepts.values() for concept in concepts}
    by_concept: dict[str, dict[date, ReportedValue]] = {concept: {} for concept in wanted}
    for fact in document["facts"].values():
        dimensions = fact["dimensions"]
        concept = dimensions["concept"]
        if concept not in wanted or _has_axis(dimensions):
            continue
        period_end = _esef_period_end(dimensions["period"])
        if period_end is None:
            continue
        unit = dimensions.get("unit", "")
        currency = unit.removeprefix("iso4217:").split("/")[0]
        by_concept[concept].setdefault(
            period_end, ReportedValue(period_end, Decimal(str(fact["value"])), currency, report_url)
        )
    return _figures(filing, by_concept, lambda url: url)


def _has_axis(dimensions: Mapping[str, str]) -> bool:
    """Les axes XBRL sont nommés par un concept (« ifrs-full:SegmentsAxis ») : avec un préfixe."""
    return any(":" in key for key in dimensions)


def _esef_period_end(period: str) -> date | None:
    """Fin d'exercice : « 2025-01-01T00:00:00/2026-01-01T00:00:00 » ou « 2026-01-01T00:00:00 »
    désignent tous deux le 31/12/2025 (en xBRL-JSON, minuit marque la fin de la veille).
    None pour une période qui n'est pas un exercice."""
    if "/" in period:
        start_text, end_text = period.split("/")
        start = datetime.fromisoformat(start_text).date()
        end = datetime.fromisoformat(end_text).date() - timedelta(days=1)
        if not _is_annual(start.isoformat(), end.isoformat()):
            return None
        return end
    return datetime.fromisoformat(period).date() - timedelta(days=1)


def _figures(
    filing: CompanyFiling,
    by_concept: Mapping[str, Mapping[date, ReportedValue]],
    filing_url: Callable[[str], str],
) -> list[CompanyFigure]:
    """Par indicateur : la somme de ses concepts, pour chaque exercice où tous sont publiés."""
    figures = []
    for metric, concepts in filing.concepts.items():
        common_ends = set.intersection(*(set(by_concept[concept]) for concept in concepts))
        for end in sorted(common_ends, reverse=True)[:FISCAL_YEARS_KEPT]:
            parts = [by_concept[concept][end] for concept in concepts]
            figures.append(
                CompanyFigure(
                    symbol=filing.symbol,
                    metric=metric,
                    fiscal_year=end.year,
                    period_end=end,
                    value=sum((part.value for part in parts), Decimal(0)),
                    currency=parts[0].currency,
                    concepts=" + ".join(concepts),
                    source=filing.source,
                    filing_url=filing_url(parts[0].filing),
                    dividend_basis=(
                        filing.dividend_basis if metric is Metric.DIVIDEND_PER_SHARE else None
                    ),
                )
            )
    return figures


def esef_report_location(listing: Mapping[str, Any]) -> tuple[str, str]:
    """Adresses du rapport ESEF le plus récent : (xBRL-JSON à lire, rapport lisible à citer)."""
    latest = max(listing["data"], key=lambda item: item["attributes"]["period_end"])
    attributes = latest["attributes"]
    return ESEF_BASE_URL + attributes["json_url"], ESEF_BASE_URL + attributes["report_url"]
