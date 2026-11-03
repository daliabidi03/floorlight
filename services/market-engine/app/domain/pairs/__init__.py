"""Trading de paires (FOR-04 ; ADR-024 D4).

- `model.py` : les règles (seuils d'entrée, de sortie et d'arrêt) et le modèle de la paire, estimé
  sur la seule période de formation (bêta, moyenne et écart-type de l'écart) ;
- `engine.py` : la simulation jour par jour, sur deux jambes, avec le modèle d'exécution unique ;
  et la référence, l'achat-conservation des deux instruments.
"""
