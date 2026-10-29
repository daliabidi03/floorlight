"""Liens officiels de chaque instrument (étape 3e, ADR-014 D7) : relations investisseurs de la
société, agence de la dette de l'émetteur, spécifications du contrat à terme, fournisseur de
l'indice, banques centrales des deux devises, site de la place de cotation.

Chaque adresse a été relevée le 29/10/2026 avec l'agent `Floorlight/0.1`. Certains sites refusent
les robots (Cloudflare, Akamai) : leur lien reste donné, car c'est la page officielle, mais
l'écran dit qu'il n'a pas pu être vérifié automatiquement (table `link_checks`).
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.instrument import AssetClass, Instrument


class LinkKind(StrEnum):
    ISSUER = "ISSUER"  # relations investisseurs, agence de la dette
    CONTRACT = "CONTRACT"  # spécifications du contrat à terme
    INDEX_PROVIDER = "INDEX_PROVIDER"
    CENTRAL_BANK = "CENTRAL_BANK"
    MARKET = "MARKET"  # place de cotation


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
    # Indices : le fournisseur de chacun
    "SPX": _index(
        "S&P Dow Jones Indices : S&P 500",
        "https://www.spglobal.com/spdji/en/indices/equity/sp-500/",
    ),
    "SX5E": _index("STOXX : EURO STOXX 50", "https://stoxx.com/index/sx5e/"),
    "TUNINDEX": _index(
        "Bourse de Tunis : guide des indices", "https://tunis-stockexchange.com/guide-indices"
    ),
}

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
    )
}


# Instruments sans aucun lien officiel vérifié : la raison, à l'écran
NO_OFFICIAL_LINK = {
    "TN-2033": (
        "Le site du ministère des Finances tunisien présente un certificat de sécurité invalide, "
        "et aucune page officielle des bons du Trésor assimilables n'a été trouvée."
    ),
}


def links_for(instrument: Instrument) -> list[OfficialLink]:
    """Les liens officiels d'un instrument, dans l'ordre de l'écran : émetteur, contrat ou
    indice, banques centrales d'une paire, place de cotation."""
    links = list(LINKS_BY_SYMBOL.get(instrument.symbol, ()))
    if instrument.asset_class is AssetClass.FOREX:
        for currency_key in ("baseCurrency", "quoteCurrency"):
            bank = CENTRAL_BANKS.get(str(instrument.attributes.get(currency_key, "")))
            if bank is not None:
                links.append(bank)
    site = MARKET_SITES.get(instrument.market_code)
    if site is not None:
        links.append(site)
    return links


def all_links() -> list[OfficialLink]:
    """Toutes les adresses à vérifier, sans doublon."""
    seen: dict[str, OfficialLink] = {}
    for links in LINKS_BY_SYMBOL.values():
        for link in links:
            seen.setdefault(link.url, link)
    for link in (*CENTRAL_BANKS.values(), *MARKET_SITES.values()):
        seen.setdefault(link.url, link)
    return list(seen.values())
