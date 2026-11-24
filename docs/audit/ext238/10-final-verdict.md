# 10 — Verdict final

Audit EXT-238 · commit `732163e6` · plateforme réelle, 24/11/2026.

## 1. État réel de la plateforme

Floorlight tient ses promesses fonctionnelles : chaque écran du périmètre existe, chaque workflow de la mission va jusqu'au bout sur la vraie pile (navigateur, gateway, quatre services, base), les chiffres financiers recalculés à la main sont exacts, l'accès est contrôlé par le serveur, l'IA est consultative et dit ses limites, l'interface est propre à toutes les largeurs.

Ce qui manque n'est pas une fonctionnalité : c'est la **garantie de provenance** de quelques chiffres (exécutions, volumes, une obligation), la **préparation d'exploitation** (secrets, réseau, CI) et la **préparation de la démonstration** (comptes de démonstration vides ou marqués par les tests).

## 2. Risques bloquants

| Risque | Pourquoi il bloque | Anomalie |
|---|---|---|
| Des chiffres « Réel différé » viennent d'un rejeu | Contredit la règle d'or 19 sur les comptes montrés au jury ; peut se reproduire à chaque changement de mode | AUD-01, AUD-04 |
| Mot de passe de l'administrateur de démonstration connu et interface ouverte sur le réseau | Prise de contrôle possible pendant une démonstration sur un Wi-Fi partagé | AUD-02 |
| Volumes faux sur Marchés et sur la fiche d'un titre | Un élève apprend une fausse lecture du volume ; contradiction visible à l'écran | AUD-03 |
| Vérification de fin de PR incomplète | `main` est rouge au typecheck depuis 4 jours sans que personne le voie | AUD-06, AUD-07 |

## 3. Pages prêtes ou non

- **Prêtes (30)** : `/markets/places/:mic`, `/academy`, `/academy/lessons/:slug`, `/academy/evaluations/:level`, `/academy/progress`, `/academy/scenarios`, `/academy/scenarios/runs/:runId`, `/academy/advanced-strategies`, `/arena`, `/arena/competitions/:competitionId`, `/academy/learners`, `/academy/learners/:userId`, `/stress-testing/results/:runId`, `/stress-testing/scenarios-and-thresholds`, `/admin/role-preview`, `/admin/learning-content`, `/admin/learning-content/new-lesson`, `/admin/learning-content/lessons/:slug`, `/admin/ai-data`, `/admin/ai-models`, `/admin/market-scenarios`, `/admin/players`, `/admin/announcements`, `/admin/results`, `/admin/supervision`, `/admin/audit-log`, `/notifications`, `/profile`, `/login`, `/register`.
- **Prêtes avec une réserve mineure (6)** : /markets/places (P3 (AUD-27)), /game-room (P3 (AUD-10)), /game-room/runs/:gameRunId (Non vérifiable (capture)), /actuarial (P3 (AUD-10)), /admin/users (P3 (AUD-10)), /admin/market-data (P3 (AUD-29)).
- **Pas prêtes tant que l'anomalie n'est pas corrigée (16)** : /dashboard (P0 (via AUD-01)), /markets (P1 (AUD-03)), /markets/:symbol (P1 (AUD-03)), /trade (P0 (via AUD-01)), /portfolios (P0 (via AUD-01)), /portfolios/:portfolioId (P0 (via AUD-01)), /transactions (P2 (AUD-04)), /strategies (P2 (AUD-10)), /ai-agent (P2 (AUD-09)), /my-analyses (P2 (AUD-10)), /structuring (P2 (AUD-10)), /stress-testing (P2 (AUD-10)), /stress-testing/published (P2 (AUD-10)), /admin/simulation-settings (P0 (AUD-01)), /admin/statistics (P2 (AUD-28)), /dali (P2 (AUD-08)).
  - Parmi elles, `/strategies`, `/my-analyses`, `/structuring`, `/stress-testing` et `/stress-testing/published` deviennent présentables **sans toucher au code**, en créant leurs données de démonstration par l'interface (liste ci-dessous) ; les autres attendent une correction (AUD-01, AUD-03, AUD-04, AUD-08, AUD-09, AUD-28).

## 4. Conditions nécessaires avant toute nouvelle fonctionnalité (EXT-239 et suivantes)

1. Lot 0 de `08` terminé et vérifié : chaque exécution porte sa source et son mode, à l'écran ; un changement de mode n'exécute plus en silence les ordres d'un portefeuille réel ; secrets propres au poste ; portefeuilles d'exemple recréés.
2. AUD-03 corrigé (ou volume relatif retiré de l'écran) et bougies réelles recalculées.
3. `task check` vert sur `main`, et vérification locale complète notée pour chaque fusion tant que la CI ne tourne pas.
4. Marge de l'évaluation de Dali d'au moins deux questions sur chaque jeu, sans seuil baissé.
5. Outils de test réparés (`audit:site` qui charge `.env` et ne contrôle que le thème réel ; Mailpit qui attend le bon e-mail), pour que la série soit verte quand l'application l'est.

### Données de démonstration à créer par l'interface avant la soutenance

| Page | À créer | Avec quel compte |
|---|---|---|
| Structuration, « Portefeuilles modèles » | deux portefeuilles modèles publiés (parts à 100 %) | analyste |
| Stress tests publiés | deux stress tests sur des banques réelles (BIAT, une banque islamique), publiés | analyste |
| Stratégies, Mes analyses | un backtest récent (pour les mesures d'EXT-237) et une prédiction enregistrée | trader |
| Salle des jeux | un niveau joué jusqu'au rapport | trader |
| Actuariat, Mes analyses | une étude de provisionnement enregistrée | analyste |
| Portefeuilles | un portefeuille personnel ouvert le jour même (au lieu du portefeuille d'exemple) | trader |
| Marchés, Trader | deux ou trois instruments suivis | trader |
| Annonces | une annonce aux traders | administrateur |

## Pour la soutenance

### Ce que tu peux montrer en confiance

1. **Un ordre de bout en bout** avec un compte neuf ou un portefeuille neuf : fiche d'un titre → ticket (estimation des coûts : fourchette, impact, frais) → feu de risque → exécution → position → journal → notification. Tout est vert sur la plateforme réelle et les frais sont recalculés à la main (`03` § 3.3).
2. **La valorisation et le risque d'un portefeuille** : recalculés indépendamment au centième et à 10⁻⁶ (VaR, ES, volatilité, Sharpe, Sortino, drawdown, `03` § 3.1-3.2). Montre-les sur un portefeuille **ouvert le jour même**, pas sur le portefeuille d'exemple (voir plus bas).
3. **Un backtest** avec coûts d'exécution et comparaison à l'achat-conservation, puis sa relecture dans Mes analyses et son PDF ; lance-le pendant la préparation pour que les mesures d'EXT-237 (taux de réussite, facteur de profit) apparaissent.
4. **L'honnêteté de l'IA** : la prédiction dit elle-même qu'elle ne fait pas mieux que la référence naïve, avec sa couverture mesurée, la version du modèle, sa date d'entraînement et l'explication SHAP/LIME (`03` § 5). C'est un point fort, pas une faiblesse.
5. **La sécurité côté serveur** : un compte trader qui appelle une route d'administration reçoit 403 ; un jeton modifié, 401 ; aucune ressource d'un autre compte n'est lisible (sondes de l'API, `06` § 2). Le journal d'audit chaîné par hash et sa vérification.
6. **Les stress tests** sur données publiées (BCT, EBA, Banque d'Angleterre) avec leurs liens, et l'actuariat (tarification, provisionnement côte à côte, ruine).
7. **La provenance** : badges de source, heure du cours, « Données et provenance » sur la fiche, page Sources et méthodologie.
8. **Les rôles** : le même site vu par le trader, l'analyste, le formateur et l'administrateur (aperçu par rôle).

### Ce qu'il faut éviter de montrer tant que ce n'est pas corrigé

1. **Le portefeuille d'exemple du trader** (et ceux de l'administrateur et du débutant) : une vente AAPL à 221,49 USD et un achat JPM à 208,75 USD viennent d'un rejeu de 2024 (AUD-01). Un jury attentif verra un −35 % en 83 minutes un dimanche.
2. **Changer le mode du moteur en direct** (Réel différé → Rejeu → Simulé) pendant la démonstration : les ordres en attente de tous les comptes s'exécutent aux prix du nouveau mode, sans marque (AUD-01).
3. **Les volumes** : graphique de volume d'un titre américain et « volume relatif » des plus fortes variations sur Marchés (AUD-03).
4. **« Stress tests publiés » et « Portefeuilles modèles »** : vides tant que rien n'a été publié (AUD-10) ; publie-en avant la séance, par l'interface.
5. **La connexion depuis un autre poste du réseau** avec le mot de passe de démonstration d'exemple (AUD-02) : change-le avant.
6. **Dali sur « comment est calculé le score de l'Arène »** : c'est la question que l'évaluation rate dans les trois langues (AUD-08).
7. **L'historique de Dali du compte trader** (212 conversations de mesure) et, côté administration, les traces des parcours de test sur le compte administrateur de démonstration (114 analyses de sentiment, 106 stress tests).
8. **Un badge ou une capture « CI verte »** : la CI n'a pas tourné depuis le 05/11 (AUD-07) ; parle plutôt de la vérification locale (ADR-032) et dis-le franchement.

### Les 10 questions les plus probables du jury, et des réponses honnêtes

1. **« Vos prix sont-ils réels ? »** — En mode « Réel différé », oui : Yahoo Finance pour les marchés (cotations différées selon la place, usage pédagogique, jamais redistribuées), la BCT pour le dinar, le Trésor américain et la NY Fed pour les taux, la SEC pour les comptes ; chaque cotation porte sa source et son heure. Les obligations sont calculées sur la courbe officielle, les jeux et scénarios sont simulés et étiquetés. Limite trouvée par l'audit : le prix d'une **exécution** ne garde sa source que depuis le 18/11 et l'API ne la montre pas ; des exécutions faites pendant un rejeu sont restées dans des portefeuilles « réels » (AUD-01). C'est la première correction prévue.
2. **« Comment savez-vous que vos calculs sont justes ? »** — Chaque formule a sa fiche, un exemple calculé à la main et un test. L'audit a en plus recalculé, par des scripts indépendants du code, la valorisation d'un portefeuille (42 grandeurs sur 42), toutes ses mesures de risque (VaR, ES, volatilité, Sharpe, Sortino, drawdown, à 10⁻⁶ près) et un backtest de quatre stratégies. Un seul écart : une convention d'annualisation du backtest non écrite dans sa fiche (0,05 point).
3. **« Votre IA prédit-elle bien les cours ? »** — Non, et l'écran le dit : sur KO, aucun des cinq modèles (ARIMA, XGBoost, LSTM…) ne bat la référence naïve en test walk-forward sur 885 prédictions ; la bonne direction est trouvée 48 à 49 % du temps. C'est cohérent avec la littérature sur des marchés liquides. L'intervalle annoncé à 80 % ne couvre que 69 % des cas : c'est une correction à faire (AUD-18).
4. **« L'IA prend-elle des décisions à la place de l'utilisateur ? »** — Non. L'agent s'entraîne et s'évalue sur l'historique ; les stratégies « en direct » sont des stratégies à règles issues d'un backtest ; une recommandation de rééquilibrage n'est appliquée que si la personne le demande.
5. **« Un trader peut-il accéder à l'administration ? »** — Non, côté serveur : l'audit a appelé 250 routes de lecture avec chaque rôle, 424 écritures interdites, des jetons falsifiés et les ressources d'autres comptes ; aucune écriture interdite n'a réussi, aucune donnée d'un autre compte n'est sortie. Défaut mineur : sur 78 routes, la validation des champs répond avant le refus (400 au lieu de 403).
6. **« Que se passe-t-il si deux ordres arrivent en même temps, ou deux fois ? »** — Clé d'idempotence obligatoire, verrou sur le portefeuille et une seule transaction pour l'exécution, les liquidités et la position.
7. **« D'où viennent les chiffres des banques du stress test ? »** — Des rapports publiés (BCT, EBA, Banque d'Angleterre), avec le lien du document ; chaque chiffre dit s'il est publié, calculé sur des chiffres publiés, estimé ou fictif.
8. **« Comment testez-vous, et votre CI est-elle verte ? »** — 1 866 tests d'interface, environ 2 380 tests Python, 1 229 tests Java, 464 parcours d'interface et environ 310 parcours sur la plateforme réelle. La CI GitHub n'a pas tourné depuis le 05/11 (minutes épuisées) : la vérification est locale (ADR-032). L'audit a d'ailleurs trouvé une erreur de typage dans un test de risk-lab que cette vérification locale avait laissée passer : elle est en tête de la feuille de route (lot 2), avec une vérification locale complète à chaque fusion.
9. **« Le site est-il rapide et accessible ? »** — Accessibilité 100 sur Lighthouse pour 16 pages sur 17 (99 pour la dernière, un ordre de titres) et une seule violation axe dans le thème réel des pages, mineure ; performance téléphone de 91 à 99 selon la page de l'application, au-dessus du seuil de 90 ; les pages sous 95 perdent leurs points sur le temps d'exécution du JavaScript, pas sur le réseau ; 15 requêtes au plus au premier écran, aucune erreur 429.
10. **« Que feriez-vous ensuite ? »** — D'abord rendre chaque exécution traçable et isoler les tests qui changent le mode du moteur, corriger les volumes et les secrets ; puis élargir la marge de l'assistant Dali et compléter le glossaire ; enfin alléger les pages les plus lourdes (feuille de route `08`).
