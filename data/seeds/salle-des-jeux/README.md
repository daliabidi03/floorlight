# Salle des jeux : chapitres, niveaux et scénarios nouveaux

`construire_salle_des_jeux.py` produit `services/market-engine/alembic/data/salle_des_jeux.json`, lu par la migration 0048 de market-engine (EXT-37 à EXT-41, ADR-047) : 5 chapitres, 20 niveaux et 15 scénarios nouveaux, ajoutés après ceux de l'Académie.

```sh
python3 construire_salle_des_jeux.py ../../../services/market-engine/alembic/data/salle_des_jeux.json
```

## Trois natures, toujours affichées

| Nature | Étiquette | Scénarios | Données |
|---|---|---|---|
| Fictif | « Fictif » | marché tranquille, rumeur, étude de marché, bulle de Nuvola, panique bancaire, contagion, choc de taux de Valmont, tempête parfaite | Inventées : entreprises (Brasserie Lumen, Nuvola…), pays (Valmont, Orientie) et chiffres. Aucun nom réel. |
| Simulé | « Simulé » | krach éclair 2010, bulle Internet 2000, LTCM 1998, crise asiatique 1997, lundi noir 1987, jeudi noir 1929 | Calibrées sur les chiffres cités dans chaque scénario, avec leur source ; les autres mouvements sont des ordres de grandeur arrondis, dits comme tels. |
| Réel | « Historique réel » | dette de la zone euro 2011 (nouveau), et la crise de 2008, le Covid 2020 et la hausse des taux de 2022 (Académie, ADR-040 D7) | Les vrais cours de clôture de l'historique de Floorlight (Yahoo Finance, ADR-016), lus au moment de jouer. Les mouvements par phase de 2011 ont été mesurés sur ces cours le 08/11/2026 ; ils ne servent qu'aux coûts d'exécution. |

Les crises d'avant 2007 sont simulées : l'historique de la plateforme commence en 2007.

## Sources des crises simulées

- **Krach éclair du 06/05/2010 :** CFTC et SEC, « Findings regarding the market events of May 6, 2010 », 30/09/2010.
- **Bulle Internet :** Nasdaq, plus haut du Nasdaq Composite (5 048,62 le 10/03/2000) et clôture du 14/04/2000 (3 321,29).
- **LTCM, 1998 :** Federal Reserve History, « Near Failure of Long-Term Capital Management » ; S&P 500 du 17/07/1998 et du 08/10/1998.
- **Crise asiatique, 1997 :** Federal Reserve History, « Asian Financial Crisis » ; Hang Seng du 20 au 23/10/1997, Dow Jones du 27/10/1997.
- **Lundi noir, 1987 :** SEC, « The October 1987 Market Break », 1988 ; Federal Reserve History.
- **Jeudi noir, 1929 :** Federal Reserve History, « Stock Market Crash of 1929 ».

Ces pages sont publiques ; seuls des chiffres en sont repris, avec leur date. Relevé le 08/11/2026.

## Contrôles

- Chaque scénario est relu par `scenario_from_json` (règles de l'Académie) avant l'écriture du fichier.
- `test_scenarios_integration.py` vérifie que les scénarios sont jouables, dans l'ordre du fichier ; `test_game_room_integration.py` vérifie les chapitres, les niveaux, leur nature et les places des crises réelles.
