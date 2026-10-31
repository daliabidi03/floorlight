# Banque centrale de Tunisie — rapports annuels de supervision bancaire

| | |
|---|---|
| **Source** | Banque centrale de Tunisie, *Rapport annuel sur la supervision bancaire*, `bct.gov.tn/bct/siteprod/documents/sup_bc_fr_<année>.pdf` |
| **Conditions** | usage personnel, source citée exactement (conditions du site de la BCT) : **gardés sur le poste, jamais redistribués** ; accord à demander avant toute mise en ligne (ADR-020) |
| **Récupération** | 31/10/2026, `task data:ml` ; taille et empreinte SHA-256 dans `manifest.json` |
| **Fichiers bruts** | `rapport-supervision-<année>.pdf`, 2011 à 2024, 14 rapports, 35 Mo. Le rapport 2025 n'est pas encore publié (réponse 404, tolérée pour la dernière année seulement) |
| **Table préparée** | `reports.parquet` : année, fichier, taille |

Les rapports décrivent le secteur bancaire tunisien : banques résidentes, dont les **banques islamiques** (ADR-003), solvabilité, qualité des actifs (créances classées, provisions), rentabilité, liquidité.

## Transformations

Aucune pour l'instant. En Phase 8, les tableaux utiles (indicateurs du secteur, banques conventionnelles et islamiques) seront relevés dans un fichier de données, **chaque chiffre avec l'année et la page du rapport**.

## Contrôles de qualité (31/10/2026)

| Contrôle | Gravité | Résultat |
|---|---|---|
| Chaque fichier est un PDF (signature `%PDF-`) | bloquant | ✅ 14 sur 14 |
| Taille d'un rapport complet (plus de 500 Ko) | bloquant | ✅ de 1,4 à 3,9 Mo |
| Années consécutives depuis 2011 | bloquant | ✅ 2011 → 2024 |
