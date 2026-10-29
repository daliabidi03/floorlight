"""Comptes annuels de toutes les sociétés qui publient des données structurées (étape 3).

Révision : 0021
Précédente : 0020
Créée le : 2026-10-29

- SEC EDGAR lit désormais les rapports annuels 20-F des sociétés étrangères cotées aux États-Unis,
  en plus des 10-K : 15 sociétés de plus (Apple, Amazon, Microsoft, Caterpillar, Johnson & Johnson,
  ExxonMobil, ASML, SAP, Alibaba, Infosys, Toyota, Sony, TSMC, Petrobras, Vale), et LVMH en ESEF.
- Un instantané : les chiffres lus par `fundamentals_sources.py` dans `companyfacts`, récupéré le
  29/10/2026 à 09:27 UTC, et dans le rapport ESEF 2024 de LVMH, récupéré à 09:31 UTC (le rapport
  2025 n'est pas encore indexé par filings.xbrl.org). `task data:download` (avec l'adresse de
  contact SEC_CONTACT_EMAIL que la SEC exige) puis `task data:import` les remplacent.
- Un chiffre déjà importé est gardé ; la date de récupération d'une source n'est jamais reculée.
- Siemens, Nestlé, Tencent, Samsung Electronics et Reliance Industries n'ont pas de source
  structurée, gratuite et vérifiée : leur fiche le dit (`ACCOUNTS_NOT_AVAILABLE`).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0021"
down_revision: str | None = "0020"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SEC_RETRIEVED_AT = "2026-10-29T09:27:41Z"
ESEF_RETRIEVED_AT = "2026-10-29T09:31:00Z"
SEC_NAME = (
    "U.S. Securities and Exchange Commission, EDGAR : comptes XBRL des rapports annuels 10-K "
    "(sociétés américaines) et 20-F (sociétés étrangères)"
)
PREVIOUS_SEC_NAME = (
    "U.S. Securities and Exchange Commission, EDGAR : comptes XBRL des rapports annuels 10-K"
)
SEC_ARCHIVES_URL = "https://www.sec.gov/Archives/edgar/data/{cik}/{accession}/"
# Rapport ESEF 2024 de LVMH, cité à l'écran
LVMH_REPORT = (
    "https://filings.xbrl.org/IOG4E947OATN0KJYSD45/2024-12-31/ESEF/FR/0/"
    "IOG4E947OATN0KJYSD45-2024-12-31-0-fr/reports/IOG4E947OATN0KJYSD45-2024-12-31-0-fr.xhtml"
)
IFRS_PROPOSED_DIVIDEND = (
    "ifrs-full:DividendsProposedOrDeclaredBeforeFinancialStatementsAuthorisedForIssue"
    "ButNotRecognisedAsDistributionToOwnersPerShare"
)
# Société → CIK à la SEC (les autres publient en ESEF)
CIKS = {
    "AAPL": 320193,
    "AMZN": 1018724,
    "MSFT": 789019,
    "CAT": 18230,
    "JNJ": 200406,
    "XOM": 34088,
    "ASML": 937966,
    "SAP": 1000184,
    "9988": 1577552,
    "INFY": 1067491,
    "7203": 1094517,
    "6758": 313838,
    "2330": 1046179,
    "PETR4": 1119639,
    "VALE3": 917851,
}
# Ce que désigne le dividende par action publié
DIVIDEND_BASIS = {
    "AAPL": "DECLARED",
    "MSFT": "DECLARED",
    "CAT": "DECLARED",
    "JNJ": "PAID",
    "XOM": "PAID",
    "ASML": "DECLARED",
    "SAP": "PROPOSED",
    "MC": "PROPOSED",
}
# Concepts XBRL lus, additionnés s'il y en a plusieurs (comme `fundamentals_sources.py`)
CONCEPTS: dict[str, dict[str, tuple[str, ...]]] = {
    "AAPL": {
        "REVENUE": ("us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax",),
        "NET_INCOME": ("us-gaap:NetIncomeLoss",),
        "DILUTED_EPS": ("us-gaap:EarningsPerShareDiluted",),
        "CASH": ("us-gaap:CashAndCashEquivalentsAtCarryingValue",),
        "EQUITY": ("us-gaap:StockholdersEquity",),
        "DIVIDEND_PER_SHARE": ("us-gaap:CommonStockDividendsPerShareDeclared",),
        "FINANCIAL_DEBT": (
            "us-gaap:CommercialPaper",
            "us-gaap:LongTermDebtCurrent",
            "us-gaap:LongTermDebtNoncurrent",
        ),
    },
    "AMZN": {
        "REVENUE": ("us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax",),
        "NET_INCOME": ("us-gaap:NetIncomeLoss",),
        "DILUTED_EPS": ("us-gaap:EarningsPerShareDiluted",),
        "CASH": ("us-gaap:CashAndCashEquivalentsAtCarryingValue",),
        "EQUITY": ("us-gaap:StockholdersEquity",),
        "FINANCIAL_DEBT": (
            "us-gaap:ShortTermBorrowings",
            "us-gaap:LongTermDebtCurrent",
            "us-gaap:LongTermDebtNoncurrent",
        ),
    },
    "MSFT": {
        "REVENUE": ("us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax",),
        "NET_INCOME": ("us-gaap:NetIncomeLoss",),
        "DILUTED_EPS": ("us-gaap:EarningsPerShareDiluted",),
        "CASH": ("us-gaap:CashAndCashEquivalentsAtCarryingValue",),
        "EQUITY": ("us-gaap:StockholdersEquity",),
        "DIVIDEND_PER_SHARE": ("us-gaap:CommonStockDividendsPerShareDeclared",),
        "FINANCIAL_DEBT": (
            "us-gaap:LongTermDebtCurrent",
            "us-gaap:LongTermDebtNoncurrent",
        ),
    },
    "CAT": {
        "REVENUE": ("us-gaap:Revenues",),
        "NET_INCOME": ("us-gaap:NetIncomeLossAvailableToCommonStockholdersBasic",),
        "DILUTED_EPS": ("us-gaap:EarningsPerShareDiluted",),
        "CASH": ("us-gaap:CashAndCashEquivalentsAtCarryingValue",),
        "EQUITY": (
            "us-gaap:StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
        ),
        "DIVIDEND_PER_SHARE": ("us-gaap:CommonStockDividendsPerShareDeclared",),
    },
    "JNJ": {
        "REVENUE": ("us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax",),
        "NET_INCOME": ("us-gaap:NetIncomeLoss",),
        "DILUTED_EPS": ("us-gaap:EarningsPerShareDiluted",),
        "CASH": ("us-gaap:CashAndCashEquivalentsAtCarryingValue",),
        "EQUITY": (
            "us-gaap:StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
        ),
        "DIVIDEND_PER_SHARE": ("us-gaap:CommonStockDividendsPerShareCashPaid",),
        "FINANCIAL_DEBT": (
            "us-gaap:DebtCurrent",
            "us-gaap:LongTermDebtNoncurrent",
        ),
    },
    "XOM": {
        "REVENUE": ("us-gaap:Revenues",),
        "NET_INCOME": ("us-gaap:NetIncomeLoss",),
        "DILUTED_EPS": ("us-gaap:EarningsPerShareDiluted",),
        "CASH": ("us-gaap:CashAndCashEquivalentsAtCarryingValue",),
        "EQUITY": ("us-gaap:StockholdersEquity",),
        "DIVIDEND_PER_SHARE": ("us-gaap:CommonStockDividendsPerShareCashPaid",),
        "FINANCIAL_DEBT": (
            "us-gaap:DebtCurrent",
            "us-gaap:LongTermDebtAndCapitalLeaseObligations",
        ),
    },
    "ASML": {
        "REVENUE": ("us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax",),
        "NET_INCOME": ("us-gaap:NetIncomeLoss",),
        "DILUTED_EPS": ("us-gaap:EarningsPerShareDiluted",),
        "CASH": ("us-gaap:CashAndCashEquivalentsAtCarryingValue",),
        "EQUITY": ("us-gaap:StockholdersEquity",),
        "DIVIDEND_PER_SHARE": ("us-gaap:CommonStockDividendsPerShareDeclared",),
        "FINANCIAL_DEBT": (
            "us-gaap:LongTermDebtCurrent",
            "us-gaap:LongTermDebtNoncurrent",
        ),
    },
    "SAP": {
        "NET_INCOME": ("ifrs-full:ProfitLossAttributableToOwnersOfParent",),
        "DILUTED_EPS": ("ifrs-full:DilutedEarningsLossPerShare",),
        "CASH": ("ifrs-full:CashAndCashEquivalents",),
        "EQUITY": ("ifrs-full:EquityAttributableToOwnersOfParent",),
        "REVENUE": ("ifrs-full:Revenue",),
        "DIVIDEND_PER_SHARE": (IFRS_PROPOSED_DIVIDEND,),
        "FINANCIAL_DEBT": (
            "ifrs-full:LongtermBorrowings",
            "ifrs-full:CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings",
        ),
    },
    "9988": {
        "REVENUE": ("us-gaap:Revenues",),
        "NET_INCOME": ("us-gaap:NetIncomeLoss",),
        "DILUTED_EPS": ("us-gaap:EarningsPerShareDiluted",),
        "CASH": ("us-gaap:CashAndCashEquivalentsAtCarryingValue",),
        "EQUITY": ("us-gaap:StockholdersEquity",),
    },
    "INFY": {
        "NET_INCOME": ("ifrs-full:ProfitLossAttributableToOwnersOfParent",),
        "DILUTED_EPS": ("ifrs-full:DilutedEarningsLossPerShare",),
        "CASH": ("ifrs-full:CashAndCashEquivalents",),
        "EQUITY": ("ifrs-full:EquityAttributableToOwnersOfParent",),
        "REVENUE": ("ifrs-full:RevenueFromContractsWithCustomers",),
    },
    "7203": {
        "NET_INCOME": ("ifrs-full:ProfitLossAttributableToOwnersOfParent",),
        "DILUTED_EPS": ("ifrs-full:DilutedEarningsLossPerShare",),
        "CASH": ("ifrs-full:CashAndCashEquivalents",),
        "EQUITY": ("ifrs-full:EquityAttributableToOwnersOfParent",),
        "REVENUE": ("ifrs-full:Revenue",),
        "FINANCIAL_DEBT": (
            "ifrs-full:LongtermBorrowings",
            "ifrs-full:CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings",
        ),
    },
    "6758": {
        "NET_INCOME": ("ifrs-full:ProfitLossAttributableToOwnersOfParent",),
        "DILUTED_EPS": ("ifrs-full:DilutedEarningsLossPerShare",),
        "CASH": ("ifrs-full:CashAndCashEquivalents",),
        "EQUITY": ("ifrs-full:EquityAttributableToOwnersOfParent",),
        "REVENUE": ("ifrs-full:Revenue",),
        "FINANCIAL_DEBT": (
            "ifrs-full:ShorttermBorrowings",
            "ifrs-full:CurrentPortionOfLongtermBorrowings",
            "ifrs-full:LongtermBorrowings",
        ),
    },
    "2330": {
        "NET_INCOME": ("ifrs-full:ProfitLossAttributableToOwnersOfParent",),
        "DILUTED_EPS": ("ifrs-full:DilutedEarningsLossPerShare",),
        "CASH": ("ifrs-full:CashAndCashEquivalents",),
        "EQUITY": ("ifrs-full:EquityAttributableToOwnersOfParent",),
        "REVENUE": ("ifrs-full:Revenue",),
        "FINANCIAL_DEBT": (
            "ifrs-full:NoncurrentPortionOfNoncurrentBondsIssued",
            "ifrs-full:LongtermBorrowings",
            "ifrs-full:CurrentPortionOfLongtermBorrowings",
        ),
    },
    "PETR4": {
        "NET_INCOME": ("ifrs-full:ProfitLossAttributableToOwnersOfParent",),
        "DILUTED_EPS": ("ifrs-full:DilutedEarningsLossPerShare",),
        "CASH": ("ifrs-full:CashAndCashEquivalents",),
        "EQUITY": ("ifrs-full:EquityAttributableToOwnersOfParent",),
        "REVENUE": ("ifrs-full:Revenue",),
        "FINANCIAL_DEBT": (
            "ifrs-full:LongtermBorrowings",
            "ifrs-full:CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings",
        ),
    },
    "VALE3": {
        "REVENUE": ("ifrs-full:Revenue",),
        "NET_INCOME": ("ifrs-full:ProfitLossAttributableToOwnersOfParent",),
        "CASH": ("ifrs-full:CashAndCashEquivalents",),
        "EQUITY": ("ifrs-full:EquityAttributableToOwnersOfParent",),
    },
    "MC": {
        "NET_INCOME": ("ifrs-full:ProfitLossAttributableToOwnersOfParent",),
        "DILUTED_EPS": ("ifrs-full:DilutedEarningsLossPerShare",),
        "CASH": ("ifrs-full:CashAndCashEquivalents",),
        "EQUITY": ("ifrs-full:EquityAttributableToOwnersOfParent",),
        "REVENUE": ("ifrs-full:Revenue",),
        "DIVIDEND_PER_SHARE": (IFRS_PROPOSED_DIVIDEND,),
        "FINANCIAL_DEBT": (
            "ifrs-full:LongtermBorrowings",
            "ifrs-full:CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings",
        ),
    },
}
# (société, indicateur, exercice, fin d'exercice, montant, devise, dépôt SEC d'origine)
SNAPSHOT = [
    ("AAPL", "REVENUE", 2025, "2025-09-27", "416161000000", "USD", "000032019325000079"),
    ("AAPL", "REVENUE", 2024, "2024-09-28", "391035000000", "USD", "000032019325000079"),
    ("AAPL", "NET_INCOME", 2025, "2025-09-27", "112010000000", "USD", "000032019325000079"),
    ("AAPL", "NET_INCOME", 2024, "2024-09-28", "93736000000", "USD", "000032019325000079"),
    ("AAPL", "DILUTED_EPS", 2025, "2025-09-27", "7.46", "USD", "000032019325000079"),
    ("AAPL", "DILUTED_EPS", 2024, "2024-09-28", "6.08", "USD", "000032019325000079"),
    ("AAPL", "CASH", 2025, "2025-09-27", "35934000000", "USD", "000032019325000079"),
    ("AAPL", "CASH", 2024, "2024-09-28", "29943000000", "USD", "000032019325000079"),
    ("AAPL", "EQUITY", 2025, "2025-09-27", "73733000000", "USD", "000032019325000079"),
    ("AAPL", "EQUITY", 2024, "2024-09-28", "56950000000", "USD", "000032019325000079"),
    ("AAPL", "DIVIDEND_PER_SHARE", 2025, "2025-09-27", "1.02", "USD", "000032019325000079"),
    ("AAPL", "DIVIDEND_PER_SHARE", 2024, "2024-09-28", "0.98", "USD", "000032019325000079"),
    ("AAPL", "FINANCIAL_DEBT", 2025, "2025-09-27", "98657000000", "USD", "000032019325000079"),
    ("AAPL", "FINANCIAL_DEBT", 2024, "2024-09-28", "106629000000", "USD", "000032019325000079"),
    ("AMZN", "REVENUE", 2025, "2025-12-31", "716924000000", "USD", "000101872426000004"),
    ("AMZN", "REVENUE", 2024, "2024-12-31", "637959000000", "USD", "000101872426000004"),
    ("AMZN", "NET_INCOME", 2025, "2025-12-31", "77670000000", "USD", "000101872426000004"),
    ("AMZN", "NET_INCOME", 2024, "2024-12-31", "59248000000", "USD", "000101872426000004"),
    ("AMZN", "DILUTED_EPS", 2025, "2025-12-31", "7.17", "USD", "000101872426000004"),
    ("AMZN", "DILUTED_EPS", 2024, "2024-12-31", "5.53", "USD", "000101872426000004"),
    ("AMZN", "CASH", 2025, "2025-12-31", "86810000000", "USD", "000101872426000004"),
    ("AMZN", "CASH", 2024, "2024-12-31", "78779000000", "USD", "000101872426000004"),
    ("AMZN", "EQUITY", 2025, "2025-12-31", "411065000000", "USD", "000101872426000004"),
    ("AMZN", "EQUITY", 2024, "2024-12-31", "285970000000", "USD", "000101872426000004"),
    ("AMZN", "FINANCIAL_DEBT", 2025, "2025-12-31", "68851000000", "USD", "000101872426000004"),
    ("AMZN", "FINANCIAL_DEBT", 2024, "2024-12-31", "57791000000", "USD", "000101872426000004"),
    ("MSFT", "REVENUE", 2026, "2026-06-30", "331839000000", "USD", "000119312526323660"),
    ("MSFT", "REVENUE", 2025, "2025-06-30", "281724000000", "USD", "000119312526323660"),
    ("MSFT", "NET_INCOME", 2026, "2026-06-30", "133749000000", "USD", "000119312526323660"),
    ("MSFT", "NET_INCOME", 2025, "2025-06-30", "101832000000", "USD", "000119312526323660"),
    ("MSFT", "DILUTED_EPS", 2026, "2026-06-30", "17.95", "USD", "000119312526323660"),
    ("MSFT", "DILUTED_EPS", 2025, "2025-06-30", "13.64", "USD", "000119312526323660"),
    ("MSFT", "CASH", 2026, "2026-06-30", "20935000000", "USD", "000119312526323660"),
    ("MSFT", "CASH", 2025, "2025-06-30", "30242000000", "USD", "000119312526323660"),
    ("MSFT", "EQUITY", 2026, "2026-06-30", "442387000000", "USD", "000119312526323660"),
    ("MSFT", "EQUITY", 2025, "2025-06-30", "343479000000", "USD", "000119312526323660"),
    ("MSFT", "DIVIDEND_PER_SHARE", 2026, "2026-06-30", "3.64", "USD", "000119312526323660"),
    ("MSFT", "DIVIDEND_PER_SHARE", 2025, "2025-06-30", "3.32", "USD", "000119312526323660"),
    ("MSFT", "FINANCIAL_DEBT", 2026, "2026-06-30", "40294000000", "USD", "000119312526323660"),
    ("MSFT", "FINANCIAL_DEBT", 2025, "2025-06-30", "43151000000", "USD", "000119312526323660"),
    ("CAT", "REVENUE", 2025, "2025-12-31", "67589000000", "USD", "000001823026000008"),
    ("CAT", "REVENUE", 2024, "2024-12-31", "64809000000", "USD", "000001823026000008"),
    ("CAT", "NET_INCOME", 2025, "2025-12-31", "8884000000", "USD", "000001823026000008"),
    ("CAT", "NET_INCOME", 2024, "2024-12-31", "10792000000", "USD", "000001823026000008"),
    ("CAT", "DILUTED_EPS", 2025, "2025-12-31", "18.81", "USD", "000001823026000008"),
    ("CAT", "DILUTED_EPS", 2024, "2024-12-31", "22.05", "USD", "000001823026000008"),
    ("CAT", "CASH", 2025, "2025-12-31", "9980000000", "USD", "000001823026000008"),
    ("CAT", "CASH", 2024, "2024-12-31", "6889000000", "USD", "000001823026000008"),
    ("CAT", "EQUITY", 2025, "2025-12-31", "21318000000", "USD", "000001823026000008"),
    ("CAT", "EQUITY", 2024, "2024-12-31", "19494000000", "USD", "000001823026000008"),
    ("CAT", "DIVIDEND_PER_SHARE", 2025, "2025-12-31", "5.94", "USD", "000001823026000008"),
    ("CAT", "DIVIDEND_PER_SHARE", 2024, "2024-12-31", "5.53", "USD", "000001823026000008"),
    ("JNJ", "REVENUE", 2025, "2025-12-28", "94193000000", "USD", "000020040626000016"),
    ("JNJ", "REVENUE", 2024, "2024-12-29", "88821000000", "USD", "000020040626000016"),
    ("JNJ", "NET_INCOME", 2025, "2025-12-28", "26804000000", "USD", "000020040626000016"),
    ("JNJ", "NET_INCOME", 2024, "2024-12-29", "14066000000", "USD", "000020040626000016"),
    ("JNJ", "DILUTED_EPS", 2025, "2025-12-28", "11.03", "USD", "000020040626000016"),
    ("JNJ", "DILUTED_EPS", 2024, "2024-12-29", "5.79", "USD", "000020040626000016"),
    ("JNJ", "CASH", 2025, "2025-12-28", "19709000000", "USD", "000020040626000016"),
    ("JNJ", "CASH", 2024, "2024-12-29", "24105000000", "USD", "000020040626000016"),
    ("JNJ", "EQUITY", 2025, "2025-12-28", "81544000000", "USD", "000020040626000016"),
    ("JNJ", "EQUITY", 2024, "2024-12-29", "71490000000", "USD", "000020040626000016"),
    ("JNJ", "DIVIDEND_PER_SHARE", 2025, "2025-12-28", "5.14", "USD", "000020040626000016"),
    ("JNJ", "DIVIDEND_PER_SHARE", 2024, "2024-12-29", "4.91", "USD", "000020040626000016"),
    ("JNJ", "FINANCIAL_DEBT", 2025, "2025-12-28", "47938000000", "USD", "000020040626000016"),
    ("JNJ", "FINANCIAL_DEBT", 2024, "2024-12-29", "36651000000", "USD", "000020040626000016"),
    ("XOM", "REVENUE", 2025, "2025-12-31", "332238000000", "USD", "000003408826000045"),
    ("XOM", "REVENUE", 2024, "2024-12-31", "349585000000", "USD", "000003408826000045"),
    ("XOM", "NET_INCOME", 2025, "2025-12-31", "28844000000", "USD", "000003408826000045"),
    ("XOM", "NET_INCOME", 2024, "2024-12-31", "33680000000", "USD", "000003408826000045"),
    ("XOM", "DILUTED_EPS", 2025, "2025-12-31", "6.7", "USD", "000003408826000045"),
    ("XOM", "DILUTED_EPS", 2024, "2024-12-31", "7.84", "USD", "000003408826000045"),
    ("XOM", "CASH", 2025, "2025-12-31", "10681000000", "USD", "000003408826000045"),
    ("XOM", "CASH", 2024, "2024-12-31", "23029000000", "USD", "000003408826000045"),
    ("XOM", "EQUITY", 2025, "2025-12-31", "259386000000", "USD", "000003408826000045"),
    ("XOM", "EQUITY", 2024, "2024-12-31", "263705000000", "USD", "000003408826000045"),
    ("XOM", "DIVIDEND_PER_SHARE", 2025, "2025-12-31", "4", "USD", "000003408826000045"),
    ("XOM", "DIVIDEND_PER_SHARE", 2024, "2024-12-31", "3.84", "USD", "000003408826000045"),
    ("XOM", "FINANCIAL_DEBT", 2025, "2025-12-31", "43537000000", "USD", "000003408826000045"),
    ("XOM", "FINANCIAL_DEBT", 2024, "2024-12-31", "41710000000", "USD", "000003408826000045"),
    ("ASML", "REVENUE", 2025, "2025-12-31", "32667300000", "EUR", "000162828026011378"),
    ("ASML", "REVENUE", 2024, "2024-12-31", "28262900000", "EUR", "000162828026011378"),
    ("ASML", "NET_INCOME", 2025, "2025-12-31", "9609400000", "EUR", "000162828026011378"),
    ("ASML", "NET_INCOME", 2024, "2024-12-31", "7571600000", "EUR", "000162828026011378"),
    ("ASML", "DILUTED_EPS", 2025, "2025-12-31", "24.71", "EUR", "000162828026011378"),
    ("ASML", "DILUTED_EPS", 2024, "2024-12-31", "19.24", "EUR", "000162828026011378"),
    ("ASML", "CASH", 2025, "2025-12-31", "12916000000", "EUR", "000162828026011378"),
    ("ASML", "CASH", 2024, "2024-12-31", "12735900000", "EUR", "000162828026011378"),
    ("ASML", "EQUITY", 2025, "2025-12-31", "19612200000", "EUR", "000162828026011378"),
    ("ASML", "EQUITY", 2024, "2024-12-31", "18476800000", "EUR", "000162828026011378"),
    ("ASML", "DIVIDEND_PER_SHARE", 2024, "2024-12-31", "6.4", "EUR", "000162828026011378"),
    ("ASML", "DIVIDEND_PER_SHARE", 2023, "2023-12-31", "6.1", "EUR", "000093796625000009"),
    ("ASML", "FINANCIAL_DEBT", 2025, "2025-12-31", "4390900000", "EUR", "000162828026011378"),
    ("ASML", "FINANCIAL_DEBT", 2024, "2024-12-31", "4687600000", "EUR", "000162828026011378"),
    ("SAP", "NET_INCOME", 2025, "2025-12-31", "7161000000", "EUR", "000110465926020058"),
    ("SAP", "NET_INCOME", 2024, "2024-12-31", "3124000000", "EUR", "000110465926020058"),
    ("SAP", "DILUTED_EPS", 2025, "2025-12-31", "6.1", "EUR", "000110465926020058"),
    ("SAP", "DILUTED_EPS", 2024, "2024-12-31", "2.65", "EUR", "000110465926020058"),
    ("SAP", "CASH", 2025, "2025-12-31", "8220000000", "EUR", "000110465926020058"),
    ("SAP", "CASH", 2024, "2024-12-31", "9609000000", "EUR", "000110465926020058"),
    ("SAP", "EQUITY", 2025, "2025-12-31", "44586000000", "EUR", "000110465926020058"),
    ("SAP", "EQUITY", 2024, "2024-12-31", "45438000000", "EUR", "000110465926020058"),
    ("SAP", "REVENUE", 2025, "2025-12-31", "36800000000", "EUR", "000110465926020058"),
    ("SAP", "REVENUE", 2024, "2024-12-31", "34176000000", "EUR", "000110465926020058"),
    ("SAP", "DIVIDEND_PER_SHARE", 2025, "2025-12-31", "2.5", "EUR", "000110465926020058"),
    ("SAP", "DIVIDEND_PER_SHARE", 2024, "2024-12-31", "2.35", "EUR", "000110465925017815"),
    ("SAP", "FINANCIAL_DEBT", 2025, "2025-12-31", "6150000000", "EUR", "000110465926020058"),
    ("SAP", "FINANCIAL_DEBT", 2024, "2024-12-31", "9385000000", "EUR", "000110465926020058"),
    ("9988", "REVENUE", 2026, "2026-03-31", "1023670000000", "CNY", "000119312526231755"),
    ("9988", "REVENUE", 2025, "2025-03-31", "996347000000", "CNY", "000119312526231755"),
    ("9988", "NET_INCOME", 2026, "2026-03-31", "103592000000", "CNY", "000119312526231755"),
    ("9988", "NET_INCOME", 2025, "2025-03-31", "130109000000", "CNY", "000119312526231755"),
    ("9988", "DILUTED_EPS", 2026, "2026-03-31", "5.5", "CNY", "000119312526231755"),
    ("9988", "DILUTED_EPS", 2025, "2025-03-31", "6.7", "CNY", "000119312526231755"),
    ("9988", "CASH", 2026, "2026-03-31", "131530000000", "CNY", "000119312526231755"),
    ("9988", "CASH", 2025, "2025-03-31", "145487000000", "CNY", "000119312526231755"),
    ("9988", "EQUITY", 2026, "2026-03-31", "1060886000000", "CNY", "000119312526231755"),
    ("9988", "EQUITY", 2025, "2025-03-31", "1009858000000", "CNY", "000119312526231755"),
    ("INFY", "NET_INCOME", 2025, "2025-03-31", "3158000000", "USD", "000095017025091925"),
    ("INFY", "NET_INCOME", 2024, "2024-03-31", "3167000000", "USD", "000095017025091925"),
    ("INFY", "DILUTED_EPS", 2025, "2025-03-31", "0.76", "USD", "000095017025091925"),
    ("INFY", "DILUTED_EPS", 2024, "2024-03-31", "0.76", "USD", "000095017025091925"),
    ("INFY", "CASH", 2025, "2025-03-31", "2861000000", "USD", "000095017025091925"),
    ("INFY", "CASH", 2024, "2024-03-31", "1773000000", "USD", "000095017025091925"),
    ("INFY", "EQUITY", 2025, "2025-03-31", "11205000000", "USD", "000095017025091925"),
    ("INFY", "EQUITY", 2024, "2024-03-31", "10559000000", "USD", "000095017025091925"),
    ("INFY", "REVENUE", 2025, "2025-03-31", "19277000000", "USD", "000095017025091925"),
    ("INFY", "REVENUE", 2024, "2024-03-31", "18562000000", "USD", "000095017025091925"),
    ("7203", "NET_INCOME", 2025, "2025-03-31", "4765086000000", "JPY", "000119312525142326"),
    ("7203", "NET_INCOME", 2024, "2024-03-31", "4944933000000", "JPY", "000119312525142326"),
    ("7203", "DILUTED_EPS", 2025, "2025-03-31", "359.56", "JPY", "000119312525142326"),
    ("7203", "DILUTED_EPS", 2024, "2024-03-31", "365.94", "JPY", "000119312525142326"),
    ("7203", "CASH", 2025, "2025-03-31", "8982404000000", "JPY", "000119312525142326"),
    ("7203", "CASH", 2024, "2024-03-31", "9412060000000", "JPY", "000119312525142326"),
    ("7203", "EQUITY", 2025, "2025-03-31", "35924826000000", "JPY", "000119312525142326"),
    ("7203", "EQUITY", 2024, "2024-03-31", "34220991000000", "JPY", "000119312525142326"),
    ("7203", "REVENUE", 2025, "2025-03-31", "48036704000000", "JPY", "000119312525142326"),
    ("7203", "REVENUE", 2024, "2024-03-31", "45095325000000", "JPY", "000119312525142326"),
    ("7203", "FINANCIAL_DEBT", 2025, "2025-03-31", "38792879000000", "JPY", "000119312525142326"),
    ("7203", "FINANCIAL_DEBT", 2024, "2024-03-31", "36561780000000", "JPY", "000119312525142326"),
    ("6758", "NET_INCOME", 2025, "2025-03-31", "1141600000000", "JPY", "000119312525143137"),
    ("6758", "NET_INCOME", 2024, "2024-03-31", "970573000000", "JPY", "000119312525143137"),
    ("6758", "DILUTED_EPS", 2025, "2025-03-31", "187.92", "JPY", "000119312525143137"),
    ("6758", "DILUTED_EPS", 2024, "2024-03-31", "157.14", "JPY", "000119312525143137"),
    ("6758", "CASH", 2025, "2025-03-31", "2980956000000", "JPY", "000119312525143137"),
    ("6758", "CASH", 2024, "2024-03-31", "1907113000000", "JPY", "000119312525143137"),
    ("6758", "EQUITY", 2025, "2025-03-31", "8179745000000", "JPY", "000119312525143137"),
    ("6758", "EQUITY", 2024, "2024-03-31", "7587177000000", "JPY", "000119312525143137"),
    ("6758", "REVENUE", 2025, "2025-03-31", "12957064000000", "JPY", "000119312525143137"),
    ("6758", "REVENUE", 2024, "2024-03-31", "13020768000000", "JPY", "000119312525143137"),
    ("6758", "FINANCIAL_DEBT", 2025, "2025-03-31", "4198246000000", "JPY", "000119312525143137"),
    ("6758", "FINANCIAL_DEBT", 2024, "2024-03-31", "4088433000000", "JPY", "000119312525143137"),
    ("2330", "NET_INCOME", 2024, "2024-12-31", "1158380200000", "TWD", "000119312525083423"),
    ("2330", "NET_INCOME", 2023, "2023-12-31", "851740000000", "TWD", "000119312525083423"),
    ("2330", "DILUTED_EPS", 2024, "2024-12-31", "44.67", "TWD", "000119312525083423"),
    ("2330", "DILUTED_EPS", 2023, "2023-12-31", "32.85", "TWD", "000119312525083423"),
    ("2330", "CASH", 2024, "2024-12-31", "2127627000000", "TWD", "000119312525083423"),
    ("2330", "CASH", 2023, "2023-12-31", "1465427800000", "TWD", "000119312525083423"),
    ("2330", "EQUITY", 2024, "2024-12-31", "4244266500000", "TWD", "000119312525083423"),
    ("2330", "EQUITY", 2023, "2023-12-31", "3429522400000", "TWD", "000119312525083423"),
    ("2330", "REVENUE", 2024, "2024-12-31", "2894307700000", "TWD", "000119312525083423"),
    ("2330", "REVENUE", 2023, "2023-12-31", "2161735800000", "TWD", "000119312525083423"),
    ("2330", "FINANCIAL_DEBT", 2024, "2024-12-31", "1018286800000", "TWD", "000119312525083423"),
    ("2330", "FINANCIAL_DEBT", 2023, "2023-12-31", "927576100000", "TWD", "000119312525083423"),
    ("PETR4", "NET_INCOME", 2024, "2024-12-31", "7528000000", "USD", "000129281425001352"),
    ("PETR4", "NET_INCOME", 2023, "2023-12-31", "24884000000", "USD", "000129281425001352"),
    ("PETR4", "DILUTED_EPS", 2024, "2024-12-31", "0.58", "USD", "000129281425001352"),
    ("PETR4", "DILUTED_EPS", 2023, "2023-12-31", "1.91", "USD", "000129281425001352"),
    ("PETR4", "CASH", 2024, "2024-12-31", "3271000000", "USD", "000129281425001352"),
    ("PETR4", "CASH", 2023, "2023-12-31", "12727000000", "USD", "000129281425001352"),
    ("PETR4", "EQUITY", 2024, "2024-12-31", "59106000000", "USD", "000129281425001352"),
    ("PETR4", "EQUITY", 2023, "2023-12-31", "78583000000", "USD", "000129281425001352"),
    ("PETR4", "REVENUE", 2024, "2024-12-31", "91416000000", "USD", "000129281425001352"),
    ("PETR4", "REVENUE", 2023, "2023-12-31", "102409000000", "USD", "000129281425001352"),
    ("PETR4", "FINANCIAL_DEBT", 2024, "2024-12-31", "23162000000", "USD", "000129281425001352"),
    ("PETR4", "FINANCIAL_DEBT", 2023, "2023-12-31", "28801000000", "USD", "000129281425001352"),
    ("VALE3", "REVENUE", 2025, "2025-12-31", "38403000000", "USD", "000129281426001844"),
    ("VALE3", "REVENUE", 2024, "2024-12-31", "38056000000", "USD", "000129281426001844"),
    ("VALE3", "NET_INCOME", 2025, "2025-12-31", "2352000000", "USD", "000129281426001844"),
    ("VALE3", "NET_INCOME", 2024, "2024-12-31", "6166000000", "USD", "000129281426001844"),
    ("VALE3", "CASH", 2025, "2025-12-31", "7372000000", "USD", "000129281426001844"),
    ("VALE3", "CASH", 2024, "2024-12-31", "4953000000", "USD", "000129281426001844"),
    ("VALE3", "EQUITY", 2025, "2025-12-31", "33509000000", "USD", "000129281426001844"),
    ("VALE3", "EQUITY", 2024, "2024-12-31", "33406000000", "USD", "000129281426001844"),
    ("MC", "NET_INCOME", 2024, "2024-12-31", "12550000000", "EUR", None),
    ("MC", "NET_INCOME", 2023, "2023-12-31", "15174000000", "EUR", None),
    ("MC", "DILUTED_EPS", 2024, "2024-12-31", "25.12", "EUR", None),
    ("MC", "DILUTED_EPS", 2023, "2023-12-31", "30.33", "EUR", None),
    ("MC", "CASH", 2024, "2024-12-31", "9631000000", "EUR", None),
    ("MC", "CASH", 2023, "2023-12-31", "7774000000", "EUR", None),
    ("MC", "EQUITY", 2024, "2024-12-31", "67517000000", "EUR", None),
    ("MC", "EQUITY", 2023, "2023-12-31", "61017000000", "EUR", None),
    ("MC", "REVENUE", 2024, "2024-12-31", "84683000000", "EUR", None),
    ("MC", "REVENUE", 2023, "2023-12-31", "86153000000", "EUR", None),
    ("MC", "DIVIDEND_PER_SHARE", 2024, "2024-12-31", "13", "EUR", None),
    ("MC", "FINANCIAL_DEBT", 2024, "2024-12-31", "22942000000", "EUR", None),
    ("MC", "FINANCIAL_DEBT", 2023, "2023-12-31", "21907000000", "EUR", None),
]


def upgrade() -> None:
    bind = op.get_bind()
    bind.exec_driver_sql(
        "UPDATE data_sources SET name = %s, retrieved_at = GREATEST(retrieved_at, %s) "
        "WHERE code = 'SEC_EDGAR'",
        (SEC_NAME, SEC_RETRIEVED_AT),
    )
    bind.exec_driver_sql(
        "UPDATE data_sources SET retrieved_at = GREATEST(retrieved_at, %s) "
        "WHERE code = 'ESEF_FILINGS'",
        (ESEF_RETRIEVED_AT,),
    )
    for symbol, metric, fiscal_year, period_end, value, currency, accession in SNAPSHOT:
        source = "ESEF_FILINGS" if accession is None else "SEC_EDGAR"
        filing_url = (
            LVMH_REPORT
            if accession is None
            else SEC_ARCHIVES_URL.format(cik=CIKS[symbol], accession=accession)
        )
        bind.exec_driver_sql(
            "INSERT INTO company_fundamentals (symbol, metric, fiscal_year, period_end, value, "
            "currency, dividend_basis, concepts, source, filing_url) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) "
            "ON CONFLICT (symbol, metric, fiscal_year) DO NOTHING",
            (
                symbol,
                metric,
                fiscal_year,
                period_end,
                value,
                currency,
                DIVIDEND_BASIS[symbol] if metric == "DIVIDEND_PER_SHARE" else None,
                " + ".join(CONCEPTS[symbol][metric]),
                source,
                filing_url,
            ),
        )


def downgrade() -> None:
    bind = op.get_bind()
    bind.exec_driver_sql(
        "DELETE FROM company_fundamentals WHERE symbol = ANY(%s)", (list(CONCEPTS),)
    )
    bind.exec_driver_sql(
        "UPDATE data_sources SET name = %s WHERE code = 'SEC_EDGAR'", (PREVIOUS_SEC_NAME,)
    )
