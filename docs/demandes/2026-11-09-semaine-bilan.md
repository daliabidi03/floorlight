# Bilan du programme de la semaine (lots A à J)

Demande : [`2026-11-09-semaine.md`](2026-11-09-semaine.md), du 10/11/2026. Chaque lot a sa branche, sa PR fusionnée après `task check` et les parcours réels verts en local (ADR-032, minutes de CI épuisées), et son entrée au [journal de bord](../journal-de-bord.md), avec le détail « ce qui est fait, preuve » de chaque point. Ce tableau en est la synthèse.

| Lot | Ma demande | Ce qui est fait | Preuve |
|---|---|---|---|
| A | Terminer les notifications (partie 4) et les améliorations libres (partie 5), mettre à jour les documents, fusionner | notifications in-app et e-mail, préférences par type, alertes de prix, annonces de l'administrateur (EXT-53) ; améliorations de la partie 5 ; rapport, présentation et guide à jour | journal « Lot A », ADR-052 |
| B | KO et d'autres valeurs connues affichaient « Simulé » : cause racine, test, correction | trois causes trouvées sur la plateforme réelle (repli simulé gardé au redémarrage, symboles omis comptés comme relevés, instruments sans symbole) ; tests qui les reproduisent ; corrigé | journal « Lot B », ADR-053 |
| B | Fil différé tombé : dernier vrai cours, son heure, « fil interrompu » ; Supervision : santé de chaque source | « Fil interrompu » partout à la place de « Simulé (repli) » ; Supervision : vrais cours reçus et instruments couverts par source | `DataSourcesHealthTest`, `SupervisionPage.test.tsx` |
| B | Audit de provenance par classe et par place, raison exacte de chaque instrument simulé | `docs/audit-provenance-prix.md` | audit |
| B | Le maximum de valeurs réelles (BCE, BCT, EIA, FRED, Trésor, Bundesbank, cotation différée) ; date ou heure de chaque valeur ; filtre « Nature de la valeur » et pourcentage réel | 72,6 % → 93,3 % de valeurs réelles, aucun instrument avec une source resté simulé ; filtre et pourcentage sur Marchés ; ADR-010 et page des sources à jour | `MarketsPage.test.tsx`, captures du lot B |
| C | Texte minimaliste, une idée par phrase, détails à la demande ; « À quoi sert cette page » en haut de chaque page | règle appliquée ; une ligne d'objectif sur chaque route, un test vérifie qu'aucune n'en manque | `page-purposes`, `e2e/screens.spec.ts` |
| C | Polices plus belles, mono tabulaire ; échelle et espacements | Newsreader, Atkinson Hyperlegible Next et Mono, auto-hébergées | ADR-054, `e2e/fonts.spec.ts` |
| C | Images réelles libres sur toutes les pages, crédits, WebP, chargement différé | 13 images d'archives (domaine public ou CC0) en WebP, objectif de chaque page, états vides ; puis scénarios de stress, niveaux et parcours (lots D, H) ; crédits sur la page des sources | `archive-images.ts`, page des sources |
| C | Un logo à côté de chaque instrument ; drapeaux ; matières premières ; monogramme sinon | 857 images en base avec leur licence ; pastille à initiales sans logo | ADR-055 |
| C | Retirer les places sans données ; registre complet dans l'administration | 62 places au public sur 164 ; « Registre des places » en administration | `test_place_registry*` |
| C | Connexion et inscription en écran partagé, vidéo libre ; Google et Microsoft de bout en bout | écran partagé sans défilement, vidéo en pause si moins d'animations ; parcours prouvé avec le fournisseur de test | `e2e/social-login.spec.ts` |
| C | Références de design en principes seulement | appliquées sans copie, identité gardée dans les deux thèmes ; critique indépendante des écrans majeurs | ADR-056, captures `lot-c/` |
| D | Le stress testing répond lui-même à chaque question (pourquoi, indicateurs, scénarios, données, banques, modèles) | onglet « Comprendre », guide écrit par risk-lab, chaque indicateur, chaque scénario, chaque source avec son site officiel, les modèles et leurs tests | ADR-057, journal « Lot D » |
| D | Les vraies années partout ; « Scénarios et seuils » dans Stress testing ; rapport PDF détaillé ; tout relire | 2025 à 2027 à l'écran, dans les exports et le rapport ; écran déplacé et expliqué ; rapport de dix pages ; relecture et corrections | `test_real_years.py`, `test_stress_report*.py` |
| E | Chaque valeur de Marchés expliquée en un clic : comment, sur quelles données, d'où, selon quelle norme | glossaire central à quatre réponses ; guide de l'IA écrit par ai-service ; bulles sur chaque valeur | ADR-058, `market-explanations.test.ts` |
| F | « Votre ordre » expliqué, carnet d'ordres simulé, analyse d'un ordre d'exemple | provenance de chaque valeur du ticket, guide « Comment trader ici » ; carnet déduit du modèle d'exécution (F-TRD-14) ; analyse de chaque ordre (F-TRD-15) | ADR-059, journal « Lot F » |
| G | Stratégies : outil, comment et pourquoi chaque résultat, peu de texte | « Comment ce résultat est obtenu » : cinq étapes avec leur outil, chaque mesure et sa fiche | ADR-060, `test_backtest_guide.py` |
| G | Agent IA : quelle IA, à quoi elle sert, où elle tourne, comment, sur quelles données | « Comprendre l'agent », réglages lus dans le code | `test_ai_guide.py`, `AiAgentPage.test.tsx` |
| G | Mes analyses : export CSV détaillé et dictionnaire des colonnes | une ligne par valeur, paramètres, provenance, versions, étapes datées, horodatage ; dictionnaire à l'écran et en CSV | `detailed-export.test.ts` |
| G | Modèles d'IA : pourquoi la page, quand, à quoi, critères de choix | quatre réponses, critères famille par famille | `test_models_guide.py` |
| H | Académie : moins de texte, images et graphiques, guidée pas à pas | plan de leçon en étapes, l'essentiel d'abord, schéma tôt ; quatre gestes ; une image par parcours | ADR-061, `LessonPage.test.tsx` |
| H | Salle des jeux : guidée, chandeliers, images, « ce qui s'est passé et pourquoi », temps compressé, niveau suivant | chandeliers (vrais pour une crise réelle, F-SCN-05) ; lecture, pause, vitesses, pause à chaque phase ; pourquoi de 81 phases ; image par niveau ; niveau suivant ouvert à la fin | `test_session_candles.py`, `ScenariosPage.test.tsx` |
| H | Arène : ce que c'est, comment, ce qu'on y trouve, pourquoi chaque choix, où l'on est | guide écrit par core-api, « vous êtes ici » dans chaque onglet et chaque concours | `ArenaGuideTest`, `ArenaPage.test.tsx` |
| I | Dali, l'assistant du site, à 0 € : cite ses sources, dit quand il ne sait pas, aucun conseil, rôles respectés | icône dans la barre du haut ; recherche dans 328 passages du dépôt, le glossaire et les leçons ; refus de conseil ; filtre par permission | ADR-062, `DaliEngineTest`, `DaliApiIntegrationTest` |
| J | Repasser sur toutes les pages, objectif, explications, images, logos ; documents ; ce tableau | finitions reportées faites, toutes les pages vérifiées par les parcours d'écrans ; guide, rapport, présentation et soutenance à jour | journal « Lot J » |

## Ce qui reste, avec sa raison

| Point | Raison | Ce qu'il faut |
|---|---|---|
| Connexion Google et Microsoft avec les vraies clés | les clés ne sont pas dans `.env` : tout le parcours est prouvé avec le fournisseur de test | ajouter les clés en suivant `docs/guides/connexion-sociale.md`, puis relancer `e2e/social-login.spec.ts` sur la plateforme |
| CI verte sur GitHub | les minutes d'Actions sont épuisées (paiement refusé) : la vérification locale complète les remplace (ADR-032) | dès que les minutes reviennent : relancer la CI sur `main` et sur chaque PR fusionnée en local |
