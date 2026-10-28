"""Fil d'actualités financières (UI-06, OBJ-03, ADR-007 D16).

Révision : 0009
Précédente : 0008
Créée le : 2026-10-28

- `news_feeds` : flux RSS lus par le processus `news-feed` : communiqués des 5 banques
  centrales des devises cotées (étiquetés par zone) et titres Yahoo Finance de chaque instrument
  qui a un symbole Yahoo (étiquetés par instrument). L'administrateur les gérera (ADM-02) ;
- `news_articles` : titre, lien, date, flux et étiquettes ; jamais le texte ni le résumé ;
- une source citée par éditeur (sorte RSS).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0009"
down_revision: str | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

HEADLINES_ONLY = "titres, dates et liens seulement, vers le site de l'éditeur ; aucun texte gardé"

SOURCES = [
    (
        "YAHOO_FINANCE_RSS",
        "Yahoo Finance, titres par instrument (flux RSS)",
        "https://finance.yahoo.com",
        "Flux RSS de Yahoo : usage non commercial, avec attribution ; " + HEADLINES_ONLY,
    ),
    (
        "ECB_RSS",
        "Banque centrale européenne, communiqués de presse (flux RSS)",
        "https://www.ecb.europa.eu/press/pr/html/index.en.html",
        "Réutilisation libre avec mention de la source (politique de la BCE) ; " + HEADLINES_ONLY,
    ),
    (
        "FED_RSS",
        "Federal Reserve Board, communiqués de presse (flux RSS)",
        "https://www.federalreserve.gov/newsevents/pressreleases.htm",
        "Information publique du gouvernement fédéral des États-Unis ; " + HEADLINES_ONLY,
    ),
    (
        "BOE_RSS",
        "Banque d'Angleterre, actualités (flux RSS)",
        "https://www.bankofengland.co.uk/news",
        "Conditions du site de la Banque d'Angleterre ; " + HEADLINES_ONLY,
    ),
    (
        "BOJ_RSS",
        "Banque du Japon, nouveautés (flux RSS)",
        "https://www.boj.or.jp/en/",
        "Conditions du site de la Banque du Japon ; " + HEADLINES_ONLY,
    ),
    (
        "SNB_RSS",
        "Banque nationale suisse, actualités (flux RSS)",
        "https://www.snb.ch/en/",
        "Conditions du site de la Banque nationale suisse ; " + HEADLINES_ONLY,
    ),
]

# Flux des banques centrales : code, source citée, éditeur, adresse et zone monétaire
CENTRAL_BANK_FEEDS = [
    (
        "ECB_PRESS",
        "ECB_RSS",
        "Banque centrale européenne",
        "https://www.ecb.europa.eu/rss/press.html",
        "EA",
    ),
    (
        "FED_PRESS",
        "FED_RSS",
        "Réserve fédérale",
        "https://www.federalreserve.gov/feeds/press_all.xml",
        "US",
    ),
    (
        "BOE_NEWS",
        "BOE_RSS",
        "Banque d'Angleterre",
        "https://www.bankofengland.co.uk/rss/news",
        "GB",
    ),
    ("BOJ_NEWS", "BOJ_RSS", "Banque du Japon", "https://www.boj.or.jp/en/rss/whatsnew.xml", "JP"),
    (
        "SNB_NEWS",
        "SNB_RSS",
        "Banque nationale suisse",
        "https://www.snb.ch/public/en/rss/news",
        "CH",
    ),
]
YAHOO_HEADLINES_URL = (
    "https://feeds.finance.yahoo.com/rss/2.0/headline?s={ticker}&region=US&lang=en-US"
)


def upgrade() -> None:
    for code, name, url, licence in SOURCES:
        op.get_bind().exec_driver_sql(
            "INSERT INTO data_sources (code, name, kind, url, licence) "
            "VALUES (%s, %s, 'RSS', %s, %s)",
            (code, name, url, licence),
        )
    op.execute(
        """
        CREATE TABLE news_feeds (
            code            text PRIMARY KEY CHECK (code ~ '^[A-Z][A-Z0-9_]{1,39}$'),
            source          text NOT NULL REFERENCES data_sources (code),
            publisher       text NOT NULL,
            url             text NOT NULL UNIQUE CHECK (url ~ '^https://'),
            language        text NOT NULL CHECK (language IN ('en', 'fr', 'de')),
            symbols         text[] NOT NULL DEFAULT '{}',
            zones           text[] NOT NULL DEFAULT '{}',
            is_active       boolean NOT NULL DEFAULT true,
            last_fetched_at timestamptz,
            last_error      text
        )
        """
    )
    op.execute(
        """
        CREATE TABLE news_articles (
            id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            link         text NOT NULL UNIQUE CHECK (link ~ '^https?://'),
            title        text NOT NULL CHECK (length(title) BETWEEN 1 AND 300),
            published_at timestamptz NOT NULL,
            feed_code    text NOT NULL REFERENCES news_feeds (code) ON DELETE CASCADE,
            symbols      text[] NOT NULL DEFAULT '{}',
            zones        text[] NOT NULL DEFAULT '{}',
            fetched_at   timestamptz NOT NULL
        )
        """
    )
    op.execute("CREATE INDEX news_articles_published_at ON news_articles (published_at DESC)")
    op.execute("CREATE INDEX news_articles_symbols ON news_articles USING gin (symbols)")
    op.execute("CREATE INDEX news_articles_zones ON news_articles USING gin (zones)")
    for code, source, publisher, url, zone in CENTRAL_BANK_FEEDS:
        op.get_bind().exec_driver_sql(
            "INSERT INTO news_feeds (code, source, publisher, url, language, zones) "
            "VALUES (%s, %s, %s, %s, 'en', ARRAY[%s])",
            (code, source, publisher, url, zone),
        )
    # Un flux Yahoo Finance par instrument qui a un symbole Yahoo (actions, matières premières,
    # devises) ; les obligations n'en ont pas : leurs actualités sont celles de la banque centrale.
    op.get_bind().exec_driver_sql(
        "INSERT INTO news_feeds (code, source, publisher, url, language, symbols) "
        "SELECT 'YAHOO_' || regexp_replace(symbol, '[^A-Z0-9]', '_', 'g'), 'YAHOO_FINANCE_RSS', "
        "'Yahoo Finance', replace(%s, '{ticker}', history_symbol), 'en', ARRAY[symbol] "
        "FROM instruments WHERE history_symbol IS NOT NULL ORDER BY symbol",
        (YAHOO_HEADLINES_URL,),
    )


def downgrade() -> None:
    op.execute("DROP TABLE news_articles")
    op.execute("DROP TABLE news_feeds")
    op.execute(
        "DELETE FROM data_sources WHERE code IN "
        "('YAHOO_FINANCE_RSS', 'ECB_RSS', 'FED_RSS', 'BOE_RSS', 'BOJ_RSS', 'SNB_RSS')"
    )
