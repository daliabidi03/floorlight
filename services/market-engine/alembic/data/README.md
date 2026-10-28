# Données des migrations du moteur de marché

## `calendriers_des_places_2026_2027.json`

Jours fermés et séances écourtées de chaque place de cotation, pour 2026 et 2027 (jours ouvrés seulement). Lu une seule fois par la migration `0014_catalogue_elargi.py`, qui les range dans `markets.schedule` (`closedDates`, `earlyCloses`, `calendarSource`, `calendarUntil`).

| Places | Source | Licence | Relevé le | Couverture |
|---|---|---|---|---|
| NYSE, Nasdaq, Euronext Paris et Amsterdam, Xetra, SIX, Tokyo, Hong Kong, Taïwan, Corée, B3, bons du Trésor US et emprunts de la zone euro | bibliothèque `exchange_calendars` 4.13.2 (calendriers XNYS, XNAS, XPAR, XAMS, XETR, XSWX, XTKS, XHKG, XTAI, XKRX, BVMF) | Apache-2.0 | 28/10/2026 | jusqu'au 31/12/2027 |
| NSE (Inde) | `exchange_calendars`, calendrier XBOM (jours fériés communs à la BSE et à la NSE) | Apache-2.0 | 28/10/2026 | jusqu'au 31/12/2026 (2027 pas encore publié par la source) |
| CME Globex, céréales du CBOT | `exchange_calendars`, calendrier CMES (contrats actions du CME), appliqué aux matières premières | Apache-2.0 | 28/10/2026 | jusqu'au 31/12/2027 |
| Café et sucre d'ICE Futures U.S. | `exchange_calendars`, calendrier IEPA | Apache-2.0 | 28/10/2026 | jusqu'au 31/12/2027 |
| Bourse de Tunis, bons du Trésor tunisiens | page « Jours fériés » de la Bourse de Tunis (tunis-stockexchange.com) | information publique, citée | 28/10/2026 | 2026 seulement (2027 pas encore publié) |

**Transformations :** pour chaque calendrier, jours ouvrés (lundi-vendredi) moins les séances de la bibliothèque = jours fermés ; clôtures anticipées converties en heure locale de la place (« 13:00 »). Pour Tunis, les jours fériés de 2026 qui tombent en semaine. Aucune donnée inventée : une place sans calendrier publié (Forex) n'en a pas.

**Renouvellement :** chaque année, régénérer le fichier de l'année suivante avec la même méthode, dans une nouvelle migration.
