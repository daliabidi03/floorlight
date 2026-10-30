"""Ce que la migration du catalogue élargi met en base (0026, ADR-016) : les tests le vérifient.

Un changement de catalogue (nouvelle migration) met ces chiffres à jour, ici seulement.
"""

COUNT_BY_CLASS = {"EQUITY": 956, "BOND": 31, "COMMODITY": 25, "FOREX": 44, "INDEX": 26}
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
