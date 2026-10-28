"""Actualités de 12 éditeurs, en français et en anglais, avec thèmes et instruments (étape B3).

Révision : 0016
Précédente : 0015
Créée le : 2026-10-28

- 16 flux de plus, de 6 éditeurs dont les conditions autorisent la reprise du titre et du lien
  (vérifiées le 28/10/2026, ADR-011) : BBC News, Financial Times (sous conditions), Banque des
  règlements internationaux, AllAfrica, African Manager, Banque du Canada. Avec les 5 banques
  centrales et Yahoo Finance : 12 éditeurs.
- `news_feeds.theme` : de quoi parlent les titres (marchés, économie, entreprises, matières
  premières, devises, banques centrales, Afrique, Tunisie).
- `data_sources.attribution` : la mention exigée par l'éditeur, affichée avec chaque titre ;
  `is_archiving_allowed` (le FT interdit d'archiver son flux : ses titres sont retirés dès qu'ils
  en sortent) ; `is_ai_use_allowed` (le FT interdit tout usage pour l'IA : pas d'analyse de
  sentiment sur ses titres en Phase 5).
- `news_keywords` : les mots qui relient un titre aux instruments qu'il cite (« Airbus »,
  « Brent », « dinar »…), en anglais et en français.
- Un flux Yahoo Finance par instrument du catalogue élargi qui a un symbole Yahoo.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0016"
down_revision: str | None = "0015"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

HEADLINES_ONLY = "titres, dates et liens seulement, vers le site de l'éditeur ; aucun texte gardé"
THEMES = (
    "MARKETS",
    "ECONOMY",
    "COMPANIES",
    "COMMODITIES",
    "CURRENCIES",
    "CENTRAL_BANKS",
    "AFRICA",
    "TUNISIA",
)

# (code, nom, adresse, conditions, attribution, archivage permis, usage pour l'IA permis)
SOURCES = [
    (
        "BBC_RSS",
        "BBC News (flux RSS)",
        "https://www.bbc.co.uk/news",
        "« We encourage the use of BBC News feeds as part of a website… The attribution text "
        'should read "BBC News" » (bbc.co.uk/news/10628494) ; sans logo de la BBC ; '
        + HEADLINES_ONLY,
        "BBC News",
        True,
        True,
    ),
    (
        "FT_RSS",
        "Financial Times (flux RSS)",
        "https://www.ft.com",
        "Titre d'origine et lien autorisés sur un site non payant, avec la mention « © The "
        "Financial Times Limited » ; « do not archive the feed » : titres retirés dès qu'ils "
        "sortent du flux ; aucun usage pour l'apprentissage automatique ou l'IA (conditions, "
        "art. 3.5) ; " + HEADLINES_ONLY,
        "© The Financial Times Limited 2026",
        False,
        False,
    ),
    (
        "BIS_RSS",
        "Banque des règlements internationaux, communiqués et discours (flux RSS)",
        "https://www.bis.org",
        "« Users may download, display… or redistribute any BIS Material for non-commercial "
        "purposes » (conditions de la BRI) ; " + HEADLINES_ONLY,
        "Banque des règlements internationaux (BRI)",
        True,
        True,
    ),
    (
        "ALLAFRICA_RSS",
        "AllAfrica, titres de l'actualité africaine (flux RSS)",
        "https://allafrica.com",
        "« The headline can be viewed… on a website, as long as… correctly attributed. Any web "
        "site displaying the headlines must include a link to AllAfrica home page » ; "
        + HEADLINES_ONLY,
        "AllAfrica",
        True,
        True,
    ),
    (
        "AFRICAN_MANAGER_RSS",
        "African Manager, actualité économique tunisienne (flux RSS)",
        "https://africanmanager.com",
        "« Il est également possible de partager un titre, un lien et un court extrait, sous "
        "réserve de mentionner clairement African Manager comme source » (conditions) ; "
        + HEADLINES_ONLY,
        "African Manager",
        True,
        True,
    ),
    (
        "BOC_RSS",
        "Banque du Canada, communiqués (flux RSS)",
        "https://www.bankofcanada.ca",
        "Réutilisation libre en citant la Banque du Canada comme source (conditions du site, "
        "§ 1.1) ; " + HEADLINES_ONLY,
        "Banque du Canada",
        True,
        True,
    ),
]
EXISTING_ATTRIBUTIONS = {
    "YAHOO_FINANCE_RSS": "Yahoo Finance",
    "ECB_RSS": "Banque centrale européenne",
    "FED_RSS": "Réserve fédérale",
    "BOE_RSS": "Banque d'Angleterre",
    "BOJ_RSS": "Banque du Japon",
    "SNB_RSS": "Banque nationale suisse",
}

# Chaque flux : code, source citée, éditeur, adresse, langue, thème, zones monétaires
FEEDS = [
    (
        "BBC_BUSINESS",
        "BBC_RSS",
        "BBC News",
        "https://feeds.bbci.co.uk/news/business/rss.xml",
        "en",
        "COMPANIES",
        [],
    ),
    (
        "BBC_ECONOMY",
        "BBC_RSS",
        "BBC News",
        "https://feeds.bbci.co.uk/news/business/economy/rss.xml",
        "en",
        "ECONOMY",
        [],
    ),
    (
        "BBC_AFRIQUE",
        "BBC_RSS",
        "BBC News Afrique",
        "https://feeds.bbci.co.uk/afrique/rss.xml",
        "fr",
        "AFRICA",
        [],
    ),
    (
        "FT_MARKETS",
        "FT_RSS",
        "Financial Times",
        "https://www.ft.com/markets?format=rss",
        "en",
        "MARKETS",
        [],
    ),
    (
        "FT_COMMODITIES",
        "FT_RSS",
        "Financial Times",
        "https://www.ft.com/commodities?format=rss",
        "en",
        "COMMODITIES",
        [],
    ),
    (
        "FT_CURRENCIES",
        "FT_RSS",
        "Financial Times",
        "https://www.ft.com/currencies?format=rss",
        "en",
        "CURRENCIES",
        [],
    ),
    (
        "FT_GLOBAL_ECONOMY",
        "FT_RSS",
        "Financial Times",
        "https://www.ft.com/global-economy?format=rss",
        "en",
        "ECONOMY",
        [],
    ),
    (
        "BIS_PRESS",
        "BIS_RSS",
        "Banque des règlements internationaux",
        "https://www.bis.org/doclist/all_pressrels.rss",
        "en",
        "CENTRAL_BANKS",
        [],
    ),
    (
        "BIS_SPEECHES",
        "BIS_RSS",
        "Banque des règlements internationaux",
        "https://www.bis.org/doclist/cbspeeches.rss",
        "en",
        "CENTRAL_BANKS",
        [],
    ),
    (
        "ALLAFRICA_BUSINESS_EN",
        "ALLAFRICA_RSS",
        "AllAfrica",
        "https://allafrica.com/tools/headlines/rdf/business/headlines.rdf",
        "en",
        "AFRICA",
        [],
    ),
    (
        "ALLAFRICA_ECONOMIE_FR",
        "ALLAFRICA_RSS",
        "AllAfrica",
        "https://fr.allafrica.com/tools/headlines/rdf/business/headlines.rdf",
        "fr",
        "AFRICA",
        [],
    ),
    (
        "ALLAFRICA_TUNISIE_FR",
        "ALLAFRICA_RSS",
        "AllAfrica",
        "https://fr.allafrica.com/tools/headlines/rdf/tunisia/headlines.rdf",
        "fr",
        "TUNISIA",
        ["TN"],
    ),
    (
        "ALLAFRICA_TUNISIA_EN",
        "ALLAFRICA_RSS",
        "AllAfrica",
        "https://allafrica.com/tools/headlines/rdf/tunisia/headlines.rdf",
        "en",
        "TUNISIA",
        ["TN"],
    ),
    (
        "AFRICAN_MANAGER_FR",
        "AFRICAN_MANAGER_RSS",
        "African Manager",
        "https://africanmanager.com/feed/",
        "fr",
        "TUNISIA",
        ["TN"],
    ),
    (
        "AFRICAN_MANAGER_EN",
        "AFRICAN_MANAGER_RSS",
        "African Manager",
        "https://en.africanmanager.com/feed/",
        "en",
        "TUNISIA",
        ["TN"],
    ),
    (
        "BOC_PRESS",
        "BOC_RSS",
        "Banque du Canada",
        "https://www.bankofcanada.ca/content_type/press-releases/feed/",
        "en",
        "CENTRAL_BANKS",
        ["CA"],
    ),
]
# Instruments dont la migration 0009 avait déjà créé le flux Yahoo
PHASE_3_SYMBOLS = (
    *("KO", "JPM", "IBM", "TTE", "SAN", "AIR", "CL", "NG", "GC", "SI", "HG"),
    *("EURUSD", "GBPUSD", "USDJPY", "USDCHF", "EURGBP"),
)
YAHOO_HEADLINES_URL = (
    "https://feeds.finance.yahoo.com/rss/2.0/headline?s={ticker}&region=US&lang=en-US"
)
# Thème des flux Yahoo d'un instrument, selon sa classe d'actifs
YAHOO_THEME_OF_CLASS = {
    "EQUITY": "COMPANIES",
    "COMMODITY": "COMMODITIES",
    "FOREX": "CURRENCIES",
    "INDEX": "MARKETS",
}

# Mots qui relient un titre à un instrument : (instrument, mot, sensible à la casse). Des mots
# sans ambiguïté : « or » et « argent » seuls désignent aussi une conjonction et la monnaie.
KEYWORDS = [
    ("KO", "Coca-Cola", False),
    ("JPM", "JPMorgan", False),
    ("JPM", "JP Morgan", False),
    ("IBM", "IBM", True),
    ("XOM", "ExxonMobil", False),
    ("XOM", "Exxon", False),
    ("JNJ", "Johnson & Johnson", False),
    ("CAT", "Caterpillar", False),
    ("AAPL", "Apple", True),
    ("MSFT", "Microsoft", False),
    ("AMZN", "Amazon", True),
    ("TTE", "TotalEnergies", False),
    ("SAN", "Sanofi", False),
    ("AIR", "Airbus", False),
    ("MC", "LVMH", True),
    ("SAP", "SAP", True),
    ("SIE", "Siemens", False),
    ("ASML", "ASML", True),
    ("NESN", "Nestlé", False),
    ("NESN", "Nestle", False),
    ("7203", "Toyota", False),
    ("6758", "Sony", True),
    ("0700", "Tencent", False),
    ("9988", "Alibaba", False),
    ("2330", "TSMC", True),
    ("005930", "Samsung", False),
    ("RELIANCE", "Reliance Industries", False),
    ("INFY", "Infosys", False),
    ("PETR4", "Petrobras", False),
    ("VALE3", "Vale", True),
    ("CL", "WTI", True),
    ("CL", "crude oil", False),
    ("CL", "pétrole brut", False),
    ("BZ", "Brent", True),
    ("NG", "natural gas", False),
    ("NG", "gaz naturel", False),
    ("GC", "gold", False),
    ("GC", "l'or", False),
    ("GC", "cours de l'or", False),
    ("SI", "silver", False),
    ("HG", "copper", False),
    ("HG", "cuivre", False),
    ("ZW", "wheat", False),
    ("ZW", "blé", False),
    ("ZC", "corn", False),
    ("ZC", "maïs", False),
    ("KC", "coffee", False),
    ("KC", "café", False),
    ("SB", "sugar", False),
    ("SB", "sucre", False),
    ("EURUSD", "euro", False),
    ("EURUSD", "dollar", False),
    ("GBPUSD", "sterling", False),
    ("GBPUSD", "livre sterling", False),
    ("USDJPY", "yen", False),
    ("USDCHF", "Swiss franc", False),
    ("USDCHF", "franc suisse", False),
    ("AUDUSD", "Australian dollar", False),
    ("AUDUSD", "dollar australien", False),
    ("USDCAD", "Canadian dollar", False),
    ("USDCAD", "dollar canadien", False),
    ("USDHKD", "Hong Kong dollar", False),
    ("USDTWD", "Taiwan dollar", False),
    ("USDKRW", "Korean won", False),
    ("USDINR", "rupee", False),
    ("USDINR", "roupie", False),
    ("USDBRL", "Brazilian real", False),
    ("USDBRL", "réal brésilien", False),
    ("USDTND", "dinar", False),
    ("EURTND", "dinar", False),
    ("UST-2028", "Treasury yields", False),
    ("UST-2031", "Treasury yields", False),
    ("UST-2035", "Treasury yields", False),
    ("UST-2055", "Treasury yields", False),
    ("BUND-2035", "Bund", True),
    ("OAT-2036", "OAT", True),
    ("BTP-2036", "BTP", True),
    ("TN-2033", "bons du Trésor tunisiens", False),
    ("SPX", "S&P 500", False),
    ("SPX", "Wall Street", False),
    ("SX5E", "Euro Stoxx", False),
    ("SX5E", "Stoxx 50", False),
    ("TUNINDEX", "Tunindex", False),
    ("TUNINDEX", "Bourse de Tunis", False),
    ("TUNINDEX", "BVMT", True),
]


def upgrade() -> None:
    connection = op.get_bind()
    op.execute(
        """
        ALTER TABLE data_sources
            ADD COLUMN attribution          text,
            ADD COLUMN is_archiving_allowed boolean NOT NULL DEFAULT true,
            ADD COLUMN is_ai_use_allowed    boolean NOT NULL DEFAULT true
        """
    )
    for code, attribution in EXISTING_ATTRIBUTIONS.items():
        connection.exec_driver_sql(
            "UPDATE data_sources SET attribution = %s WHERE code = %s", (attribution, code)
        )
    for code, name, url, licence, attribution, may_archive, may_use_for_ai in SOURCES:
        connection.exec_driver_sql(
            "INSERT INTO data_sources (code, name, kind, url, licence, attribution, "
            "is_archiving_allowed, is_ai_use_allowed) VALUES (%s, %s, 'RSS', %s, %s, %s, %s, %s)",
            (code, name, url, licence, attribution, may_archive, may_use_for_ai),
        )
    themes = ", ".join(f"'{theme}'" for theme in THEMES)
    op.execute(
        f"""
        ALTER TABLE news_feeds
            ADD COLUMN theme text NOT NULL DEFAULT 'MARKETS' CHECK (theme IN ({themes}))
        """
    )
    op.execute("UPDATE news_feeds SET theme = 'CENTRAL_BANKS' WHERE source <> 'YAHOO_FINANCE_RSS'")
    for asset_class, theme in YAHOO_THEME_OF_CLASS.items():
        connection.exec_driver_sql(
            "UPDATE news_feeds f SET theme = %s FROM instruments i "
            "WHERE f.source = 'YAHOO_FINANCE_RSS' AND i.symbol = ANY(f.symbols) "
            "AND i.asset_class = %s",
            (theme, asset_class),
        )
    for code, source, publisher, url, language, theme, zones in FEEDS:
        connection.exec_driver_sql(
            "INSERT INTO news_feeds (code, source, publisher, url, language, theme, zones) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (code, source, publisher, url, language, theme, zones),
        )
    # Un flux Yahoo par instrument du catalogue élargi qui y a un symbole (ceux de la migration
    # 0009 existent déjà)
    for asset_class, theme in YAHOO_THEME_OF_CLASS.items():
        connection.exec_driver_sql(
            "INSERT INTO news_feeds (code, source, publisher, url, language, theme, symbols) "
            "SELECT 'YAHOO_' || regexp_replace(symbol, '[^A-Z0-9]', '_', 'g'), "
            "'YAHOO_FINANCE_RSS', 'Yahoo Finance', replace(%s, '{ticker}', history_symbol), "
            "'en', %s, ARRAY[symbol] FROM instruments "
            "WHERE history_symbol IS NOT NULL AND asset_class = %s "
            "ON CONFLICT DO NOTHING",
            (YAHOO_HEADLINES_URL, theme, asset_class),
        )
    op.execute(
        """
        CREATE TABLE news_keywords (
            symbol            text NOT NULL REFERENCES instruments (symbol) ON DELETE CASCADE,
            keyword           text NOT NULL CHECK (length(keyword) BETWEEN 2 AND 60),
            is_case_sensitive boolean NOT NULL DEFAULT false,
            PRIMARY KEY (symbol, keyword)
        )
        """
    )
    for symbol, keyword, is_case_sensitive in KEYWORDS:
        connection.exec_driver_sql(
            "INSERT INTO news_keywords (symbol, keyword, is_case_sensitive) VALUES (%s, %s, %s)",
            (symbol, keyword, is_case_sensitive),
        )
    op.execute("CREATE INDEX news_articles_feed ON news_articles (feed_code)")


def downgrade() -> None:
    op.execute("DROP INDEX news_articles_feed")
    op.execute("DROP TABLE news_keywords")
    connection = op.get_bind()
    connection.exec_driver_sql(
        "DELETE FROM news_feeds WHERE code = ANY(%s)", ([code for code, *_ in FEEDS],)
    )
    connection.exec_driver_sql(
        "DELETE FROM news_feeds WHERE source = 'YAHOO_FINANCE_RSS' AND NOT symbols && %s",
        (list(PHASE_3_SYMBOLS),),
    )
    op.execute("ALTER TABLE news_feeds DROP COLUMN theme")
    connection.exec_driver_sql(
        "DELETE FROM data_sources WHERE code = ANY(%s)", ([code for code, *_ in SOURCES],)
    )
    op.execute(
        "ALTER TABLE data_sources DROP COLUMN is_ai_use_allowed, "
        "DROP COLUMN is_archiving_allowed, DROP COLUMN attribution"
    )
