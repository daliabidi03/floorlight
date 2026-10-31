"""Backtesting sans biais d'anticipation (ANA-03, ANA-04, ANA-05 ; ADR-021).

- `past.py` : une série vue depuis un jour donné, qui refuse toute lecture du futur ;
- `rules.py` : une stratégie = des conditions d'entrée et de sortie sur des indicateurs ;
- `library.py` : les stratégies de la bibliothèque, écrites avec ces mêmes règles ;
- `engine.py` : la simulation jour par jour, avec le modèle d'exécution unique ;
- `metrics.py` : rendement, volatilité, Sharpe, drawdown maximal, transactions, frais.
"""
