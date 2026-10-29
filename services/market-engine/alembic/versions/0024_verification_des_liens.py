"""Vérification des liens officiels des instruments (étape 3e, ADR-014 D7).

Révision : 0024
Précédente : 0023
Créée le : 2026-10-29

- `link_checks` : le dernier relevé de chaque lien officiel (`official_links.py`) : atteint, site
  qui refuse les robots, page disparue ou injoignable, avec le code HTTP et l'heure.
- Un instantané : la vérification du 29/10/2026 à 19:11 UTC (73 liens : 55 atteints, 18 sites qui
  refusent les robots). Le lien de JPMorgan Chase, injoignable une fois par une panne passagère du
  nom, a répondu à trois nouvelles demandes : il est compté comme atteint. Le processus
  `official-data` refait la vérification chaque semaine.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0024"
down_revision: str | None = "0023"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

CHECKED_AT = "2026-10-29T19:11:40Z"
# (adresse, résultat, code HTTP, détail)
SNAPSHOT = [
    ("https://investor.apple.com/", "REACHABLE", 200, "HTTP 200"),
    ("https://ir.aboutamazon.com/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.microsoft.com/en-us/investor", "REACHABLE", 200, "HTTP 200"),
    ("https://investors.caterpillar.com/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.ibm.com/investor", "REACHABLE", 200, "HTTP 200"),
    ("https://www.investor.jnj.com/", "REACHABLE", 200, "HTTP 200"),
    (
        "https://www.jpmorganchase.com/ir",
        "REACHABLE",
        200,
        "HTTP 200 (seconde vérification, après une panne passagère du nom)",
    ),
    ("https://investors.coca-colacompany.com/", "REACHABLE", 200, "HTTP 200"),
    ("https://investor.exxonmobil.com/", "REACHABLE", 200, "HTTP 200"),
    (
        "https://www.asml.com/en/investors",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    ("https://www.airbus.com/en/investors", "REACHABLE", 200, "HTTP 200"),
    ("https://www.lvmh.com/en/investors", "REACHABLE", 200, "HTTP 200"),
    ("https://www.sanofi.com/en/investors", "REACHABLE", 200, "HTTP 200"),
    ("https://totalenergies.com/investors", "REACHABLE", 200, "HTTP 200"),
    (
        "https://www.sap.com/investors/en.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    (
        "https://www.siemens.com/global/en/company/investor-relations.html",
        "REACHABLE",
        200,
        "HTTP 200",
    ),
    (
        "https://www.nestle.com/investors",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    (
        "https://www.sony.com/en/SonyInfo/IR/",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    ("https://global.toyota/en/ir/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.tencent.com/en-us/investors.html", "REACHABLE", 200, "HTTP 200"),
    ("https://www.alibabagroup.com/en-US/investor-relations", "REACHABLE", 200, "HTTP 200"),
    ("https://investor.tsmc.com/english", "REACHABLE", 200, "HTTP 200"),
    ("https://www.samsung.com/global/ir/", "REACHABLE", 200, "HTTP 200"),
    (
        "https://www.infosys.com/investors.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    ("https://www.ril.com/investors/investor-relations", "REACHABLE", 200, "HTTP 200"),
    ("https://www.investidorpetrobras.com.br/en/", "REACHABLE", 200, "HTTP 200"),
    ("https://vale.com/investors", "REACHABLE", 200, "HTTP 200"),
    (
        "https://www.treasurydirect.gov/marketable-securities/treasury-notes/",
        "REACHABLE",
        200,
        "HTTP 200",
    ),
    (
        "https://www.treasurydirect.gov/marketable-securities/treasury-bonds/",
        "REACHABLE",
        200,
        "HTTP 200",
    ),
    ("https://www.deutsche-finanzagentur.de/en/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.aft.gouv.fr/", "BOT_PROTECTED", 403, "HTTP 403, protection contre les robots"),
    (
        "https://www.dt.mef.gov.it/en/debito_pubblico/titoli_di_stato/quali_sono_titoli/btp/",
        "REACHABLE",
        200,
        "HTTP 200",
    ),
    (
        "https://www.cmegroup.com/markets/energy/crude-oil/light-sweet-crude.contractSpecs.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    (
        "https://www.cmegroup.com/markets/energy/crude-oil/brent-crude-oil.contractSpecs.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    (
        "https://www.cmegroup.com/markets/energy/natural-gas/natural-gas.contractSpecs.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    (
        "https://www.cmegroup.com/markets/metals/precious/gold.contractSpecs.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    (
        "https://www.cmegroup.com/markets/metals/precious/silver.contractSpecs.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    (
        "https://www.cmegroup.com/markets/metals/base/copper.contractSpecs.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    (
        "https://www.cmegroup.com/markets/agriculture/grains/corn.contractSpecs.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    (
        "https://www.cmegroup.com/markets/agriculture/grains/wheat.contractSpecs.html",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    ("https://www.ice.com/products/15/Coffee-C-Futures", "REACHABLE", 200, "HTTP 200"),
    ("https://www.ice.com/products/23/Sugar-No-11-Futures", "REACHABLE", 200, "HTTP 200"),
    (
        "https://www.spglobal.com/spdji/en/indices/equity/sp-500/",
        "BOT_PROTECTED",
        403,
        "HTTP 403, protection contre les robots",
    ),
    ("https://stoxx.com/index/sx5e/", "REACHABLE", 200, "HTTP 200"),
    ("https://tunis-stockexchange.com/guide-indices", "REACHABLE", 200, "HTTP 200"),
    ("https://www.federalreserve.gov/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.ecb.europa.eu/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.bankofengland.co.uk/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.boj.or.jp/en/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.snb.ch/en/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.rba.gov.au/", "BOT_PROTECTED", 403, "HTTP 403, protection contre les robots"),
    ("https://www.bankofcanada.ca/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.hkma.gov.hk/eng/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.cbc.gov.tw/en/mp-2.html", "REACHABLE", 200, "HTTP 200"),
    ("https://www.bok.or.kr/eng/main/main.do", "REACHABLE", 200, "HTTP 200"),
    ("https://www.rbi.org.in/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.bcb.gov.br/en", "REACHABLE", 200, "HTTP 200"),
    ("https://www.bct.gov.tn/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.nyse.com/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.nasdaq.com/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.euronext.com/en/markets/paris", "REACHABLE", 200, "HTTP 200"),
    ("https://www.euronext.com/en/markets/amsterdam", "REACHABLE", 200, "HTTP 200"),
    ("https://www.xetra.com/", "REACHABLE", 200, "HTTP 200"),
    (
        "https://www.six-group.com/en/products-services/the-swiss-stock-exchange.html",
        "REACHABLE",
        200,
        "HTTP 200",
    ),
    ("https://www.jpx.co.jp/english/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.hkex.com.hk/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.twse.com.tw/en/", "REACHABLE", 200, "HTTP 200"),
    ("https://global.krx.co.kr/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.nseindia.com/", "BOT_PROTECTED", 403, "HTTP 403, protection contre les robots"),
    ("https://www.b3.com.br/en_us/", "REACHABLE", 200, "HTTP 200"),
    ("https://tunis-stockexchange.com/", "REACHABLE", 200, "HTTP 200"),
    ("https://www.cmegroup.com/", "BOT_PROTECTED", 403, "HTTP 403, protection contre les robots"),
    ("https://www.ice.com/futures-us", "REACHABLE", 200, "HTTP 200"),
]


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE link_checks (
            url         text PRIMARY KEY CHECK (url ~ '^https://'),
            outcome     text NOT NULL
                CHECK (outcome IN ('REACHABLE', 'BOT_PROTECTED', 'DEAD', 'UNREACHABLE')),
            status_code integer,
            detail      text NOT NULL,
            checked_at  timestamptz NOT NULL
        )
        """
    )
    op.get_bind().exec_driver_sql(
        "INSERT INTO link_checks (url, outcome, status_code, detail, checked_at) "
        "VALUES (%s, %s, %s, %s, %s)",
        [(*row, CHECKED_AT) for row in SNAPSHOT],
    )


def downgrade() -> None:
    op.execute("DROP TABLE link_checks")
