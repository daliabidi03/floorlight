"""Notations des émetteurs et facteurs d'offre et de demande (ANA-02, ADR-007 D15).

Révision : 0008
Précédente : 0007
Créée le : 2026-10-28

- `issuer_ratings` : note à long terme et perspective de S&P Global Ratings, Moody's et Fitch
  pour les États émetteurs des obligations du catalogue (États-Unis, France, Allemagne), avec la
  date de la dernière décision ou revue publiée et la source, relevées le 28/10/2026 ;
- `commodity_factors` : pour chaque matière première, les facteurs d'offre et de demande qui
  font bouger son prix, chacun avec la publication de référence à suivre (contenu pédagogique) ;
- `issuerCountry` dans les caractéristiques de chaque obligation ;
- deux sources citées à l'écran ; nouvelle sorte de source : EDITORIAL (contenu pédagogique).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

RETRIEVED_AT = "2026-10-28T02:30:00Z"
AFT = "https://www.aft.gouv.fr/en/frances-credit-ratings"
FINANZAGENTUR = (
    "https://www.deutsche-finanzagentur.de/finanzierung-des-bundes/der-bund-als-emittent/ratings"
)

ISSUER_COUNTRIES = {
    "UST-2028": "US",
    "UST-2035": "US",
    "UST-2055": "US",
    "OAT-2036": "FR",
    "BUND-2035": "DE",
}

SOURCES = [
    (
        "CREDIT_RATINGS",
        "Notations S&P Global Ratings, Moody's et Fitch, relevées auprès des agences de la dette "
        "(Agence France Trésor, Finanzagentur), de Moody's et de la presse financière",
        "DATASET",
        None,
        "Notes publiques citées avec leur agence, leur date et leur source ; les communiqués "
        "restent la propriété des agences",
    ),
    (
        "FLOORLIGHT_EDITORIAL",
        "Contenu pédagogique Floorlight",
        "EDITORIAL",
        None,
        "Rédigé pour l'apprentissage ; chaque facteur renvoie à la publication de référence",
    ),
]

# (pays, agence, note, perspective, dernière décision ou revue, source, adresse)
RATINGS = [
    (
        "US",
        "SP_GLOBAL",
        "AA+",
        "STABLE",
        "2026-06-26",
        "Fortune (Bloomberg), 27/06/2026",
        "https://fortune.com/2026/06/27/sp-global-us-sovereign-credit-rating-aa-stable-outlook-debt-deficits/",
    ),
    (
        "US",
        "MOODYS",
        "Aa1",
        "STABLE",
        "2025-05-16",
        "Moody's Ratings",
        "https://www.moodys.com/web/en/us/about-us/usrating.html",
    ),
    (
        "US",
        "FITCH",
        "AA+",
        "STABLE",
        "2026-08-13",
        "U.S. News (Reuters), 13/08/2026",
        "https://www.usnews.com/news/top-news/articles/2026-08-13/fitch-keeps-united-states-rating-at-aa",
    ),
    ("FR", "SP_GLOBAL", "A+", "STABLE", "2026-05-29", "Agence France Trésor", AFT),
    ("FR", "MOODYS", "Aa3", "NEGATIVE", "2026-10-23", "Agence France Trésor", AFT),
    ("FR", "FITCH", "A+", "STABLE", "2026-08-28", "Agence France Trésor", AFT),
    ("DE", "SP_GLOBAL", "AAA", "STABLE", "2026-10-26", "Deutsche Finanzagentur", FINANZAGENTUR),
    ("DE", "MOODYS", "Aaa", "STABLE", "2026-09-18", "Deutsche Finanzagentur", FINANZAGENTUR),
    ("DE", "FITCH", "AAA", "STABLE", "2026-05-15", "Deutsche Finanzagentur", FINANZAGENTUR),
]

EIA_WEEKLY_PETROLEUM = "https://www.eia.gov/petroleum/supply/weekly/"
EIA_STEO = "https://www.eia.gov/outlooks/steo/"
IEA_OIL_MARKET_REPORT = "https://www.iea.org/reports/oil-market-report-october-2026"
EIA_GAS_STORAGE = "https://ir.eia.gov/ngs/ngs.html"
EIA_NATURAL_GAS = "https://www.eia.gov/naturalgas/weekly/"
NOAA_OUTLOOKS = "https://www.cpc.ncep.noaa.gov/"
GOLD_DEMAND_TRENDS = "https://www.gold.org/goldhub/research/gold-demand-trends"
TREASURY_REAL_YIELDS = (
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/"
    "TextView?type=daily_treasury_real_yield_curve"
)
WORLD_SILVER_SURVEY = "https://www.silverinstitute.org/world-silver-survey/"
ICSG = "https://icsg.org/"

# (instrument, côté, facteur, explication, effet sur le prix, publication, adresse)
FACTORS = [
    (
        "CL",
        "SUPPLY",
        "Quotas de production de l'OPEP+",
        "Les pays de l'OPEP et leurs alliés (dont la Russie) fixent ensemble des plafonds de "
        "production.",
        "Quotas réduits : moins d'offre, prix en hausse ; quotas relevés : prix en baisse.",
        "AIE, Oil Market Report (offre de l'OPEP+ et demande mondiale)",
        IEA_OIL_MARKET_REPORT,
    ),
    (
        "CL",
        "SUPPLY",
        "Pétrole de schiste américain",
        "Les États-Unis sont le premier producteur mondial ; leurs puits de schiste réagissent "
        "en quelques mois au prix.",
        "Production en hausse : prix en baisse ; un prix bas fait fermer des puits.",
        "EIA, Short-Term Energy Outlook",
        EIA_STEO,
    ),
    (
        "CL",
        "STOCKS",
        "Stocks commerciaux américains",
        "L'EIA publie chaque mercredi les stocks de brut des États-Unis ; le marché les compare "
        "aux prévisions.",
        "Baisse inattendue des stocks : demande forte, prix en hausse.",
        "EIA, Weekly Petroleum Status Report",
        EIA_WEEKLY_PETROLEUM,
    ),
    (
        "CL",
        "DEMAND",
        "Croissance mondiale, Chine en tête",
        "Transports, industrie et pétrochimie consomment plus quand l'économie accélère.",
        "Croissance plus forte : demande en hausse, prix en hausse.",
        "AIE, Oil Market Report",
        IEA_OIL_MARKET_REPORT,
    ),
    (
        "NG",
        "DEMAND",
        "Météo : chauffage et climatisation",
        "Le gaz chauffe les logements en hiver et produit l'électricité des climatiseurs en été.",
        "Hiver froid ou été chaud : demande en hausse, prix en hausse.",
        "NOAA, prévisions saisonnières du Climate Prediction Center",
        NOAA_OUTLOOKS,
    ),
    (
        "NG",
        "STOCKS",
        "Stocks souterrains",
        "L'EIA publie chaque jeudi les stocks de gaz des États-Unis, comparés à leur moyenne "
        "sur 5 ans.",
        "Stocks sous la moyenne avant l'hiver : crainte de pénurie, prix en hausse.",
        "EIA, Weekly Natural Gas Storage Report",
        EIA_GAS_STORAGE,
    ),
    (
        "NG",
        "DEMAND",
        "Exportations de gaz naturel liquéfié (GNL)",
        "Liquéfié, le gaz américain part par bateau vers l'Europe et l'Asie.",
        "Nouvelles capacités d'exportation : demande en hausse, prix en hausse.",
        "EIA, Natural Gas Weekly Update",
        EIA_NATURAL_GAS,
    ),
    (
        "NG",
        "SUPPLY",
        "Production de gaz de schiste",
        "Une grande part du gaz américain sort des puits de pétrole de schiste, en même temps "
        "que le brut.",
        "Production en hausse : prix en baisse.",
        "EIA, Short-Term Energy Outlook",
        EIA_STEO,
    ),
    (
        "GC",
        "FINANCIAL",
        "Taux d'intérêt réels",
        "L'or ne verse aucun intérêt : le garder coûte ce que rapporterait une obligation "
        "protégée de l'inflation.",
        "Taux réels en hausse : l'or attire moins, prix en baisse.",
        "Trésor américain, taux réels quotidiens (TIPS)",
        TREASURY_REAL_YIELDS,
    ),
    (
        "GC",
        "DEMAND",
        "Achats des banques centrales",
        "Les banques centrales achètent de l'or pour diversifier leurs réserves de change.",
        "Achats en hausse : demande en hausse, prix en hausse.",
        "World Gold Council, Gold Demand Trends",
        GOLD_DEMAND_TRENDS,
    ),
    (
        "GC",
        "DEMAND",
        "Valeur refuge",
        "En temps de crise (guerre, krach, inflation), les investisseurs se tournent vers l'or.",
        "Crise ou incertitude : demande en hausse, prix en hausse.",
        "World Gold Council, Gold Demand Trends",
        GOLD_DEMAND_TRENDS,
    ),
    (
        "GC",
        "DEMAND",
        "Bijouterie en Inde et en Chine",
        "Les bijoux restent une grande part de la demande d'or, sensible au prix et aux fêtes.",
        "Prix élevé : achats de bijoux en baisse, ce qui freine la hausse.",
        "World Gold Council, Gold Demand Trends",
        GOLD_DEMAND_TRENDS,
    ),
    (
        "SI",
        "DEMAND",
        "Demande industrielle",
        "Plus de la moitié de l'argent sert à l'industrie : électronique, panneaux solaires.",
        "Industrie et solaire en croissance : demande en hausse, prix en hausse.",
        "The Silver Institute, World Silver Survey",
        WORLD_SILVER_SURVEY,
    ),
    (
        "SI",
        "SUPPLY",
        "Un métal extrait avec d'autres",
        "L'argent sort surtout des mines de plomb, de zinc, de cuivre et d'or : sa production "
        "suit ces métaux plus que son propre prix.",
        "Offre peu sensible au prix : les hausses peuvent être brutales.",
        "The Silver Institute, World Silver Survey",
        WORLD_SILVER_SURVEY,
    ),
    (
        "SI",
        "FINANCIAL",
        "Investissement, dans le sillage de l'or",
        "Les investisseurs achètent l'argent comme un « or bon marché », plus volatil.",
        "Or en hausse : l'argent suit, souvent plus fort.",
        "The Silver Institute, World Silver Survey",
        WORLD_SILVER_SURVEY,
    ),
    (
        "HG",
        "DEMAND",
        "Construction et réseaux électriques en Chine",
        "La Chine consomme environ la moitié du cuivre raffiné dans le monde.",
        "Croissance chinoise en hausse : demande en hausse, prix en hausse.",
        "International Copper Study Group (ICSG)",
        ICSG,
    ),
    (
        "HG",
        "DEMAND",
        "Transition énergétique",
        "Voitures électriques, éoliennes et réseaux demandent beaucoup plus de cuivre.",
        "Électrification plus rapide : demande en hausse, prix en hausse.",
        "International Copper Study Group (ICSG)",
        ICSG,
    ),
    (
        "HG",
        "SUPPLY",
        "Mines du Chili, du Pérou et de RDC",
        "Grèves, accidents et baisse de la teneur des gisements limitent la production.",
        "Production perturbée : moins d'offre, prix en hausse.",
        "International Copper Study Group (ICSG)",
        ICSG,
    ),
    (
        "HG",
        "STOCKS",
        "« Docteur cuivre », baromètre de l'économie",
        "Le cuivre sert partout dans l'industrie : son prix réagit tôt aux cycles économiques.",
        "Récession attendue : demande en baisse, prix en baisse.",
        "International Copper Study Group (ICSG)",
        ICSG,
    ),
]


def upgrade() -> None:
    op.execute("ALTER TABLE data_sources DROP CONSTRAINT data_sources_kind_check")
    op.execute(
        """
        ALTER TABLE data_sources ADD CONSTRAINT data_sources_kind_check
            CHECK (kind IN ('MODEL', 'DATASET', 'PROVIDER', 'RSS', 'MACRO', 'EDITORIAL'))
        """
    )
    for code, name, kind, url, licence in SOURCES:
        op.get_bind().exec_driver_sql(
            "INSERT INTO data_sources (code, name, kind, url, licence, retrieved_at) "
            "VALUES (%s, %s, %s, %s, %s, %s)",
            (code, name, kind, url, licence, RETRIEVED_AT),
        )
    for symbol, country in ISSUER_COUNTRIES.items():
        op.get_bind().exec_driver_sql(
            "UPDATE instruments SET attributes = attributes || jsonb_build_object("
            "'issuerCountry', %s::text) WHERE symbol = %s",
            (country, symbol),
        )
    op.execute(
        """
        CREATE TABLE issuer_ratings (
            issuer_country text NOT NULL CHECK (issuer_country ~ '^[A-Z]{2}$'),
            agency         text NOT NULL CHECK (agency IN ('SP_GLOBAL', 'MOODYS', 'FITCH')),
            rating         text NOT NULL,
            outlook        text NOT NULL
                CHECK (outlook IN ('POSITIVE', 'STABLE', 'NEGATIVE', 'DEVELOPING')),
            decided_on     date NOT NULL,
            source_name    text NOT NULL,
            source_url     text NOT NULL,
            PRIMARY KEY (issuer_country, agency)
        )
        """
    )
    for row in RATINGS:
        op.get_bind().exec_driver_sql(
            "INSERT INTO issuer_ratings (issuer_country, agency, rating, outlook, decided_on, "
            "source_name, source_url) VALUES (%s, %s, %s, %s, %s, %s, %s)",
            row,
        )
    op.execute(
        """
        CREATE TABLE commodity_factors (
            symbol         text NOT NULL REFERENCES instruments (symbol),
            position       integer NOT NULL CHECK (position > 0),
            side           text NOT NULL
                CHECK (side IN ('SUPPLY', 'DEMAND', 'STOCKS', 'FINANCIAL')),
            title          text NOT NULL,
            explanation    text NOT NULL,
            price_effect   text NOT NULL,
            reference_name text NOT NULL,
            reference_url  text NOT NULL,
            PRIMARY KEY (symbol, position)
        )
        """
    )
    positions: dict[str, int] = {}
    for symbol, *content in FACTORS:
        positions[symbol] = positions.get(symbol, 0) + 1
        op.get_bind().exec_driver_sql(
            "INSERT INTO commodity_factors (symbol, position, side, title, explanation, "
            "price_effect, reference_name, reference_url) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            (symbol, positions[symbol], *content),
        )


def downgrade() -> None:
    op.execute("DROP TABLE commodity_factors")
    op.execute("DROP TABLE issuer_ratings")
    op.execute("UPDATE instruments SET attributes = attributes - 'issuerCountry'")
    op.execute("DELETE FROM data_sources WHERE code IN ('CREDIT_RATINGS', 'FLOORLIGHT_EDITORIAL')")
    op.execute("ALTER TABLE data_sources DROP CONSTRAINT data_sources_kind_check")
    op.execute(
        """
        ALTER TABLE data_sources ADD CONSTRAINT data_sources_kind_check
            CHECK (kind IN ('MODEL', 'DATASET', 'PROVIDER', 'RSS', 'MACRO'))
        """
    )
