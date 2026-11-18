"""La fiche de chaque crise rejouée (EXT-164, ADR-095 D2) : ce qui s'est passé, pourquoi, l'effet
sur les banques, quelques chiffres et une frise, chacun rattaché à une référence officielle.

Rien n'est écrit ici qui ne se lise dans une des références de la crise : un fait sans source est
retiré, une date sans jour reste au mois ou à l'année. Les chiffres cités portent leur page ; les
chiffres calculés sur les séries publiées (croissance, chômage, marchés…) ne sont pas ici : le
service les tire des données, avec leur source.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Reference:
    title: str
    publisher: str
    url: str
    published: str  # année, ou AAAA-MM


@dataclass(frozen=True)
class CitedFigure:
    """Un chiffre lu dans une référence (index dans `references`), avec sa page s'il y en a une."""

    label: str
    value: str
    reference: int
    page: str | None = None


@dataclass(frozen=True)
class TimelineEvent:
    when: str  # AAAA, AAAA-MM ou AAAA-MM-JJ
    text: str
    reference: int


@dataclass(frozen=True)
class CrisisStory:
    code: str
    country: str  # tel qu'écrit à l'écran
    period: str
    summary: str
    causes: tuple[str, ...]
    bank_effects: tuple[str, ...]
    figures: tuple[CitedFigure, ...]
    timeline: tuple[TimelineEvent, ...]
    references: tuple[Reference, ...]


FDIC_FAILURES = Reference(
    "Bank Failures in Brief, données de la BankFind Suite (fichier des faillites)",
    "FDIC",
    "https://www.fdic.gov/bank-failures/failed-bank-list",
    "2026",
)
NBER_2001 = Reference(
    "Business Cycle Dating Committee Announcement, July 17, 2003",
    "National Bureau of Economic Research",
    "https://www.nber.org/news/business-cycle-dating-committee-announcement-july-17-2003",
    "2003-07",
)
FED_HISTORY_2008 = Reference(
    "The Great Recession and Its Aftermath",
    "Federal Reserve History",
    "https://www.federalreservehistory.org/essays/great-recession-and-its-aftermath",
    "2013",
)
SVB_REVIEW = Reference(
    "Review of the Federal Reserve's Supervision and Regulation of Silicon Valley Bank",
    "Board of Governors of the Federal Reserve System",
    "https://www.federalreserve.gov/publications/files/svb-review-20230428.pdf",
    "2023-04",
)
BCT_SUPERVISION_2020 = Reference(
    "Rapport annuel sur la supervision bancaire 2020",
    "Banque centrale de Tunisie",
    "https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2020.pdf",
    "2021",
)

FCIC_REPORT = Reference(
    "The Financial Crisis Inquiry Report",
    "Financial Crisis Inquiry Commission (gouvernement des États-Unis)",
    "https://www.govinfo.gov/app/details/GPO-FCIC",
    "2011-01",
)
BIS_REPORT_2009 = Reference(
    "79th Annual Report (2008/09)",
    "Banque des règlements internationaux",
    "https://www.bis.org/publ/arpdf/ar2009e.htm",
    "2009-06",
)
FOMC_2020 = Reference(
    "Federal Reserve issues FOMC statement, 15 mars 2020",
    "Board of Governors of the Federal Reserve System",
    "https://www.federalreserve.gov/newsevents/pressreleases/monetary20200315a.htm",
    "2020-03",
)
BIS_REPORT_2020 = Reference(
    "Annual Economic Report 2020",
    "Banque des règlements internationaux",
    "https://www.bis.org/publ/arpdf/ar2020e.htm",
    "2020-06",
)
IMF_TUNISIA_2021 = Reference(
    "IMF Executive Board Concludes 2021 Article IV Consultation with Tunisia, communiqué n° 21/52",
    "Fonds monétaire international",
    "https://www.imf.org/en/news/articles/2021/02/26/"
    "pr2152-tunisia-imf-executive-board-concludes-2021-article-iv-consultation-with-tunisia",
    "2021-02",
)
WDI_TUNISIA = Reference(
    "World Development Indicators : croissance du PIB, Tunisie",
    "Banque mondiale",
    "https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG?locations=TN",
    "2026",
)
FOMC_2022 = Reference(
    "Federal Reserve issues FOMC statement, 16 mars 2022",
    "Board of Governors of the Federal Reserve System",
    "https://www.federalreserve.gov/newsevents/pressreleases/monetary20220316a.htm",
    "2022-03",
)
BIS_REPORT_2023 = Reference(
    "Annual Economic Report 2023",
    "Banque des règlements internationaux",
    "https://www.bis.org/publ/arpdf/ar2023e.htm",
    "2023-06",
)
BCBS_TURMOIL_2023 = Reference(
    "Report on the 2023 banking turmoil",
    "Comité de Bâle sur le contrôle bancaire (BRI)",
    "https://www.bis.org/bcbs/publ/d555.htm",
    "2023-10",
)

CRISIS_STORIES: tuple[CrisisStory, ...] = (
    CrisisStory(
        code="ASIA_1997",
        country="Thaïlande",
        period="Juillet 1997 à décembre 1998",
        summary="La Thaïlande dévalue sa monnaie ; la crise gagne l'Asie de l'Est : monnaies, "
        "actions et immobilier chutent, et plusieurs pays entrent en récession profonde.",
        causes=(
            "Des années de crédit rapide sous une surveillance insuffisante.",
            "Des dettes en devises, souvent à court terme, masquées par des parités fixes.",
            "Une surchauffe de l'immobilier et des déficits courants financés de l'étranger.",
        ),
        bank_effects=(
            "Les emprunteurs endettés en dollars voient leur dette grossir avec la dévaluation ; "
            "beaucoup deviennent insolvables, et les banques subissent de fortes pressions.",
            "Les créanciers étrangers se retirent : crise de change et crise bancaire se "
            "nourrissent l'une l'autre.",
        ),
        figures=(
            CitedFigure(
                "Prêts internationaux à la Thaïlande, l'Indonésie et la Corée du Sud",
                "118 milliards de dollars",
                0,
            ),
        ),
        timeline=(
            TimelineEvent("1997-07-02", "La Thaïlande dévalue sa monnaie face au dollar.", 0),
            TimelineEvent(
                "1997-12-24",
                "Réunion à la Réserve fédérale de New York : les banques étrangères acceptent de "
                "reconduire leurs prêts à la Corée du Sud.",
                0,
            ),
            TimelineEvent("1998-04", "Fin de la restructuration de ces prêts.", 0),
        ),
        references=(
            Reference(
                "Asian Financial Crisis, July 1997-December 1998",
                "Federal Reserve History",
                "https://www.federalreservehistory.org/essays/asian-financial-crisis",
                "2013",
            ),
            Reference(
                "68th Annual Report (1997/98)",
                "Banque des règlements internationaux",
                "https://www.bis.org/publications/aer-1998.pdf",
                "1998-06",
            ),
            Reference(
                "World Development Indicators : croissance du PIB, Thaïlande",
                "Banque mondiale",
                "https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG?locations=TH",
                "2026",
            ),
        ),
    ),
    CrisisStory(
        code="DOTCOM_2001",
        country="États-Unis",
        period="Mars 2001 à novembre 2001 (récession)",
        summary="La bulle des valeurs technologiques éclate : les marchés d'actions baissent trois "
        "années de suite et l'économie américaine entre en récession.",
        causes=(
            "L'éclatement de la bulle des actions technologiques, qui détériore en même temps les "
            "marchés de capitaux du monde entier.",
            "Le recul de la production industrielle, d'abord celle des produits technologiques.",
        ),
        bank_effects=(
            "Une crise des marchés plus que des banques : peu de faillites bancaires aux "
            "États-Unis.",
        ),
        figures=(CitedFigure("Banques américaines en faillite, 2001 à 2003", "18", 2),),
        timeline=(
            TimelineEvent("2001-03", "Début de la récession américaine.", 0),
            TimelineEvent("2001-11", "Fin de la récession : huit mois en tout.", 0),
            TimelineEvent("2003-07-17", "Le NBER date officiellement la fin de la récession.", 0),
        ),
        references=(
            NBER_2001,
            Reference(
                "72nd Annual Report (2001/02)",
                "Banque des règlements internationaux",
                "https://www.bis.org/publications/aer-2002.pdf",
                "2002-07",
            ),
            FDIC_FAILURES,
        ),
    ),
    CrisisStory(
        code="CRISIS_2008",
        country="États-Unis",
        period="Décembre 2007 à juin 2009 (récession)",
        summary="Les pertes sur les crédits immobiliers se propagent à tout le système financier ; "
        "la faillite de Lehman Brothers déclenche une panique mondiale.",
        causes=(
            "Des pertes sur les actifs liés aux prêts immobiliers, à partir de 2007.",
            "Une baisse des prix des logements de plus d'un cinquième en moyenne, de 2007 à 2011.",
        ),
        bank_effects=(
            "Des centaines de banques américaines font faillite ; la Réserve fédérale soutient de "
            "grandes institutions, comme l'assureur AIG.",
        ),
        figures=(
            CitedFigure("Chômage au plus haut", "10 %, contre moins de 5 % avant", 0),
            CitedFigure("Banques américaines en faillite, 2008 à 2010", "322", 1),
            CitedFigure(
                "Actifs des banques en faillite, 2008 à 2010", "633,7 milliards de dollars", 1
            ),
        ),
        timeline=(
            TimelineEvent("2007-12", "Début de la récession.", 0),
            TimelineEvent(
                "2008-09",
                "Lehman Brothers fait faillite ; le lendemain, la Réserve fédérale soutient AIG.",
                0,
            ),
            TimelineEvent("2009-06", "Fin de la récession ; la faiblesse de l'économie dure.", 0),
        ),
        references=(FED_HISTORY_2008, FDIC_FAILURES, FCIC_REPORT, BIS_REPORT_2009),
    ),
    CrisisStory(
        code="EURO_DEBT_2010",
        country="Grèce",
        period="Mai 2010 à 2012",
        summary="Les finances publiques grecques inquiètent les marchés ; la crise des dettes "
        "souveraines gagne l'Irlande et le Portugal, puis l'Espagne et l'Italie.",
        causes=(
            "Une dégradation des finances publiques de la Grèce.",
            "Des coûts salariaux, des prix des logements et des déficits courants devenus "
            "insoutenables dans les pays les plus fragiles.",
        ),
        bank_effects=(
            "Les écarts de taux sur les emprunts d'État créent des pertes sur les obligations "
            "publiques détenues par les banques de chaque pays.",
            "Le financement des banques se fragmente : celles des pays en difficulté empruntent "
            "plus cher, ou plus du tout.",
        ),
        figures=(),
        timeline=(
            TimelineEvent(
                "2010-05", "Début de la crise des dettes souveraines, centrée sur la Grèce.", 0
            ),
            TimelineEvent(
                "2010-05",
                "La BCE commence à acheter des obligations d'État sur le marché secondaire.",
                0,
            ),
        ),
        references=(
            Reference(
                "Heterogeneity in euro area financial conditions and policy implications",
                "Banque centrale européenne, Monthly Bulletin, août 2012",
                "https://www.ecb.europa.eu/pub/pdf/other/art1_mb201208en_pp63-75en.pdf",
                "2012-08",
            ),
            Reference(
                "Financial Stability Review, décembre 2012",
                "Banque centrale européenne",
                "https://www.ecb.europa.eu/pub/pdf/other/financialstabilityreview201212en.pdf",
                "2012-12",
            ),
            Reference(
                "The ECB's monetary policy strategy and its monetary policy instruments during "
                "the crises (Occasional Paper n° 305)",
                "Banque centrale européenne",
                "https://www.ecb.europa.eu/pub/pdf/scpops/ecb.op305~f9d43bd762.en.pdf",
                "2022",
            ),
            Reference(
                "Rendements des emprunts d'État à 10 ans (critère de convergence de l'UEM)",
                "Eurostat",
                "https://ec.europa.eu/eurostat/databrowser/view/irt_lt_mcby_a/default/table",
                "2026",
            ),
        ),
    ),
    CrisisStory(
        code="TUNISIA_2011",
        country="Tunisie",
        period="2011 à 2013",
        summary="La révolution de 2011 met fin au régime de Ben Ali ; l'économie se contracte, le "
        "tourisme et les investissements étrangers reculent, et le chômage s'envole.",
        causes=(
            "Un chômage élevé et des disparités régionales persistantes.",
            "Le recul du tourisme et des investissements directs étrangers en 2011, et le retour "
            "des travailleurs tunisiens de Libye.",
        ),
        bank_effects=(
            "Les créances classées augmentent fortement en 2011, et leur part dans les "
            "engagements des banques monte.",
        ),
        figures=(
            CitedFigure("Recul du PIB réel en 2011, selon le FMI", "1,8 %", 0),
            CitedFigure("Chômage en 2011, selon le FMI", "19 %, dont 42 % chez les jeunes", 0),
            CitedFigure(
                "Créances classées des banques résidentes, fin 2011",
                "7 milliards de dinars, part de 13,3 % (+739 MD en un an)",
                2,
                "p. 40",
            ),
        ),
        timeline=(
            TimelineEvent("2011", "La révolution met fin au régime de Ben Ali.", 1),
            TimelineEvent("2011", "Récession : le tourisme et les investissements reculent.", 0),
            TimelineEvent("2014", "Adoption consensuelle d'une nouvelle Constitution.", 1),
        ),
        references=(
            Reference(
                "Tunisia: 2012 Article IV Consultation, Staff Report (Country Report n° 12/255)",
                "Fonds monétaire international",
                "https://www.imf.org/en/publications/cr/issues/2016/12/31/"
                "tunisia-2012-article-iv-consultation-staff-report-public-information-notice-"
                "on-the-executive-26232",
                "2012-09",
            ),
            Reference(
                "The Unfinished Revolution",
                "Banque mondiale",
                "https://www.worldbank.org/en/country/tunisia/publication/unfinished-revolution",
                "2014",
            ),
            Reference(
                "Rapport annuel sur la supervision bancaire 2011",
                "Banque centrale de Tunisie",
                "https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2011.pdf",
                "2012",
            ),
        ),
    ),
    CrisisStory(
        code="TOURISM_2015",
        country="Tunisie",
        period="2015 à 2017",
        summary="Les attentats du Bardo et de Sousse frappent le tourisme : la croissance "
        "ralentit, et les hôtels endettés remboursent de plus en plus mal.",
        causes=(
            "Les attentats de 2015, qui affaiblissent la confiance et la croissance.",
            "La chute des recettes du tourisme, déjà en difficulté.",
        ),
        bank_effects=(
            "Les créances classées du secteur restent parmi les plus élevées de l'économie : "
            "près de la moitié des engagements du tourisme en 2019.",
        ),
        figures=(
            CitedFigure(
                "Part des créances classées des banques résidentes, fin 2015",
                "16,6 % (16,5 % en 2013)",
                1,
                "p. 49",
            ),
            CitedFigure(
                "Part des créances classées dans le tourisme",
                "47,3 % en 2019, 41,3 % en 2020",
                2,
                "p. 70",
            ),
        ),
        timeline=(
            TimelineEvent("2015", "Les attentats du Bardo et de Sousse.", 0),
            TimelineEvent("2015", "Les recettes du tourisme reculent.", 0),
        ),
        references=(
            Reference(
                "Tunisia: 2015 Article IV Consultation, communiqué n° 15/471",
                "Fonds monétaire international",
                "https://www.imf.org/external/np/sec/pr/2015/pr15471.htm",
                "2015-10",
            ),
            Reference(
                "Rapport annuel sur la supervision bancaire 2015",
                "Banque centrale de Tunisie",
                "https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2015.pdf",
                "2016",
            ),
            BCT_SUPERVISION_2020,
        ),
    ),
    CrisisStory(
        code="OIL_2015",
        country="Nigeria",
        period="Juin 2014 à 2017",
        summary="Le prix du pétrole s'effondre ; pour un grand exportateur comme le Nigeria, c'est "
        "une récession, une forte dépréciation de la monnaie et des crédits qui tournent mal.",
        causes=(
            "Plusieurs années de production non conventionnelle plus forte que prévu, et une "
            "demande mondiale faible.",
            "L'OPEP renonce à soutenir les prix ; le dollar s'apprécie.",
        ),
        bank_effects=(
            "La qualité des crédits se dégrade : les emprunteurs du pétrole et du gaz voient "
            "leurs recettes fondre.",
        ),
        figures=(
            CitedFigure("Prix du pétrole depuis juin 2014", "divisé par deux", 0, "p. 9"),
            CitedFigure(
                "Créances douteuses des banques nigérianes",
                "4,9 % fin 2015, 12,8 % fin 2016",
                1,
                "p. 74",
            ),
        ),
        timeline=(
            TimelineEvent("2014-06", "Le prix du pétrole commence à chuter.", 0),
            TimelineEvent("2015-03", "La Banque mondiale publie son analyse de la chute.", 0),
            TimelineEvent(
                "2016",
                "La part des créances douteuses des banques nigérianes fait plus que doubler.",
                1,
            ),
        ),
        references=(
            Reference(
                "The Great Plunge in Oil Prices: Causes, Consequences, and Policy Responses",
                "Banque mondiale, Policy Research Note n° 15/01",
                "https://www.worldbank.org/content/dam/Worldbank/Research/"
                "PRN01_Mar2015_Oil_Prices.pdf",
                "2015-03",
            ),
            Reference(
                "Banking Supervision Annual Report 2016",
                "Central Bank of Nigeria",
                "https://www.cbn.gov.ng/Out/2020/BSD/BANKING%20SUPERVISION%20ANNUAL%20REPORT"
                "%202016.pdf",
                "2017",
            ),
            Reference(
                "Europe Brent Spot Price FOB, moyenne annuelle",
                "U.S. Energy Information Administration",
                "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RBRTE&f=A",
                "2026",
            ),
        ),
    ),
    CrisisStory(
        code="COVID_2020",
        country="États-Unis",
        period="2020 à 2022",
        summary="La pandémie arrête une partie de l'économie ; peu de banques américaines font "
        "faillite.",
        causes=("La pandémie de COVID-19 et les mesures sanitaires.",),
        bank_effects=("Quatre faillites de banques en trois ans.",),
        figures=(CitedFigure("Banques américaines en faillite, 2020 à 2022", "4", 0),),
        timeline=(),
        references=(FDIC_FAILURES, FOMC_2020, BIS_REPORT_2020),
    ),
    CrisisStory(
        code="COVID_2020_TUN",
        country="Tunisie",
        period="2020 à 2022",
        summary="La pandémie frappe une économie déjà fragile : en 2020, la Tunisie connaît sa "
        "plus forte récession depuis l'indépendance.",
        causes=("La pandémie de COVID-19, l'arrêt du tourisme et les mesures sanitaires.",),
        bank_effects=(
            "La part des créances classées reste stable en 2020, en partie grâce aux cessions et "
            "radiations de créances.",
        ),
        figures=(
            CitedFigure(
                "Recul du PIB réel en 2020, estimé par le FMI en février 2021",
                "8,2 %, la plus forte baisse depuis l'indépendance",
                1,
            ),
            CitedFigure(
                "Part des créances classées des banques résidentes, 2020",
                "13,6 %, comparable à 2019 (cessions et radiations : 491 MDT)",
                0,
                "p. 69",
            ),
        ),
        timeline=(),
        references=(BCT_SUPERVISION_2020, IMF_TUNISIA_2021, WDI_TUNISIA),
    ),
    CrisisStory(
        code="RATES_2022",
        country="États-Unis",
        period="2022 à 2024",
        summary="L'inflation pousse la Réserve fédérale à monter ses taux très vite ; les "
        "obligations à taux fixe détenues par les banques perdent de la valeur.",
        causes=("Une inflation forte, et des hausses de taux rapides pour la combattre.",),
        bank_effects=(
            "Les titres à taux fixe perdent de la valeur : cette perte latente fragilise les "
            "banques qui devront les vendre, comme Silicon Valley Bank en 2023.",
        ),
        figures=(),
        timeline=(),
        references=(SVB_REVIEW, FOMC_2022, BIS_REPORT_2023, BCBS_TURMOIL_2023),
    ),
    CrisisStory(
        code="BANKS_2023",
        country="États-Unis et Suisse",
        period="Mars 2023",
        summary="Silicon Valley Bank, financée par de gros dépôts non garantis, subit une ruée "
        "et ferme ; quelques jours plus tard, Credit Suisse est reprise par UBS.",
        causes=(
            "Des dépôts concentrés et non garantis, retirés d'un coup, au même moment.",
            "Des titres achetés quand les taux étaient bas, en perte quand ils ont monté.",
            "Chez Credit Suisse, des années de défiance et de sorties de fonds.",
        ),
        bank_effects=(
            "Cinq banques américaines font faillite en 2023.",
            "Les autorités publiques soutiennent la liquidité des banques touchées.",
        ),
        figures=(
            CitedFigure(
                "Retraits chez Silicon Valley Bank, le 9 mars 2023",
                "plus de 40 milliards de dollars, et plus de 100 attendus le lendemain",
                0,
                "p. 18",
            ),
            CitedFigure(
                "Dépôts de Silicon Valley Bank fin 2022", "environ 175,4 milliards de dollars", 1
            ),
            CitedFigure(
                "Dépôts retirés de Credit Suisse au 4e trimestre 2022",
                "138 milliards de francs",
                2,
                "p. 34",
            ),
            CitedFigure(
                "Dépôts à terme retirés de Credit Suisse au 4e trimestre 2022",
                "51 %",
                2,
                "p. 63",
            ),
            CitedFigure("Banques américaines en faillite en 2023", "5", 3),
        ),
        timeline=(
            TimelineEvent("2022-10", "Grosses sorties de dépôts chez Credit Suisse.", 2),
            TimelineEvent("2023-03-09", "Ruée sur Silicon Valley Bank.", 0),
            TimelineEvent("2023-03-10", "Silicon Valley Bank est fermée ; la FDIC la reprend.", 1),
        ),
        references=(
            SVB_REVIEW,
            Reference(
                "Communiqué PR-16-2023 : création de la Deposit Insurance National Bank of Santa "
                "Clara",
                "FDIC",
                "https://www.fdic.gov/news/press-releases/2023/pr23016.html",
                "2023-03",
            ),
            Reference(
                "Lessons learned from the CS crisis",
                "FINMA",
                "https://www.finma.ch/en/news/2023/12/20231219-mm-cs-bericht/",
                "2023-12",
            ),
            FDIC_FAILURES,
            BCBS_TURMOIL_2023,
        ),
    ),
)


def story(code: str) -> CrisisStory | None:
    return next((item for item in CRISIS_STORIES if item.code == code), None)
