"""Liens officiels de chaque instrument (étape 3e, ADR-014 D7) : relations investisseurs de la
société, agence de la dette de l'émetteur, spécifications du contrat à terme, fournisseur de
l'indice, banques centrales des deux devises, site de la place de cotation.

Chaque adresse a été relevée le 29/10/2026 avec l'agent `Floorlight/0.1`. Certains sites refusent
les robots (Cloudflare, Akamai) : leur lien reste donné, car c'est la page officielle, mais
l'écran dit qu'il n'a pas pu être vérifié automatiquement (table `link_checks`).
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from enum import StrEnum

from app.domain.instrument import AssetClass, Instrument


class LinkKind(StrEnum):
    ISSUER = "ISSUER"  # relations investisseurs, agence de la dette
    CONTRACT = "CONTRACT"  # spécifications du contrat à terme
    INDEX_PROVIDER = "INDEX_PROVIDER"
    CENTRAL_BANK = "CENTRAL_BANK"
    MARKET = "MARKET"  # place de cotation
    HISTORY = "HISTORY"  # page officielle où consulter l'historique


@dataclass(frozen=True, slots=True)
class OfficialLink:
    kind: LinkKind
    label: str
    url: str


def _issuer(label: str, url: str) -> tuple[OfficialLink]:
    return (OfficialLink(LinkKind.ISSUER, label, url),)


def _contract(label: str, url: str) -> tuple[OfficialLink]:
    return (OfficialLink(LinkKind.CONTRACT, label, url),)


def _index(label: str, url: str) -> tuple[OfficialLink]:
    return (OfficialLink(LinkKind.INDEX_PROVIDER, label, url),)


INVESTOR_RELATIONS = "Relations investisseurs"
CME_SPECS = "https://www.cmegroup.com/markets/{path}.contractSpecs.html"
TREASURY_NOTES = _issuer(
    "Trésor des États-Unis : bons du Trésor (notes)",
    "https://www.treasurydirect.gov/marketable-securities/treasury-notes/",
)

LINKS_BY_SYMBOL: dict[str, tuple[OfficialLink, ...]] = {
    # Actions : relations investisseurs
    "AAPL": _issuer(INVESTOR_RELATIONS, "https://investor.apple.com/"),
    "AMZN": _issuer(INVESTOR_RELATIONS, "https://ir.aboutamazon.com/"),
    "MSFT": _issuer(INVESTOR_RELATIONS, "https://www.microsoft.com/en-us/investor"),
    "CAT": _issuer(INVESTOR_RELATIONS, "https://investors.caterpillar.com/"),
    "IBM": _issuer(INVESTOR_RELATIONS, "https://www.ibm.com/investor"),
    "JNJ": _issuer(INVESTOR_RELATIONS, "https://www.investor.jnj.com/"),
    "JPM": _issuer(INVESTOR_RELATIONS, "https://www.jpmorganchase.com/ir"),
    "KO": _issuer(INVESTOR_RELATIONS, "https://investors.coca-colacompany.com/"),
    "XOM": _issuer(INVESTOR_RELATIONS, "https://investor.exxonmobil.com/"),
    "ASML": _issuer(INVESTOR_RELATIONS, "https://www.asml.com/en/investors"),
    "AIR": _issuer(INVESTOR_RELATIONS, "https://www.airbus.com/en/investors"),
    "MC": _issuer(INVESTOR_RELATIONS, "https://www.lvmh.com/en/investors"),
    "SAN": _issuer(INVESTOR_RELATIONS, "https://www.sanofi.com/en/investors"),
    "TTE": _issuer(INVESTOR_RELATIONS, "https://totalenergies.com/investors"),
    "SAP": _issuer(INVESTOR_RELATIONS, "https://www.sap.com/investors/en.html"),
    "SIE": _issuer(
        INVESTOR_RELATIONS,
        "https://www.siemens.com/global/en/company/investor-relations.html",
    ),
    "NESN": _issuer(INVESTOR_RELATIONS, "https://www.nestle.com/investors"),
    "6758": _issuer(INVESTOR_RELATIONS, "https://www.sony.com/en/SonyInfo/IR/"),
    "7203": _issuer(INVESTOR_RELATIONS, "https://global.toyota/en/ir/"),
    "0700": _issuer(INVESTOR_RELATIONS, "https://www.tencent.com/en-us/investors.html"),
    "9988": _issuer(INVESTOR_RELATIONS, "https://www.alibabagroup.com/en-US/investor-relations"),
    "2330": _issuer(INVESTOR_RELATIONS, "https://investor.tsmc.com/english"),
    "005930": _issuer(INVESTOR_RELATIONS, "https://www.samsung.com/global/ir/"),
    "INFY": _issuer(INVESTOR_RELATIONS, "https://www.infosys.com/investors.html"),
    "RELIANCE": _issuer(INVESTOR_RELATIONS, "https://www.ril.com/investors/investor-relations"),
    "PETR4": _issuer(INVESTOR_RELATIONS, "https://www.investidorpetrobras.com.br/en/"),
    "VALE3": _issuer(INVESTOR_RELATIONS, "https://vale.com/investors"),
    # Obligations : agence de la dette de l'État émetteur
    "UST-2028": TREASURY_NOTES,
    "UST-2031": TREASURY_NOTES,
    "UST-2035": TREASURY_NOTES,
    "UST-2055": _issuer(
        "Trésor des États-Unis : obligations du Trésor (bonds)",
        "https://www.treasurydirect.gov/marketable-securities/treasury-bonds/",
    ),
    "BUND-2035": _issuer(
        "Finanzagentur : agence de la dette allemande", "https://www.deutsche-finanzagentur.de/en/"
    ),
    "OAT-2036": _issuer("Agence France Trésor", "https://www.aft.gouv.fr/"),
    "BTP-2036": _issuer(
        "Ministère de l'Économie et des Finances (Italie) : les BTP",
        "https://www.dt.mef.gov.it/en/debito_pubblico/titoli_di_stato/quali_sono_titoli/btp/",
    ),
    # Matières premières : spécifications du contrat (CME Group, ICE)
    "CL": _contract(
        "CME Group : contrat WTI", CME_SPECS.format(path="energy/crude-oil/light-sweet-crude")
    ),
    "BZ": _contract(
        "CME Group : contrat Brent", CME_SPECS.format(path="energy/crude-oil/brent-crude-oil")
    ),
    "NG": _contract(
        "CME Group : contrat Henry Hub",
        CME_SPECS.format(path="energy/natural-gas/natural-gas"),
    ),
    "GC": _contract("CME Group : contrat Or", CME_SPECS.format(path="metals/precious/gold")),
    "SI": _contract("CME Group : contrat Argent", CME_SPECS.format(path="metals/precious/silver")),
    "HG": _contract("CME Group : contrat Cuivre", CME_SPECS.format(path="metals/base/copper")),
    "ZC": _contract("CME Group : contrat Maïs", CME_SPECS.format(path="agriculture/grains/corn")),
    "ZW": _contract("CME Group : contrat Blé", CME_SPECS.format(path="agriculture/grains/wheat")),
    "KC": _contract("ICE : contrat Café « C »", "https://www.ice.com/products/15/Coffee-C-Futures"),
    "SB": _contract(
        "ICE : contrat Sucre n° 11", "https://www.ice.com/products/23/Sugar-No-11-Futures"
    ),
    # Matières premières de l'étape D (ADR-016 D4)
    "PL": _contract(
        "CME Group : contrat Platine", CME_SPECS.format(path="metals/precious/platinum")
    ),
    "PA": _contract(
        "CME Group : contrat Palladium", CME_SPECS.format(path="metals/precious/palladium")
    ),
    "HO": _contract(
        "CME Group : contrat Fioul domestique",
        CME_SPECS.format(path="energy/refined-products/heating-oil"),
    ),
    "RB": _contract(
        "CME Group : contrat Essence RBOB",
        CME_SPECS.format(path="energy/refined-products/rbob-gasoline"),
    ),
    "ALI": _contract(
        "CME Group : contrat Aluminium", CME_SPECS.format(path="metals/base/aluminum")
    ),
    "HRC": _contract(
        "CME Group : contrat Acier laminé à chaud",
        CME_SPECS.format(path="metals/ferrous/hrc-steel"),
    ),
    "ZS": _contract(
        "CME Group : contrat Soja", CME_SPECS.format(path="agriculture/oilseeds/soybean")
    ),
    "ZL": _contract(
        "CME Group : contrat Huile de soja",
        CME_SPECS.format(path="agriculture/oilseeds/soybean-oil"),
    ),
    "ZM": _contract(
        "CME Group : contrat Tourteau de soja",
        CME_SPECS.format(path="agriculture/oilseeds/soybean-meal"),
    ),
    "ZO": _contract("CME Group : contrat Avoine", CME_SPECS.format(path="agriculture/grains/oats")),
    "ZR": _contract(
        "CME Group : contrat Riz brut", CME_SPECS.format(path="agriculture/grains/rough-rice")
    ),
    "KE": _contract(
        "CME Group : contrat Blé du Kansas", CME_SPECS.format(path="agriculture/grains/kc-wheat")
    ),
    "CC": _contract("ICE : contrat Cacao", "https://www.ice.com/products/7/Cocoa-Futures"),
    "CT": _contract(
        "ICE : contrat Coton n° 2", "https://www.ice.com/products/254/Cotton-No-2-Futures"
    ),
    "OJ": _contract(
        "ICE : contrat Jus d'orange FCOJ-A", "https://www.ice.com/products/30/FCOJ-A-Futures"
    ),
    # Indices : le fournisseur de chacun
    "SPX": _index(
        "S&P Dow Jones Indices : S&P 500",
        "https://www.spglobal.com/spdji/en/indices/equity/sp-500/",
    ),
    "SX5E": _index("STOXX : EURO STOXX 50", "https://stoxx.com/index/sx5e/"),
    "TUNINDEX": _index(
        "Bourse de Tunis : guide des indices", "https://tunis-stockexchange.com/guide-indices"
    ),
    # Indices de l'étape D (ADR-016 D4)
    "DJI": _index(
        "S&P Dow Jones Indices : Dow Jones Industrial Average",
        "https://www.spglobal.com/spdji/en/indices/equity/dow-jones-industrial-average/",
    ),
    "IXIC": _index(
        "Nasdaq : Nasdaq Composite", "https://indexes.nasdaqomx.com/Index/Overview/COMP"
    ),
    "NDX": _index("Nasdaq : Nasdaq-100", "https://indexes.nasdaqomx.com/Index/Overview/NDX"),
    "RUT": _index(
        "FTSE Russell : Russell 2000", "https://www.lseg.com/en/ftse-russell/indices/russell-us"
    ),
    "VIX": _index("Cboe : indice de volatilité VIX", "https://www.cboe.com/tradable_products/vix/"),
    "STOXX600": _index("STOXX : STOXX Europe 600", "https://stoxx.com/index/sxxp/"),
    "CAC40": _index(
        "Euronext : CAC 40", "https://live.euronext.com/en/product/indices/FR0003500008-XPAR"
    ),
    "DAX": _index("STOXX (administrateur du DAX) : DAX", "https://stoxx.com/index/dax/"),
    "FTSE100": _index("FTSE Russell : FTSE 100", "https://www.lseg.com/en/ftse-russell/indices/uk"),
    "SMI": _index(
        "SIX : Swiss Market Index",
        "https://www.six-group.com/en/market-data/indices.html",
    ),
    "AEX": _index(
        "Euronext : AEX", "https://live.euronext.com/en/product/indices/NL0000000107-XAMS"
    ),
    "BEL20": _index(
        "Euronext : BEL 20", "https://live.euronext.com/en/product/indices/BE0389555039-XBRU"
    ),
    "IBEX35": _index(
        "BME : IBEX 35", "https://www.bolsasymercados.es/bme-exchange/en/Indices/Ibex"
    ),
    "FTSEMIB": _index(
        "FTSE Russell : FTSE MIB", "https://www.lseg.com/en/ftse-russell/indices/italia"
    ),
    "N225": _index("Nikkei : Nikkei 225", "https://indexes.nikkei.co.jp/en/nkave"),
    "HSI": _index("Hang Seng Indexes : Hang Seng Index", "https://www.hsi.com.hk/eng"),
    "HSCEI": _index(
        "Hang Seng Indexes : Hang Seng China Enterprises", "https://www.hsi.com.hk/eng"
    ),
    "KOSPI": _index("Korea Exchange : KOSPI", "https://global.krx.co.kr/"),
    "TAIEX": _index("Bourse de Taïwan : TAIEX", "https://www.twse.com.tw/en/"),
    "NIFTY50": _index("NSE Indices : NIFTY 50", "https://www.niftyindices.com/"),
    "NIFTYBANK": _index("NSE Indices : NIFTY Bank", "https://www.niftyindices.com/"),
    "SENSEX": _index("BSE : Sensex", "https://www.bseindia.com/"),
    "IBOV": _index("B3 : Ibovespa", "https://www.b3.com.br/en_us/"),
}

# Obligations de l'étape D : l'agence de la dette de l'État émetteur, par pays (ADR-016 D4)
DEBT_AGENCIES: dict[str, OfficialLink] = {
    country: OfficialLink(LinkKind.ISSUER, label, url)
    for country, label, url in (
        ("US", "Trésor des États-Unis : titres du Trésor", "https://www.treasurydirect.gov/"),
        (
            "DE",
            "Finanzagentur : agence de la dette allemande",
            "https://www.deutsche-finanzagentur.de/en/",
        ),
        ("FR", "Agence France Trésor", "https://www.aft.gouv.fr/"),
        (
            "IT",
            "Ministère de l'Économie et des Finances (Italie) : dette publique",
            "https://www.dt.mef.gov.it/en/debito_pubblico/",
        ),
        ("ES", "Tesoro Público (Espagne)", "https://www.tesoro.es/en"),
        ("NL", "Dutch State Treasury Agency (Pays-Bas)", "https://english.dsta.nl/"),
        ("BE", "Agence fédérale de la Dette (Belgique)", "https://www.debtagency.be/en"),
        ("AT", "Agence autrichienne de la dette (OeBFA)", "https://www.oebfa.at/en/"),
        ("PT", "IGCP, agence de la dette portugaise", "https://www.igcp.pt/en"),
        ("IE", "NTMA, agence de la dette irlandaise", "https://www.ntma.ie/"),
        ("FI", "Valtiokonttori, trésor finlandais", "https://www.treasuryfinland.fi/"),
        ("GR", "PDMA, agence de la dette grecque", "https://www.pdma.gr/en/"),
    )
}
COMPANY_WEBSITE = "Site officiel de la société"

# Une paire de devises : les banques centrales de ses deux devises
CENTRAL_BANKS: dict[str, OfficialLink] = {
    currency: OfficialLink(LinkKind.CENTRAL_BANK, label, url)
    for currency, label, url in (
        ("USD", "Réserve fédérale (États-Unis)", "https://www.federalreserve.gov/"),
        ("EUR", "Banque centrale européenne", "https://www.ecb.europa.eu/"),
        ("GBP", "Banque d'Angleterre", "https://www.bankofengland.co.uk/"),
        ("JPY", "Banque du Japon", "https://www.boj.or.jp/en/"),
        ("CHF", "Banque nationale suisse", "https://www.snb.ch/en/"),
        ("AUD", "Reserve Bank of Australia", "https://www.rba.gov.au/"),
        ("CAD", "Banque du Canada", "https://www.bankofcanada.ca/"),
        ("HKD", "Autorité monétaire de Hong Kong", "https://www.hkma.gov.hk/eng/"),
        ("TWD", "Banque centrale de Taïwan", "https://www.cbc.gov.tw/en/mp-2.html"),
        ("KRW", "Banque de Corée", "https://www.bok.or.kr/eng/main/main.do"),
        ("INR", "Reserve Bank of India", "https://www.rbi.org.in/"),
        ("BRL", "Banco Central do Brasil", "https://www.bcb.gov.br/en"),
        ("TND", "Banque centrale de Tunisie", "https://www.bct.gov.tn/"),
        ("NZD", "Reserve Bank of New Zealand", "https://www.rbnz.govt.nz/"),
        ("CNY", "Banque populaire de Chine", "https://www.pbc.gov.cn/en/3688006/index.html"),
        ("SEK", "Riksbank (Suède)", "https://www.riksbank.se/en-gb/"),
        ("NOK", "Norges Bank (Norvège)", "https://www.norges-bank.no/en/"),
        ("DKK", "Danmarks Nationalbank", "https://www.nationalbanken.dk/en"),
        ("PLN", "Narodowy Bank Polski", "https://nbp.pl/en/"),
        ("MXN", "Banco de México", "https://www.banxico.org.mx/"),
        ("ZAR", "South African Reserve Bank", "https://www.resbank.co.za/"),
        ("SGD", "Monetary Authority of Singapore", "https://www.mas.gov.sg/"),
        ("TRY", "Banque centrale de la République de Turquie", "https://www.tcmb.gov.tr/"),
        ("SAR", "Saudi Central Bank", "https://www.sama.gov.sa/en-US/"),
        ("AED", "Banque centrale des Émirats arabes unis", "https://www.centralbank.ae/en/"),
        ("MAD", "Bank Al-Maghrib (Maroc)", "https://www.bkam.ma/en"),
        ("DZD", "Banque d'Algérie", "https://www.bank-of-algeria.dz/"),
        ("LYD", "Banque centrale de Libye", "https://cbl.gov.ly/en/"),
    )
}

# Site de chaque place de cotation (les marchés de gré à gré n'en ont pas)
MARKET_SITES: dict[str, OfficialLink] = {
    code: OfficialLink(LinkKind.MARKET, label, url)
    for code, label, url in (
        ("NYSE", "New York Stock Exchange", "https://www.nyse.com/"),
        ("NASDAQ", "Nasdaq", "https://www.nasdaq.com/"),
        ("EURONEXT_PARIS", "Euronext Paris", "https://www.euronext.com/en/markets/paris"),
        (
            "EURONEXT_AMSTERDAM",
            "Euronext Amsterdam",
            "https://www.euronext.com/en/markets/amsterdam",
        ),
        ("XETRA", "Xetra (Deutsche Börse)", "https://www.xetra.com/"),
        (
            "SIX",
            "SIX Swiss Exchange",
            "https://www.six-group.com/en/products-services/the-swiss-stock-exchange.html",
        ),
        ("TSE", "Japan Exchange Group", "https://www.jpx.co.jp/english/"),
        ("HKEX", "Bourse de Hong Kong", "https://www.hkex.com.hk/"),
        ("TWSE", "Bourse de Taïwan", "https://www.twse.com.tw/en/"),
        ("KRX", "Korea Exchange", "https://global.krx.co.kr/"),
        ("NSE", "National Stock Exchange of India", "https://www.nseindia.com/"),
        ("SAO_PAULO", "B3 (São Paulo)", "https://www.b3.com.br/en_us/"),
        ("BVMT", "Bourse de Tunis", "https://tunis-stockexchange.com/"),
        ("CME_GLOBEX", "CME Group", "https://www.cmegroup.com/"),
        ("CBOT_GRAINS", "CME Group (CBOT)", "https://www.cmegroup.com/"),
        ("ICE_US_COFFEE", "ICE Futures U.S.", "https://www.ice.com/futures-us"),
        ("ICE_US_SUGAR", "ICE Futures U.S.", "https://www.ice.com/futures-us"),
        ("ICE_US_COCOA", "ICE Futures U.S.", "https://www.ice.com/futures-us"),
        ("ICE_US_COTTON", "ICE Futures U.S.", "https://www.ice.com/futures-us"),
        ("ICE_US_OJ", "ICE Futures U.S.", "https://www.ice.com/futures-us"),
        ("LSE", "London Stock Exchange", "https://www.londonstockexchange.com/"),
        ("BORSA_ITALIANA", "Euronext Milan (Borsa Italiana)", "https://www.borsaitaliana.it/"),
        ("BME", "Bolsas y Mercados Españoles", "https://www.bolsasymercados.es/"),
        ("EURONEXT_BRUSSELS", "Euronext Bruxelles", "https://www.euronext.com/en/markets/brussels"),
        ("NASDAQ_HELSINKI", "Nasdaq Nordic (Helsinki)", "https://www.nasdaqomxnordic.com/"),
        ("CBOE_BZX", "Cboe U.S. Equities", "https://www.cboe.com/us/equities/"),
    )
}


def _history(label: str, url: str) -> OfficialLink:
    return OfficialLink(LinkKind.HISTORY, label, url)


_EURONEXT_HISTORY = _history(
    "Euronext : cherchez l'instrument, onglet « Historical price »",
    "https://live.euronext.com/en/products/equities/list",
)
_CME_HISTORY = _history(
    "CME Group : données historiques (DataMine)",
    "https://www.cmegroup.com/market-data/datamine-historical-data.html",
)
_ICE_HISTORY = _history("ICE : rapports de marché", "https://www.ice.com/report-center")
_TUNIS_HISTORY = _history(
    "Bourse de Tunis : historique de la cote",
    "https://tunis-stockexchange.com/market-watch#historique",
)

# Page officielle où consulter l'historique, relevée le 05/11/2026 avec l'agent `Floorlight/0.1`
# et contrôlée chaque semaine comme les autres liens. Elle mène à la place : y chercher le symbole.
HISTORY_PAGES: dict[str, OfficialLink] = {
    "NYSE": _history("NYSE : données historiques", "https://www.nyse.com/market-data/historical"),
    "NASDAQ": _history(
        "Nasdaq : cours historiques",
        "https://www.nasdaq.com/market-activity/quotes/historical",
    ),
    "EURONEXT_PARIS": _EURONEXT_HISTORY,
    "EURONEXT_AMSTERDAM": _EURONEXT_HISTORY,
    "EURONEXT_BRUSSELS": _EURONEXT_HISTORY,
    "XETRA": _history(
        "Deutsche Börse : cherchez l'instrument, cours historiques",
        "https://live.deutsche-boerse.com/en",
    ),
    "SIX": _history(
        "SIX : recherche des actions, cours historiques",
        "https://www.six-group.com/en/market-data/shares/share-explorer.html",
    ),
    "TSE": _history(
        "Japan Exchange Group : statistiques des actions",
        "https://www.jpx.co.jp/english/markets/statistics-equities/index.html",
    ),
    "HKEX": _history(
        "Bourse de Hong Kong : cours des actions",
        "https://www.hkex.com.hk/Market-Data/Securities-Prices/Equities?sc_lang=en",
    ),
    "TWSE": _history(
        "Bourse de Taïwan : historique des séances",
        "https://www.twse.com.tw/en/trading/historical/stock-day.html",
    ),
    "KRX": _history(
        "Korea Exchange : données de marché",
        "https://data.krx.co.kr/contents/MDC/MAIN/main/index.cmd",
    ),
    "NSE": _history(
        "National Stock Exchange of India : historique par titre",
        "https://www.nseindia.com/report-detail/eq_security",
    ),
    "SAO_PAULO": _history(
        "B3 : données historiques",
        "https://www.b3.com.br/en_us/market-data-and-indices/data-services/market-data/"
        "historical-data/",
    ),
    "BVMT": _TUNIS_HISTORY,
    "BONDS_TND": _TUNIS_HISTORY,
    "CME_GLOBEX": _CME_HISTORY,
    "CBOT_GRAINS": _CME_HISTORY,
    "ICE_US_COFFEE": _ICE_HISTORY,
    "ICE_US_SUGAR": _ICE_HISTORY,
    "ICE_US_COCOA": _ICE_HISTORY,
    "ICE_US_COTTON": _ICE_HISTORY,
    "ICE_US_OJ": _ICE_HISTORY,
    "LSE": _history(
        "London Stock Exchange : recherche des cours",
        "https://www.londonstockexchange.com/en/price-explorer",
    ),
    "BORSA_ITALIANA": _history(
        "Borsa Italiana : cherchez l'instrument, données historiques",
        "https://www.borsaitaliana.it/borsa/azioni/listino-a-z.html",
    ),
    "BME": _history(
        "Bolsas y Mercados Españoles : données de marché",
        "https://www.bolsasymercados.es/en/bme-exchange.html",
    ),
    "NASDAQ_HELSINKI": _history(
        "Nasdaq Nordic : cherchez l'instrument, cours historiques",
        "https://www.nasdaq.com/european-market-activity/shares",
    ),
    "CBOE_BZX": _history(
        "Cboe : statistiques historiques",
        "https://www.cboe.com/markets/us/equities/market-statistics/historical-market-volume",
    ),
}
# Une obligation se lit sur la courbe qui donne son prix
CURVE_HISTORY_PAGES: dict[str, OfficialLink] = {
    "US_TREASURY": _history(
        "Trésor des États-Unis : taux publiés chaque jour",
        "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView"
        "?type=daily_treasury_yield_curve&field_tdr_date_value=2026",
    ),
    "ECB_YIELD_CURVE": _history(
        "BCE : courbes de taux de la zone euro",
        "https://www.ecb.europa.eu/stats/financial_markets_and_interest_rates/"
        "euro_area_yield_curves/html/index.en.html",
    ),
    "BUNDESBANK_YIELD_CURVE": _history(
        "Bundesbank : structure des taux",
        "https://www.bundesbank.de/en/statistics/money-and-capital-markets/"
        "interest-rates-and-yields/term-structure-of-interest-rates",
    ),
}
# Le cours d'une paire : celui de la banque centrale de sa devise, quand elle le publie
_TND_HISTORY = _history(
    "Banque centrale de Tunisie : cours moyens, avec les archives",
    "https://www.bct.gov.tn/bct/siteprod/cours.jsp",
)
_ECB_FX_HISTORY = _history(
    "BCE : cours de référence de l'euro",
    "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/"
    "html/index.en.html",
)
_FED_FX_HISTORY = _history(
    "Réserve fédérale : historique des cours de change",
    "https://www.federalreserve.gov/releases/h10/hist/",
)

# Le site de l'émetteur manque : pourquoi, à l'écran
_NO_TUNISIAN_TREASURY_PAGE = (
    "Le site du ministère des Finances tunisien présente un certificat de sécurité invalide : "
    "voici la Banque centrale de Tunisie et la Bourse de Tunis, où ces titres se négocient."
)
_NO_INSTRUMENT_PAGE = (
    "Aucun site propre à cet instrument n'est relevé : voici la page officielle de sa place de "
    "cotation."
)
TUNISIAN_TREASURY_BONDS = frozenset({"TN-2030", "TN-2033"})


def links_for(instrument: Instrument) -> list[OfficialLink]:
    """Les liens officiels d'un instrument, dans l'ordre de l'écran : émetteur, contrat ou
    indice, banques centrales d'une paire, place de cotation."""
    links = list(LINKS_BY_SYMBOL.get(instrument.symbol, ()))
    if not links:
        links.extend(_catalogue_links(instrument))
    if instrument.asset_class is AssetClass.FOREX:
        for currency_key in ("baseCurrency", "quoteCurrency"):
            bank = CENTRAL_BANKS.get(str(instrument.attributes.get(currency_key, "")))
            if bank is not None:
                links.append(bank)
    if instrument.symbol in TUNISIAN_TREASURY_BONDS:
        links.extend((CENTRAL_BANKS["TND"], MARKET_SITES["BVMT"]))
    site = MARKET_SITES.get(instrument.market_code) or _place_site(instrument)
    if site is not None:
        links.append(site)
    return links


def _place_site(instrument: Instrument) -> OfficialLink | None:
    """Le site d'une place du registre (ADR-043), d'après la liste ISO 10383."""
    website = instrument.attributes.get("placeWebsite")
    name = instrument.attributes.get("placeName")
    if not isinstance(website, str) or not website or not isinstance(name, str):
        return None
    return OfficialLink(LinkKind.MARKET, name, secure_website(website))


def link_note_for(instrument: Instrument, links: Sequence[OfficialLink]) -> str | None:
    """Pourquoi le site propre à l'instrument manque ; rien quand il y est."""
    if instrument.symbol in TUNISIAN_TREASURY_BONDS:
        return _NO_TUNISIAN_TREASURY_PAGE
    return _NO_INSTRUMENT_PAGE if all(link.kind is LinkKind.MARKET for link in links) else None


def history_page_for(instrument: Instrument) -> OfficialLink | None:
    """La page officielle où consulter l'historique, quand elle existe."""
    curve = CURVE_HISTORY_PAGES.get(str(instrument.attributes.get("officialCurve", "")))
    if curve is not None:
        return curve
    if instrument.asset_class is AssetClass.FOREX:
        currencies = {
            instrument.attributes.get("baseCurrency"),
            instrument.attributes.get("quoteCurrency"),
        }
        if "TND" in currencies:
            return _TND_HISTORY
        return _ECB_FX_HISTORY if "EUR" in currencies else _FED_FX_HISTORY
    return HISTORY_PAGES.get(instrument.market_code)


def secure_website(url: str) -> str:
    """Wikidata donne parfois `http://` ; le lien affiché et vérifié est toujours en `https://`."""
    return url.replace("http://", "https://", 1) if url.startswith("http://") else url


def _catalogue_links(instrument: Instrument) -> list[OfficialLink]:
    """Liens tirés du catalogue élargi (ADR-016) : le site officiel d'une société (Wikidata),
    l'agence de la dette du pays émetteur d'une obligation."""
    website = instrument.attributes.get("officialWebsite")
    if instrument.asset_class is AssetClass.EQUITY and isinstance(website, str) and website:
        return [OfficialLink(LinkKind.ISSUER, COMPANY_WEBSITE, secure_website(website))]
    agency = DEBT_AGENCIES.get(str(instrument.attributes.get("issuerCountry", "")))
    if instrument.asset_class is AssetClass.BOND and agency is not None:
        return [agency]
    return []


def all_links(instruments: Iterable[Instrument] = ()) -> list[OfficialLink]:
    """Toutes les adresses à vérifier, sans doublon : celles de ce fichier, et celles que le
    catalogue donne à ses instruments (sites officiels des sociétés)."""
    seen: dict[str, OfficialLink] = {}
    for links in LINKS_BY_SYMBOL.values():
        for link in links:
            seen.setdefault(link.url, link)
    fixed = (
        *CENTRAL_BANKS.values(),
        *MARKET_SITES.values(),
        *DEBT_AGENCIES.values(),
        *HISTORY_PAGES.values(),
        *CURVE_HISTORY_PAGES.values(),
        _TND_HISTORY,
        _ECB_FX_HISTORY,
        _FED_FX_HISTORY,
    )
    for link in fixed:
        seen.setdefault(link.url, link)
    for instrument in instruments:
        for link in _catalogue_links(instrument):
            seen.setdefault(link.url, link)
    return list(seen.values())
