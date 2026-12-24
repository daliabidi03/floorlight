"""Ce que la migration du catalogue élargi met en base (0026, ADR-016) : les tests le vérifient.

Un changement de catalogue (nouvelle migration) met ces chiffres à jour, ici seulement.
"""

# 23 indices principaux ajoutés par la migration 0046 (ADR-043), 26 auparavant
COUNT_BY_CLASS = {"EQUITY": 964, "BOND": 31, "COMMODITY": 25, "FOREX": 44, "INDEX": 49}
CATALOGUE_SIZE = sum(COUNT_BY_CLASS.values())
# Places à l'écran, par région (migration 0026, MARKET_ORDER)
MARKET_CODES = [
    "NYSE",
    "NASDAQ",
    "CBOE_BZX",
    "EURONEXT_PARIS",
    "EURONEXT_AMSTERDAM",
    "EURONEXT_BRUSSELS",
    "XETRA",
    "BORSA_ITALIANA",
    "BME",
    "LSE",
    "SIX",
    "NASDAQ_HELSINKI",
    "TSE",
    "HKEX",
    "TWSE",
    "KRX",
    "NSE",
    "SAO_PAULO",
    "BVMT",
    "CME_GLOBEX",
    "CBOT_GRAINS",
    "ICE_US_COFFEE",
    "ICE_US_SUGAR",
    "ICE_US_COCOA",
    "ICE_US_COTTON",
    "ICE_US_OJ",
    "FOREX",
    "BONDS_US",
    "BONDS_EUR",
    "BONDS_TND",
]
# Places du registre dont les horaires sont connus (migration 0046, ADR-043), dans son ordre
WORLD_PLACE_CODES = [
    "AIXK", "XASX", "XBDA", "XSTU", "XMEX", "XBUE", "XIST", "XKLS", "XIDX", "XJSE", "XLUX",
    "XNZE", "XBOG", "XSGO", "XLIM", "XKAR", "XPHS", "XSAU", "XSHG", "XSHE", "XSES", "XBKK",
    "XTSE", "XWAR", "XMEM", "XLIS", "XDUB", "XOSL", "XWBO", "XPRA", "XBUD", "XSTO", "XCSE",
    "XICE", "XRIS", "XLIT", "XTAL", "XLJU", "XZAG", "XBRA", "MISX",
]  # fmt: skip
# Celles dont l'indice principal est coté par Yahoo Finance, et devient un instrument
WORLD_PLACES_WITH_INDEX = [
    "XASX", "XMEX", "XIST", "XKLS", "XIDX", "XJSE", "XNZE", "XPHS", "XSAU", "XSHG", "XSHE",
    "XSES", "XBKK", "XTSE", "XWAR", "XLIS", "XDUB", "XOSL", "XWBO", "XBUD", "XSTO", "XCSE",
]  # fmt: skip
CATALOGUE_MARKET_CODES = MARKET_CODES[:]
MARKET_CODES = [*CATALOGUE_MARKET_CODES, *WORLD_PLACE_CODES]
# Places qui portent au moins un instrument : celles du catalogue, et celles d'un indice importé
MARKETS_WITH_INSTRUMENTS = {*CATALOGUE_MARKET_CODES, *WORLD_PLACES_WITH_INDEX}
