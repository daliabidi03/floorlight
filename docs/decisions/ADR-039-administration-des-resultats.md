# ADR-039 — Résultats des simulations et revue de l'audit

- **Statut :** accepté le 06/11/2026 (autonomie de phase, CLAUDE.md §14).
- **Exigences concernées :** ADM-07, ADM-08, ADM-12, NFR-05, SEC-07.
- **Liens :** ADR-002, ADR-007 D12, ADR-032.

## D1 — Chaque service lit ses résultats, l'écran les réunit

| Option | Pour | Contre |
|---|---|---|
| **Une route par service, réunies par l'écran (retenue)** | une panne ne cache que son module ; aucune jointure entre schémas (CLAUDE.md §5) ; pas de nouvel appel interne | trois requêtes |
| Un agrégateur dans `core-api` | une seule requête | ajoute une dépendance synchrone vers trois services, pour un écran d'administration ; tout tombe si l'un tarde sans précautions |
| Table commune de résultats | tri et pagination simples | casse la propriété des données : chaque service garde son schéma |

Chaque service expose `GET .../admin/results`, avec la permission `results:read` : les 200 résultats les plus récents, cherchables par nom. L'écran les trie par date et dit quel module manque si un service ne répond pas.

**Le pseudonyme de l'auteur vient de `core-api`** (`POST /api/v1/admin/result-owners`), seul à connaître les comptes. Un `POST`, car une adresse ne contiendrait pas 600 identifiants.

**Un résultat ne se crée ni ne se modifie, et ne s'archive pas.** L'exigence ADM parle d'un écran « liste, recherche, création, modification, archivage » ; pour ADM-08, seuls la liste, la recherche, le filtre et l'export ont du sens : un résultat est une trace figée, à son auteur. L'administration voit qu'il existe, quand et par qui, pas son contenu.

## D2 — ADM-07 : les tarifs restent à leur auteur

Les modèles gérés par l'administrateur sont ceux **de la plateforme** : tendance, score d'actifs, sentiment, agent, comparaison du stress testing, avec versions, mesures, activation et réentraînement dans `/admin/ai-models`. Un tarif ou un modèle de sinistralité appartient à l'analyste qui l'a entraîné : il n'y a rien à activer pour les autres. Ils figurent dans les résultats (D1).

## D3 — Revue de l'audit : une action manquait

Le plan demande de vérifier que chaque action d'administration est auditée. Chaque route d'écriture sous une permission de gestion a été relue.

| Module | Écritures relues | Audit |
|---|---|---|
| Utilisateurs, rôles | invitation, rôles, statut, déverrouillage, 2FA | ✅ |
| Contenus pédagogiques | leçons, quiz, exercices, parcours | ✅ |
| Concours | création, modification, archivage | ✅ |
| Journal d'audit | vérification, export | ✅ |
| Données de marché | instruments, statut, sources, mises à jour, flux d'actualités | ✅ |
| Paramètres de simulation | réglages du moteur, coûts d'exécution, modèles, courbes | ✅ |
| Scénarios de marché et de stress, seuils | création, modification, archivage, réactivation | ✅ |
| Modèles d'IA | entraînement et activation (tendance, score d'actifs) | ✅ |
| Données d'IA | écarter, reprendre un jeu | ✅ |
| **Analyse du sentiment** | **`POST /sentiment/analyses`** | **❌, corrigé : `AI_ANALYSIS_STARTED`** |

**Le manque :** lancer une analyse du sentiment est réservé à `ai_model:manage`, mais n'écrivait rien au journal. Corrigé, avec un test d'intégration.

**Hors du périmètre :** les actions d'un utilisateur sur ses propres données (un backtest, un tarif, un produit, un entraînement de l'agent) ne sont pas des actions d'administration.

**Limite :** cette revue a été faite à la main. Le garde `infra/ci/test_audit_actions.py` vérifie qu'une action déclarée est acceptée par `core-api`, pas qu'une route d'écriture en déclare une.
