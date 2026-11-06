"""Paramètres de départ des instruments du catalogue (`task data:catalogue`, ADR-035).

Ordres de grandeur du catalogue (migration 0003), réglables ensuite (ADM-06). Ils servent au mode
Simulé : un instrument n'entre que par l'import du catalogue, avec ses sources.
"""

EQUITY_START = {
    "drift": 0.06,
    "volatility": 0.25,
    "jumpIntensity": 0.5,
    "jumpMean": -0.04,
    "jumpVolatility": 0.06,
}
COMMODITY_MEAN_REVERSION = 1.0
FOREX_START = {"drift": 0.0, "volatility": 0.08}
# Un indice diversifié bouge moins qu'une action seule, mais connaît aussi les krachs
INDEX_START = {
    "drift": 0.06,
    "volatility": 0.18,
    "jumpIntensity": 0.3,
    "jumpMean": -0.05,
    "jumpVolatility": 0.05,
}
