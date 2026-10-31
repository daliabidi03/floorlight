# ADR-020 — Jeux de données de l'IA et du Risk Lab (étape 4)

- **Statut :** accepté le 31/10/2026.
- **Exigences concernées :**
  - IA-PRD-01 à 04 (prédiction), IA-SNT-01 à 03 (sentiment) : Phase 7 ;
  - ST-BNK, ST-MDL, ST-SCN (stress testing bancaire) : Phase 8 ; ACT-01 à 04 (actuariat) : Phase 9 ;
  - CLAUDE.md §10 (référence simple, walk-forward, fuite d'information, jeux documentés), règle d'or 6 (honnêteté des données).
- **Liens :**
  - [ADR-007 D9](ADR-007-marches-et-donnees.md) : historique de marché de la plateforme ;
  - [ADR-010 D2 et D2 bis](ADR-010-sources-temps-reel.md) : conditions de Yahoo Finance et de la BCT ;
  - [ADR-014](ADR-014-donnees-officielles.md) : sources officielles réutilisables.

## Contexte

L'utilisateur demande, dans `data/`, les jeux réels les plus solides disponibles gratuitement :

- marchés : l'historique journalier le plus long possible (20 ans et plus) des instruments du catalogue, FRED, BCE ;
- sentiment : Financial PhraseBank, FiQA, Twitter Financial News Sentiment, un jeu en français sous licence ouverte s'il existe ;
- stress testing bancaire : FDIC, transparence de l'EBA, indicateurs de l'IFSB (banques islamiques), supervision de la BCT, rapports annuels des banques tunisiennes ;
- actuariat : freMTPL2, base CAS Loss Reserving (Schedule P).

Chaque jeu doit avoir un script de téléchargement (jamais les gros fichiers dans git), un README (source, licence, date, taille, colonnes, transformations) et des contrôles de qualité automatisés. Licence floue : le jeu est écarté, et la raison écrite.

## D1 — Un paquet du dépôt, lancé sur le poste

- **`libs/datasets`** (`floorlight-datasets`) : un module par jeu (`sources/`), qui dit sa source, sa licence, ses adresses, sa préparation et ses contrôles.
- **Deux temps** :
  - `download` : fichiers bruts dans `data/raw/<jeu>/`, chacun inscrit à `manifest.json` (adresse demandée, taille, empreinte SHA-256, date, source, licence) ;
  - `prepare` : tables Parquet et `quality-report.json` dans `data/processed/<jeu>/`, sans réseau ; code 1 si un contrôle bloquant échoue.
- **`task data:ml`** fait les deux ; `task data:ml:prepare` rejoue la préparation. Lancé avec uv sur le poste, comme `task links:check` : ai-service et risk-lab ne sont encore que des squelettes, et ces fichiers ne servent qu'à l'entraînement.
- **Rien n'est versionné** sauf les README (`.gitignore` : `data/raw/**`, `data/processed/**`).
- **Politesse** : en-tête `User-Agent` du projet, sans adresse personnelle ; nouvel essai espacé sur 429 et 5xx ; pause entre les requêtes de l'API de la FDIC.
- **Révision figée** quand la source le permet : l'archive de Financial PhraseBank est prise à un commit précis de Hugging Face, et son empreinte est vérifiée.

## D2 — Jeux retenus

| Jeu | Dossier (`data/raw/…`) | Source | Licence ou conditions | Période |
|---|---|---|---|---|
| Taux du Trésor américain à maturité constante | `ai/markets/fed-h15` | Réserve fédérale, H.15 | domaine public | 1962 → aujourd'hui, 11 maturités |
| Taux de change de référence | `ai/markets/ecb-exr` | BCE, série EXR | réutilisation libre, « Source: ECB statistics » | 1999 → aujourd'hui, 44 devises contre l'euro, dont 29 encore cotées |
| Financial PhraseBank v1.0 | `ai/sentiment/financial-phrasebank` | Malo et al. (2013) | CC BY-NC-SA 3.0 | 4 840 phrases |
| Banques américaines, données trimestrielles, faillites | `risk-lab/banking/fdic` | FDIC, BankFind Suite | domaine public | 2000 → dernier trimestre publié ; faillites depuis 1934 |
| Transparence 2025 et test de résistance 2025 | `risk-lab/banking/eba-2025` | Autorité bancaire européenne | réutilisation avec mention de la source | 09/2024 → 06/2025 ; scénarios jusqu'en 2027 |
| Rapports de supervision bancaire | `risk-lab/banking/bct-supervision` | Banque centrale de Tunisie | usage personnel, source citée | 2011 → 2024 |
| freMTPL2 (fréquence et coût des sinistres) | `risk-lab/actuarial/fremtpl2` | Dutang et Charpentier, CASdatasets ; copie OpenML | CC0 selon OpenML ; paquet d'origine sous GPL (≥ 2) | un an, 678 013 contrats |
| Base CAS Loss Reserving (Schedule P) | `risk-lab/actuarial/cas-schedule-p` | Casualty Actuarial Society, compilé par S&P | recherche personnelle non commerciale, aucune IA générative | survenances 1998 → 2007, 6 branches |

- **FDIC** : 16 champs choisis pour le stress testing (bilan, dépôts, prêts, fonds propres, résultat, ROA, ROE, ratios de levier et de solvabilité, prêts non performants, pertes nettes, provisions, coefficient d'exploitation), un fichier par trimestre, paginé par numéro FDIC.
- **EBA** : les tables « autres » (bilan, résultat, fonds propres, levier) et « risque de marché ». Les tables du risque de crédit (123 Mo) et des expositions souveraines (91 Mo) ne sont pas prises : elles n'apportent rien aux modèles prévus.
- **BCT** : les rapports sont des PDF. Leurs tableaux (indicateurs du secteur, banques conventionnelles et islamiques) seront relevés en Phase 8, chaque chiffre avec sa page.

## D3 — Écartés ou non disponibles, et pourquoi

| Demandé | Décision | Raison |
|---|---|---|
| **FRED** | écarté | Ses conditions interdisent d'entraîner un modèle sur ses données et de les stocker. Remplacé par les publications d'origine, réutilisables : H.15 de la Réserve fédérale, EXR de la BCE. |
| **Historique long des actions et des matières premières du catalogue** | non disponible sous licence ouverte | Yahoo Finance, seule source gratuite pour tout le catalogue, interdit la collecte automatisée sans accord (accepté seulement pour l'affichage local, ADR-010 D2). Le CME, d'où viennent les contrats à terme, interdit l'usage de ses données pour l'apprentissage automatique. L'historique local existant (depuis 2007, ADR-007 D9) n'est donc pas étendu ici. |
| Prix au comptant de l'EIA (pétrole, gaz) | écarté | Licence floue : l'EIA les reprend de Refinitiv, dont les conditions ne sont pas publiées. |
| Pink Sheet de la Banque mondiale (matières premières, mensuel) | écarté | Licence floue : la page de téléchargement ne dit pas la licence, et la fiche du catalogue de données n'a pas pu être lue (quota de l'API). |
| **FiQA** (sentiment) | non disponible | Liens d'origine morts, aucune licence publiée. |
| **Twitter Financial News Sentiment** | écarté | Le texte des tweets relève des conditions de X, qui en limitent la reprise. |
| **Jeu de sentiment en français** | non disponible | Aucun sous licence ouverte. `FrancophonIA/french_financial_news` : articles collectés sur des sites de presse, sans licence. Proposition à décider en Phase 7 : traduire Financial PhraseBank (CC BY-NC-SA permet l'adaptation, partagée sous la même licence). |
| **Indicateurs prudentiels de l'IFSB** (PSIFI) | non disponible | Conditions de réutilisation introuvables ; le site refuse les téléchargements automatisés (403). Les banques islamiques tunisiennes restent couvertes par les rapports de la BCT. |
| **Rapports annuels des banques tunisiennes** | écarté | Aucune licence explicite sur les sites des banques. Les chiffres du secteur viennent des rapports de la BCT. |

## D4 — Contrôles de qualité

- **Bloquant** : le jeu ne doit pas servir tel quel. **Signalé** : écart connu de la source, gardé visible et documenté.
- **Familles** :
  - valeurs manquantes, avec la part admise ;
  - doublons de la clé (une série et un jour, une banque et un trimestre, un contrat…) ;
  - dates lisibles, bornées, croissantes dans chaque série, **jamais après le jour de la préparation** ;
  - **unités** : lues dans l'en-tête quand la source les écrit (H.15, BCE), sinon vérifiées par un ordre de grandeur connu (plus grand bilan bancaire en milliers de dollars pour la FDIC, en millions d'euros pour l'EBA ; plus grosses primes automobiles en milliers de dollars pour la CAS) ;
  - plages de valeurs, étiquettes permises, nombre de lignes annoncé ;
  - règles propres au jeu : trimestres complets (lignes reçues = lignes annoncées par l'API), triangles complets, année de développement cohérente, sinistre relié à son contrat.
- **Défauts de la source retirés et comptés, jamais corrigés en silence** : phrases répétées ou à deux étiquettes de Financial PhraseBank. Les autres (expositions de plus d'un an et sinistres sans contrat de freMTPL2, montants négatifs de la CAS) restent dans la table, signalés.
- Les résultats sont dans `quality-report.json` et résumés dans le README de chaque jeu.

## D5 — Ce que ces données ne garantissent pas (à reprendre en Phases 7 et 8)

- **Données révisées** : la FDIC et l'EBA publient la dernière version des chiffres, pas celle connue à l'époque. Un modèle de prévision les découpera dans le temps (walk-forward) en sachant que ce ne sont pas des données « telles que connues à la date ».
- **Projections** : les périodes 2025 à 2027 du test de résistance de l'EBA sont des résultats de scénario, pas des observations.
- **Référence simple d'abord** (CLAUDE.md §10) : naïf, buy & hold, régression linéaire ou Chain Ladder avant tout modèle complexe ; erreurs affichées honnêtement.

## Écartés

- **Télécharger dans les conteneurs des services** : ces fichiers ne servent qu'à l'entraînement, et les services Python de l'IA ne sont encore que des squelettes. Le paquet est lancé sur le poste, sans droits root ni dossier monté.
- **Versionner les tables préparées** : interdit par CLAUDE.md §10 (pas de gros fichiers dans git) ; chaque poste les reconstruit en une commande.

## Conséquences

- **Avant toute mise en ligne** : demander l'accord de la BCT (rapports de supervision) et de la CAS (Schedule P), ou ne garder que les jeux du domaine public et sous licence ouverte. Même réserve que pour Yahoo et la BCT en mode Réel différé (ADR-010 D2 bis).
- **Décision à prendre avec l'utilisateur avant la Phase 7** : entraîner ou non des modèles de prix sur l'historique local de Yahoo Finance (actions, matières premières), au vu de ses conditions et de celles du CME.
- Financial PhraseBank (CC BY-NC-SA) : un modèle entraîné dessus reste non commercial ; son écran citera les auteurs.
