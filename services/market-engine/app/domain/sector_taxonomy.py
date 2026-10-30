"""Une seule classification sectorielle pour tout le catalogue (étape D, ADR-016 D3).

Chaque liste de constituants a son vocabulaire : GICS pour le S&P 500 et l'Euro Stoxx 50, ICB
pour le FTSE 100, secteurs « Prime Standard » pour le DAX, ceux de NSE Indices pour le NIFTY 50…
Le filtre « secteur » de l'écran Marchés a besoin d'un seul vocabulaire : les 11 secteurs GICS,
en français. Chaque vocabulaire source a sa table de correspondance ; une étiquette inconnue est
une erreur (jamais devinée).

Quand la source ne publie pas de secteur assez fin (Hang Seng : « Commerce & Industry » pour 59
sociétés ; TOPIX Core30 : aucun secteur), Floorlight classe la société d'après son activité
principale : `COMPANY_SECTORS`, signalé comme tel sur la fiche.
"""

from enum import StrEnum


class Sector(StrEnum):
    ENERGY = "ENERGY"
    MATERIALS = "MATERIALS"
    INDUSTRIALS = "INDUSTRIALS"
    CONSUMER_DISCRETIONARY = "CONSUMER_DISCRETIONARY"
    CONSUMER_STAPLES = "CONSUMER_STAPLES"
    HEALTH_CARE = "HEALTH_CARE"
    FINANCIALS = "FINANCIALS"
    INFORMATION_TECHNOLOGY = "INFORMATION_TECHNOLOGY"
    COMMUNICATION_SERVICES = "COMMUNICATION_SERVICES"
    UTILITIES = "UTILITIES"
    REAL_ESTATE = "REAL_ESTATE"


SECTOR_LABELS: dict[Sector, str] = {
    Sector.ENERGY: "Énergie",
    Sector.MATERIALS: "Matériaux",
    Sector.INDUSTRIALS: "Industrie",
    Sector.CONSUMER_DISCRETIONARY: "Consommation discrétionnaire",
    Sector.CONSUMER_STAPLES: "Consommation de base",
    Sector.HEALTH_CARE: "Santé",
    Sector.FINANCIALS: "Finance",
    Sector.INFORMATION_TECHNOLOGY: "Technologies de l'information",
    Sector.COMMUNICATION_SERVICES: "Services de communication",
    Sector.UTILITIES: "Services aux collectivités",
    Sector.REAL_ESTATE: "Immobilier",
}


class SectorScheme(StrEnum):
    """Vocabulaire sectoriel d'une liste de constituants."""

    GICS = "GICS"
    MORNINGSTAR = "MORNINGSTAR"
    PRIME_STANDARD = "PRIME_STANDARD"
    ICB = "ICB"
    SMI = "SMI"
    NSE = "NSE"
    HANG_SENG = "HANG_SENG"
    BVMT = "BVMT"
    FLOORLIGHT = "FLOORLIGHT"


S = Sector

GICS: dict[str, Sector] = {
    "Energy": S.ENERGY,
    "Materials": S.MATERIALS,
    "Industrials": S.INDUSTRIALS,
    "Consumer Discretionary": S.CONSUMER_DISCRETIONARY,
    "Consumer Staples": S.CONSUMER_STAPLES,
    "Health Care": S.HEALTH_CARE,
    "Financials": S.FINANCIALS,
    "Information Technology": S.INFORMATION_TECHNOLOGY,
    "Communication Services": S.COMMUNICATION_SERVICES,
    # Abréviation de la liste de l'Euro Stoxx 50
    "Communication": S.COMMUNICATION_SERVICES,
    "Utilities": S.UTILITIES,
    "Real Estate": S.REAL_ESTATE,
}

# Liste du CAC 40 : secteurs au sens de Morningstar
MORNINGSTAR: dict[str, Sector] = {
    "Energy": S.ENERGY,
    "Basic Materials": S.MATERIALS,
    "Industrials": S.INDUSTRIALS,
    "Consumer Cyclical": S.CONSUMER_DISCRETIONARY,
    "Consumer Services": S.CONSUMER_DISCRETIONARY,
    "Consumer Defensive": S.CONSUMER_STAPLES,
    "Healthcare": S.HEALTH_CARE,
    "Financial Services": S.FINANCIALS,
    "Technology": S.INFORMATION_TECHNOLOGY,
    "Communication Services": S.COMMUNICATION_SERVICES,
    "Utilities": S.UTILITIES,
    "Real Estate": S.REAL_ESTATE,
}

# Liste du DAX : secteurs « Prime Standard » de la Deutsche Börse
PRIME_STANDARD: dict[str, Sector] = {
    "Apparel": S.CONSUMER_DISCRETIONARY,
    "Automotive": S.CONSUMER_DISCRETIONARY,
    "E-Commerce": S.CONSUMER_DISCRETIONARY,
    "Consumer goods": S.CONSUMER_STAPLES,
    "Consumer Goods": S.CONSUMER_STAPLES,
    "Aerospace & Defence": S.INDUSTRIALS,
    "Logistics": S.INDUSTRIALS,
    "Mechanical Engineering": S.INDUSTRIALS,
    "Industrials": S.INDUSTRIALS,
    "Energy technology": S.INDUSTRIALS,
    # Distribution de produits chimiques (Brenntag) : négoce, classé dans l'industrie par GICS
    "Distribution": S.INDUSTRIALS,
    "Financial Services": S.FINANCIALS,
    "Insurance": S.FINANCIALS,
    "Chemicals": S.MATERIALS,
    "Construction Materials": S.MATERIALS,
    "Pharmaceuticals": S.HEALTH_CARE,
    "Healthcare": S.HEALTH_CARE,
    "Biotech": S.HEALTH_CARE,
    "Medical Equipment": S.HEALTH_CARE,
    "Telecommunication": S.COMMUNICATION_SERVICES,
    "Technology": S.INFORMATION_TECHNOLOGY,
    "Utilities": S.UTILITIES,
    "Real Estate": S.REAL_ESTATE,
}

# Liste du FTSE 100 : sous-secteurs ICB (Industry Classification Benchmark)
ICB: dict[str, Sector] = {
    "Non-Renewable Energy": S.ENERGY,
    "Oil, Gas and Coal": S.ENERGY,
    "Industrial Metals and Mining": S.MATERIALS,
    "Precious Metals and Mining": S.MATERIALS,
    "Chemicals": S.MATERIALS,
    "Construction and Materials": S.MATERIALS,
    "Aerospace and Defense": S.INDUSTRIALS,
    "General Industrials": S.INDUSTRIALS,
    "Industrial Support Services": S.INDUSTRIALS,
    "Industrial Engineering": S.INDUSTRIALS,
    "Industrial Transportation": S.INDUSTRIALS,
    "Waste and Disposal Services": S.INDUSTRIALS,
    "Household Goods and Home Construction": S.CONSUMER_DISCRETIONARY,
    "Personal Goods": S.CONSUMER_DISCRETIONARY,
    "Consumer Services": S.CONSUMER_DISCRETIONARY,
    "Travel and Leisure": S.CONSUMER_DISCRETIONARY,
    "Leisure Goods": S.CONSUMER_DISCRETIONARY,
    "Retailers": S.CONSUMER_DISCRETIONARY,
    "Automobiles and Parts": S.CONSUMER_DISCRETIONARY,
    "Food Producers": S.CONSUMER_STAPLES,
    "Beverages": S.CONSUMER_STAPLES,
    "Tobacco": S.CONSUMER_STAPLES,
    "Personal Care, Drug and Grocery Stores": S.CONSUMER_STAPLES,
    "Pharmaceuticals, Biotechnology and Marijuana Producers": S.HEALTH_CARE,
    "Medical Equipment and Services": S.HEALTH_CARE,
    "Health Care Providers": S.HEALTH_CARE,
    "Banks": S.FINANCIALS,
    "Investment Banking and Brokerage Services": S.FINANCIALS,
    "Closed End Investments": S.FINANCIALS,
    "Finance and Credit Services": S.FINANCIALS,
    "Life Insurance": S.FINANCIALS,
    "Non-life Insurance": S.FINANCIALS,
    "Software and Computer Services": S.INFORMATION_TECHNOLOGY,
    "Technology Hardware and Equipment": S.INFORMATION_TECHNOLOGY,
    "Electronic and Electrical Equipment": S.INFORMATION_TECHNOLOGY,
    "Telecommunications Equipment": S.INFORMATION_TECHNOLOGY,
    "Telecommunications Service Providers": S.COMMUNICATION_SERVICES,
    "Media": S.COMMUNICATION_SERVICES,
    "Electricity": S.UTILITIES,
    "Gas, Water and Multi-utilities": S.UTILITIES,
    "Real Estate Investment Trusts": S.REAL_ESTATE,
    "Real Estate Investment and Services": S.REAL_ESTATE,
}

# Liste du SMI : secteurs de la fiche de l'indice (SIX)
SMI: dict[str, Sector] = {
    "Financials": S.FINANCIALS,
    "Materials": S.MATERIALS,
    "Health care": S.HEALTH_CARE,
    "Healthcare": S.HEALTH_CARE,
    "Industrials": S.INDUSTRIALS,
    "Retail staples": S.CONSUMER_STAPLES,
    "Retail discretionary": S.CONSUMER_DISCRETIONARY,
    "Information technology": S.INFORMATION_TECHNOLOGY,
}

# Liste du NIFTY 50 : secteurs de NSE Indices
NSE: dict[str, Sector] = {
    "Oil, Gas & Consumable Fuels": S.ENERGY,
    "Metals & Mining": S.MATERIALS,
    "Construction Materials": S.MATERIALS,
    "Capital Goods": S.INDUSTRIALS,
    "Construction": S.INDUSTRIALS,
    # Ports et logistique (Adani Ports)
    "Services": S.INDUSTRIALS,
    "Automobile and Auto Components": S.CONSUMER_DISCRETIONARY,
    "Consumer Durables": S.CONSUMER_DISCRETIONARY,
    "Consumer Services": S.CONSUMER_DISCRETIONARY,
    "Fast Moving Consumer Goods": S.CONSUMER_STAPLES,
    "Healthcare": S.HEALTH_CARE,
    "Financial Services": S.FINANCIALS,
    "Information Technology": S.INFORMATION_TECHNOLOGY,
    "Telecommunication": S.COMMUNICATION_SERVICES,
    "Power": S.UTILITIES,
}

# Liste du Hang Seng : sous-indices ; « Commerce & Industry » est classé société par société
HANG_SENG: dict[str, Sector] = {
    "Finance": S.FINANCIALS,
    "Utilities": S.UTILITIES,
    "Properties": S.REAL_ESTATE,
}

# Composition du TUNINDEX : secteurs de la Bourse de Tunis
BVMT: dict[str, Sector] = {
    "Pétrole et gaz": S.ENERGY,
    "Chimie": S.MATERIALS,
    "Matières premières": S.MATERIALS,
    "Bâtiment et matériaux de construction": S.MATERIALS,
    "Biens et services industriels": S.INDUSTRIALS,
    "Automobiles et équipementiers": S.CONSUMER_DISCRETIONARY,
    "Distribution": S.CONSUMER_STAPLES,
    "Agroalimentaire et boissons": S.CONSUMER_STAPLES,
    "Produits ménagers et de soins personnels": S.CONSUMER_STAPLES,
    "Santé": S.HEALTH_CARE,
    "Banques": S.FINANCIALS,
    "Assurances": S.FINANCIALS,
    "Services financiers": S.FINANCIALS,
    "Finance": S.FINANCIALS,
    "Technologie": S.INFORMATION_TECHNOLOGY,
    "Télécommunications": S.COMMUNICATION_SERVICES,
}

SCHEMES: dict[SectorScheme, dict[str, Sector]] = {
    SectorScheme.GICS: GICS,
    SectorScheme.MORNINGSTAR: MORNINGSTAR,
    SectorScheme.PRIME_STANDARD: PRIME_STANDARD,
    SectorScheme.ICB: ICB,
    SectorScheme.SMI: SMI,
    SectorScheme.NSE: NSE,
    SectorScheme.HANG_SENG: HANG_SENG,
    SectorScheme.BVMT: BVMT,
}

# Sociétés classées par Floorlight d'après leur activité principale, faute de secteur publié par
# la source assez fin. Clé : symbole chez Yahoo Finance (unique d'une place à l'autre).
COMPANY_SECTORS: dict[str, Sector] = {
    # TOPIX Core30 (Tokyo) : la liste ne donne pas de secteur
    "2914.T": S.CONSUMER_STAPLES,
    "4063.T": S.MATERIALS,
    "4502.T": S.HEALTH_CARE,
    "5803.T": S.INDUSTRIALS,
    "6098.T": S.INDUSTRIALS,
    "6501.T": S.INDUSTRIALS,
    "6503.T": S.INDUSTRIALS,
    "6752.T": S.CONSUMER_DISCRETIONARY,
    "6758.T": S.CONSUMER_DISCRETIONARY,
    "6857.T": S.INFORMATION_TECHNOLOGY,
    "6861.T": S.INFORMATION_TECHNOLOGY,
    "6981.T": S.INFORMATION_TECHNOLOGY,
    "7011.T": S.INDUSTRIALS,
    "7203.T": S.CONSUMER_DISCRETIONARY,
    "7741.T": S.HEALTH_CARE,
    "7974.T": S.COMMUNICATION_SERVICES,
    "8001.T": S.INDUSTRIALS,
    "8031.T": S.INDUSTRIALS,
    "8035.T": S.INFORMATION_TECHNOLOGY,
    "8053.T": S.INDUSTRIALS,
    "8058.T": S.INDUSTRIALS,
    "8306.T": S.FINANCIALS,
    "8316.T": S.FINANCIALS,
    "8411.T": S.FINANCIALS,
    "8766.T": S.FINANCIALS,
    "9432.T": S.COMMUNICATION_SERVICES,
    "9433.T": S.COMMUNICATION_SERVICES,
    "9434.T": S.COMMUNICATION_SERVICES,
    "9983.T": S.CONSUMER_DISCRETIONARY,
    "9984.T": S.COMMUNICATION_SERVICES,
    # Hang Seng, sous-indice « Commerce & Industry »
    "0001.HK": S.INDUSTRIALS,
    "0027.HK": S.CONSUMER_DISCRETIONARY,
    "0066.HK": S.INDUSTRIALS,
    "0175.HK": S.CONSUMER_DISCRETIONARY,
    "0241.HK": S.CONSUMER_STAPLES,
    "0267.HK": S.INDUSTRIALS,
    "0285.HK": S.INFORMATION_TECHNOLOGY,
    "0288.HK": S.CONSUMER_STAPLES,
    "0291.HK": S.CONSUMER_STAPLES,
    "0300.HK": S.CONSUMER_DISCRETIONARY,
    "0316.HK": S.INDUSTRIALS,
    "0322.HK": S.CONSUMER_STAPLES,
    "0386.HK": S.ENERGY,
    "0669.HK": S.INDUSTRIALS,
    "0700.HK": S.COMMUNICATION_SERVICES,
    "0762.HK": S.COMMUNICATION_SERVICES,
    "0857.HK": S.ENERGY,
    "0868.HK": S.INDUSTRIALS,
    "0881.HK": S.CONSUMER_DISCRETIONARY,
    "0883.HK": S.ENERGY,
    "0941.HK": S.COMMUNICATION_SERVICES,
    "0968.HK": S.INFORMATION_TECHNOLOGY,
    "0981.HK": S.INFORMATION_TECHNOLOGY,
    "0992.HK": S.INFORMATION_TECHNOLOGY,
    "1024.HK": S.COMMUNICATION_SERVICES,
    "1044.HK": S.CONSUMER_STAPLES,
    "1088.HK": S.ENERGY,
    "1093.HK": S.HEALTH_CARE,
    "1099.HK": S.HEALTH_CARE,
    "1177.HK": S.HEALTH_CARE,
    "1211.HK": S.CONSUMER_DISCRETIONARY,
    "1378.HK": S.MATERIALS,
    "1810.HK": S.INFORMATION_TECHNOLOGY,
    "1876.HK": S.CONSUMER_STAPLES,
    "1928.HK": S.CONSUMER_DISCRETIONARY,
    "1929.HK": S.CONSUMER_DISCRETIONARY,
    "2015.HK": S.CONSUMER_DISCRETIONARY,
    "2020.HK": S.CONSUMER_DISCRETIONARY,
    "2057.HK": S.INDUSTRIALS,
    "2269.HK": S.HEALTH_CARE,
    "2313.HK": S.CONSUMER_DISCRETIONARY,
    "2319.HK": S.CONSUMER_STAPLES,
    "2331.HK": S.CONSUMER_DISCRETIONARY,
    "2359.HK": S.HEALTH_CARE,
    "2382.HK": S.INFORMATION_TECHNOLOGY,
    "2618.HK": S.INDUSTRIALS,
    "2899.HK": S.MATERIALS,
    "3690.HK": S.CONSUMER_DISCRETIONARY,
    "3692.HK": S.HEALTH_CARE,
    "6618.HK": S.CONSUMER_STAPLES,
    "6690.HK": S.CONSUMER_DISCRETIONARY,
    "6862.HK": S.CONSUMER_DISCRETIONARY,
    "9618.HK": S.CONSUMER_DISCRETIONARY,
    "9633.HK": S.CONSUMER_STAPLES,
    "9888.HK": S.COMMUNICATION_SERVICES,
    "9961.HK": S.CONSUMER_DISCRETIONARY,
    "9988.HK": S.CONSUMER_DISCRETIONARY,
    "9992.HK": S.CONSUMER_DISCRETIONARY,
    "9999.HK": S.COMMUNICATION_SERVICES,
    # Catalogue d'origine, hors des listes ci-dessus
    "2330.TW": S.INFORMATION_TECHNOLOGY,
    "005930.KS": S.INFORMATION_TECHNOLOGY,
    "PETR4.SA": S.ENERGY,
    "VALE3.SA": S.MATERIALS,
}


class UnknownSectorError(ValueError):
    """Étiquette de secteur absente de la table de son vocabulaire."""


def sector_of(scheme: SectorScheme, label: str) -> Sector:
    """Le secteur commun d'une étiquette source ; une étiquette inconnue est une erreur."""
    table = SCHEMES.get(scheme, {})
    sector = table.get(label.strip())
    if sector is None:
        raise UnknownSectorError(f"Secteur « {label} » inconnu du vocabulaire {scheme}.")
    return sector


def company_sector(yahoo_symbol: str) -> Sector:
    """Secteur attribué par Floorlight à une société que sa source ne classe pas finement."""
    sector = COMPANY_SECTORS.get(yahoo_symbol)
    if sector is None:
        raise UnknownSectorError(f"Aucun secteur attribué à {yahoo_symbol}.")
    return sector
