"""Comptes annuels des actions du catalogue (ANA-02, ADR-007 D15).

Révision : 0007
Précédente : 0006
Créée le : 2026-10-28

- `company_fundamentals` : chiffre d'affaires, résultat net part du groupe, BPA dilué, dividende
  par action, dette financière, trésorerie, capitaux propres (et total de l'actif d'une banque),
  pour l'exercice publié et le précédent, avec leurs concepts XBRL et le rapport d'origine ;
- deux sources citées à l'écran : SEC EDGAR (10-K) et filings.xbrl.org (rapports ESEF) ;
- un instantané : les comptes 2025 et 2024 lus dans les rapports récupérés le 28/10/2026 à
  01:51 UTC (`fundamentals_sources.py`). `task data:download` puis `task data:import` les
  remplacent par les derniers rapports publiés.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SNAPSHOT_RETRIEVED_AT = "2026-10-28T01:51:18Z"
SEC_SOURCE = "SEC_EDGAR"
ESEF_SOURCE = "ESEF_FILINGS"

FUNDAMENTAL_SOURCES = [
    (
        SEC_SOURCE,
        "U.S. Securities and Exchange Commission, EDGAR : comptes XBRL des rapports annuels 10-K",
        "https://www.sec.gov/search-filings",
        "Informations publiques de la SEC : copie et diffusion libres, en citant la SEC comme "
        "source",
    ),
    (
        ESEF_SOURCE,
        "filings.xbrl.org (XBRL International) : rapports financiers annuels européens (ESEF)",
        "https://filings.xbrl.org",
        "Aucune restriction d'utilisation des données (filings.xbrl.org) ; rapports déposés par "
        "les sociétés auprès de l'AMF (France) et de l'AFM (Pays-Bas)",
    ),
]

# Société → rapport annuel d'origine (exercice 2025), cité à l'écran
REPORTS = {
    "KO": "https://www.sec.gov/Archives/edgar/data/21344/000162828026010047/",
    "JPM": "https://www.sec.gov/Archives/edgar/data/19617/000162828026008131/",
    "IBM": "https://www.sec.gov/Archives/edgar/data/51143/000005114326000010/",
    "TTE": (
        "https://filings.xbrl.org/529900S21EQ1BO4ESM68/2025-12-31/ESEF/FR/0/"
        "529900S21EQ1BO4ESM68-2025-12-31-1-fr/reports/529900S21EQ1BO4ESM68-2025-12-31-1-fr.xhtml"
    ),
    "SAN": (
        "https://filings.xbrl.org/549300E9PC51EN656011/2025-12-31/ESEF/FR/0/sny-2025-12-31-2-fr/"
        "reports/sny-2025-12-31-2-fr.xhtml"
    ),
    "AIR": (
        "https://filings.xbrl.org/MINO79WLOO247M1IL051/2025-12-31/ESEF/NL/0/"
        "MINO79WLOO247M1IL051-2025-12-31-1-en/reports/MINO79WLOO247M1IL051-2025-12-31-1-en.xhtml"
    ),
}
# Les sociétés américaines publient à la SEC, les européennes en ESEF
SOURCES = {"KO": SEC_SOURCE, "JPM": SEC_SOURCE, "IBM": SEC_SOURCE}
# Ce que désigne le dividende par action publié (proposé, versé ou déclaré)
DIVIDEND_BASIS = {
    "KO": "PAID",
    "JPM": "DECLARED",
    "IBM": "PAID",
    "TTE": "PROPOSED",
    "SAN": "PAID",
    "AIR": "PROPOSED",
}
IFRS_PROPOSED_DIVIDEND = (
    "ifrs-full:DividendsProposedOrDeclaredBeforeFinancialStatementsAuthorisedForIssue"
    "ButNotRecognisedAsDistributionToOwnersPerShare"
)
IFRS_BORROWINGS = (
    "ifrs-full:LongtermBorrowings + "
    "ifrs-full:CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings"
)
# Concepts XBRL lus (additionnés s'il y en a plusieurs), comme dans `fundamentals_sources.py`
COMMON_CONCEPTS = {
    SEC_SOURCE: {
        "REVENUE": "us-gaap:Revenues",
        "NET_INCOME": "us-gaap:NetIncomeLoss",
        "DILUTED_EPS": "us-gaap:EarningsPerShareDiluted",
        "CASH": "us-gaap:CashAndCashEquivalentsAtCarryingValue",
        "EQUITY": "us-gaap:StockholdersEquity",
    },
    ESEF_SOURCE: {
        "NET_INCOME": "ifrs-full:ProfitLossAttributableToOwnersOfParent",
        "DILUTED_EPS": "ifrs-full:DilutedEarningsLossPerShare",
        "CASH": "ifrs-full:CashAndCashEquivalents",
        "EQUITY": "ifrs-full:EquityAttributableToOwnersOfParent",
    },
}
COMPANY_CONCEPTS = {
    ("KO", "DIVIDEND_PER_SHARE"): "us-gaap:CommonStockDividendsPerShareCashPaid",
    ("KO", "FINANCIAL_DEBT"): (
        "us-gaap:NotesAndLoansPayable + us-gaap:LongTermDebtAndCapitalLeaseObligationsCurrent + "
        "us-gaap:LongTermDebtAndCapitalLeaseObligations"
    ),
    ("JPM", "DIVIDEND_PER_SHARE"): "us-gaap:CommonStockDividendsPerShareDeclared",
    ("JPM", "TOTAL_ASSETS"): "us-gaap:Assets",
    ("IBM", "DIVIDEND_PER_SHARE"): "us-gaap:CommonStockDividendsPerShareCashPaid",
    ("IBM", "FINANCIAL_DEBT"): "us-gaap:ShortTermBorrowings + us-gaap:LongTermDebtNoncurrent",
    ("TTE", "REVENUE"): "tot:RevenueFromContractsWithCustomersExcludingExciseTax",
    ("TTE", "DIVIDEND_PER_SHARE"): IFRS_PROPOSED_DIVIDEND,
    ("TTE", "FINANCIAL_DEBT"): IFRS_BORROWINGS,
    ("SAN", "REVENUE"): "ifrs-full:RevenueFromSaleOfGoods",
    ("SAN", "DIVIDEND_PER_SHARE"): "ifrs-full:DividendsPaidOrdinarySharesPerShare",
    ("SAN", "FINANCIAL_DEBT"): IFRS_BORROWINGS,
    ("AIR", "REVENUE"): "ifrs-full:Revenue",
    ("AIR", "DIVIDEND_PER_SHARE"): IFRS_PROPOSED_DIVIDEND,
    ("AIR", "FINANCIAL_DEBT"): (
        "airbus:LongtermFinancingLiabilities + airbus:ShorttermFinancingLiabilities"
    ),
}

# (société, indicateur, exercice, montant, devise) : montants entiers, BPA et dividende par action
SNAPSHOT = [
    ("KO", "REVENUE", 2025, "47941000000", "USD"),
    ("KO", "REVENUE", 2024, "47061000000", "USD"),
    ("KO", "NET_INCOME", 2025, "13107000000", "USD"),
    ("KO", "NET_INCOME", 2024, "10631000000", "USD"),
    ("KO", "DILUTED_EPS", 2025, "3.04", "USD"),
    ("KO", "DILUTED_EPS", 2024, "2.46", "USD"),
    ("KO", "DIVIDEND_PER_SHARE", 2025, "2.04", "USD"),
    ("KO", "DIVIDEND_PER_SHARE", 2024, "1.94", "USD"),
    ("KO", "FINANCIAL_DEBT", 2025, "45492000000", "USD"),
    ("KO", "FINANCIAL_DEBT", 2024, "44522000000", "USD"),
    ("KO", "CASH", 2025, "10270000000", "USD"),
    ("KO", "CASH", 2024, "10828000000", "USD"),
    ("KO", "EQUITY", 2025, "32169000000", "USD"),
    ("KO", "EQUITY", 2024, "24856000000", "USD"),
    ("JPM", "REVENUE", 2025, "182447000000", "USD"),
    ("JPM", "REVENUE", 2024, "177556000000", "USD"),
    ("JPM", "NET_INCOME", 2025, "57048000000", "USD"),
    ("JPM", "NET_INCOME", 2024, "58471000000", "USD"),
    ("JPM", "DILUTED_EPS", 2025, "20.02", "USD"),
    ("JPM", "DILUTED_EPS", 2024, "19.75", "USD"),
    ("JPM", "DIVIDEND_PER_SHARE", 2025, "5.8", "USD"),
    ("JPM", "DIVIDEND_PER_SHARE", 2024, "4.8", "USD"),
    ("JPM", "EQUITY", 2025, "362438000000", "USD"),
    ("JPM", "EQUITY", 2024, "344758000000", "USD"),
    ("JPM", "TOTAL_ASSETS", 2025, "4424900000000", "USD"),
    ("JPM", "TOTAL_ASSETS", 2024, "4002814000000", "USD"),
    ("IBM", "REVENUE", 2025, "67535000000", "USD"),
    ("IBM", "REVENUE", 2024, "62753000000", "USD"),
    ("IBM", "NET_INCOME", 2025, "10593000000", "USD"),
    ("IBM", "NET_INCOME", 2024, "6023000000", "USD"),
    ("IBM", "DILUTED_EPS", 2025, "11.17", "USD"),
    ("IBM", "DILUTED_EPS", 2024, "6.43", "USD"),
    ("IBM", "DIVIDEND_PER_SHARE", 2025, "6.71", "USD"),
    ("IBM", "DIVIDEND_PER_SHARE", 2024, "6.67", "USD"),
    ("IBM", "FINANCIAL_DEBT", 2025, "61260000000", "USD"),
    ("IBM", "FINANCIAL_DEBT", 2024, "54973000000", "USD"),
    ("IBM", "CASH", 2025, "13587000000", "USD"),
    ("IBM", "CASH", 2024, "13947000000", "USD"),
    ("IBM", "EQUITY", 2025, "32648000000", "USD"),
    ("IBM", "EQUITY", 2024, "27307000000", "USD"),
    ("TTE", "REVENUE", 2025, "182344000000", "USD"),
    ("TTE", "REVENUE", 2024, "195610000000", "USD"),
    ("TTE", "NET_INCOME", 2025, "13127000000", "USD"),
    ("TTE", "NET_INCOME", 2024, "15758000000", "USD"),
    ("TTE", "DILUTED_EPS", 2025, "5.78", "USD"),
    ("TTE", "DILUTED_EPS", 2024, "6.69", "USD"),
    ("TTE", "DIVIDEND_PER_SHARE", 2025, "3.4", "EUR"),
    ("TTE", "FINANCIAL_DEBT", 2025, "61033000000", "USD"),
    ("TTE", "FINANCIAL_DEBT", 2024, "53557000000", "USD"),
    ("TTE", "CASH", 2025, "26202000000", "USD"),
    ("TTE", "CASH", 2024, "25844000000", "USD"),
    ("TTE", "EQUITY", 2025, "114883000000", "USD"),
    ("TTE", "EQUITY", 2024, "117858000000", "USD"),
    ("SAN", "REVENUE", 2025, "43626000000", "EUR"),
    ("SAN", "REVENUE", 2024, "41081000000", "EUR"),
    ("SAN", "NET_INCOME", 2025, "7813000000", "EUR"),
    ("SAN", "NET_INCOME", 2024, "5560000000", "EUR"),
    ("SAN", "DILUTED_EPS", 2025, "6.37", "EUR"),
    ("SAN", "DILUTED_EPS", 2024, "4.43", "EUR"),
    ("SAN", "DIVIDEND_PER_SHARE", 2025, "3.92", "EUR"),
    ("SAN", "DIVIDEND_PER_SHARE", 2024, "3.76", "EUR"),
    ("SAN", "FINANCIAL_DEBT", 2025, "18590000000", "EUR"),
    ("SAN", "FINANCIAL_DEBT", 2024, "16000000000", "EUR"),
    ("SAN", "CASH", 2025, "7657000000", "EUR"),
    ("SAN", "CASH", 2024, "7441000000", "EUR"),
    ("SAN", "EQUITY", 2025, "71376000000", "EUR"),
    ("SAN", "EQUITY", 2024, "77507000000", "EUR"),
    ("AIR", "REVENUE", 2025, "73420000000", "EUR"),
    ("AIR", "REVENUE", 2024, "69230000000", "EUR"),
    ("AIR", "NET_INCOME", 2025, "5221000000", "EUR"),
    ("AIR", "NET_INCOME", 2024, "4232000000", "EUR"),
    ("AIR", "DILUTED_EPS", 2025, "6.6", "EUR"),
    ("AIR", "DILUTED_EPS", 2024, "5.35", "EUR"),
    ("AIR", "DIVIDEND_PER_SHARE", 2025, "3.2", "EUR"),
    ("AIR", "FINANCIAL_DEBT", 2025, "14249000000", "EUR"),
    ("AIR", "FINANCIAL_DEBT", 2024, "14279000000", "EUR"),
    ("AIR", "CASH", 2025, "14128000000", "EUR"),
    ("AIR", "CASH", 2024, "15003000000", "EUR"),
    ("AIR", "EQUITY", 2025, "26104000000", "EUR"),
    ("AIR", "EQUITY", 2024, "19606000000", "EUR"),
]


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE company_fundamentals (
            symbol         text NOT NULL REFERENCES instruments (symbol),
            metric         text NOT NULL CHECK (metric IN ('REVENUE', 'NET_INCOME', 'DILUTED_EPS',
                'DIVIDEND_PER_SHARE', 'FINANCIAL_DEBT', 'CASH', 'EQUITY', 'TOTAL_ASSETS')),
            fiscal_year    integer NOT NULL CHECK (fiscal_year BETWEEN 1990 AND 2100),
            period_end     date NOT NULL,
            value          numeric(24, 6) NOT NULL CHECK (value <> 'NaN'),
            currency       text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
            dividend_basis text CHECK (dividend_basis IN ('PROPOSED', 'PAID', 'DECLARED')),
            concepts       text NOT NULL,
            source         text NOT NULL REFERENCES data_sources (code),
            filing_url     text NOT NULL,
            PRIMARY KEY (symbol, metric, fiscal_year),
            CHECK ((metric = 'DIVIDEND_PER_SHARE') = (dividend_basis IS NOT NULL))
        )
        """
    )
    for code, name, url, licence in FUNDAMENTAL_SOURCES:
        op.get_bind().exec_driver_sql(
            "INSERT INTO data_sources (code, name, kind, url, licence, retrieved_at) "
            "VALUES (%s, %s, 'DATASET', %s, %s, %s)",
            (code, name, url, licence, SNAPSHOT_RETRIEVED_AT),
        )
    for symbol, metric, fiscal_year, value, currency in SNAPSHOT:
        source = SOURCES.get(symbol, ESEF_SOURCE)
        concepts = COMPANY_CONCEPTS.get((symbol, metric)) or COMMON_CONCEPTS[source][metric]
        basis = DIVIDEND_BASIS[symbol] if metric == "DIVIDEND_PER_SHARE" else None
        op.get_bind().exec_driver_sql(
            "INSERT INTO company_fundamentals (symbol, metric, fiscal_year, period_end, value, "
            "currency, dividend_basis, concepts, source, filing_url) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (
                symbol,
                metric,
                fiscal_year,
                f"{fiscal_year}-12-31",
                value,
                currency,
                basis,
                concepts,
                source,
                REPORTS[symbol],
            ),
        )


def downgrade() -> None:
    op.execute("DROP TABLE company_fundamentals")
    op.execute("DELETE FROM data_sources WHERE code IN ('SEC_EDGAR', 'ESEF_FILINGS')")
