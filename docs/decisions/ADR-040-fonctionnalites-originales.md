# ADR-040 — Fonctionnalités originales

- **Statut :** accepté le 07/11/2026 (autonomie de phase, CLAUDE.md §14).
- **Exigences concernées :** EXT-01 à EXT-06, EXT-09, EXT-10, EXT-12 à EXT-16.
- **Liens :** `docs/01-cahier-des-charges.md` §12, `docs/formules.md` F-EXT-*.

## D1 — « Pourquoi ce prix bouge ? » : rapprocher, jamais conclure (EXT-10)

**Ce qui est inhabituel** ne change pas : ce sont les détecteurs d'IA-PRD-03, z-score et Isolation Forest, déjà marqués sur le graphique. Rien n'est désigné à la main.

**Fenêtre :** la veille, le jour même et le lendemain de la séance. Le lendemain compte, car un article suit souvent le mouvement ; la distance est affichée, et un article du lendemain ne peut pas se lire comme une annonce.

**Ce qui est cherché :** les actualités qui citent l'instrument ou sa zone monétaire, et les événements du calendrier de cette zone. Pour une action, la zone vient de sa devise : une décision de la Fed touche Coca-Cola.

**Rien n'est présenté comme une cause.** Une phrase le rappelle à chaque ouverture. S'il n'y a rien, l'écran le dit, et il distingue deux cas : rien dans une période couverte, ou une séance plus ancienne que les actualités gardées. Le silence d'une période non couverte ne veut pas dire qu'il ne s'est rien passé.

**Écarté :** un score de lien entre un article et un mouvement. Il donnerait l'apparence d'une preuve à une simple coïncidence.

## D2 — Le détecteur de surapprentissage compte les essais de chacun (EXT-14)

**Un essai** est un réglage distinct d'une stratégie de la bibliothèque, pour une personne, sur un instrument et une période. Un backtest compte autant qu'un réglage automatique. Rejouer le même réglage ne compte pas : essayer dix fois la même chose n'est pas en essayer dix. Les essais d'une autre personne ne comptent pas non plus : le hasard qu'on a exploité est le sien.

**Pour une stratégie construite sans code,** il n'y a pas de grille de réglage : le détecteur vise les stratégies de la bibliothèque, qui ont des paramètres bornés.

**Le test hors échantillon :** le réglage ne reçoit jamais les 20 % de séances gardées, car ces séances ne sont pas passées au moteur. Le meilleur réglage y est joué une seule fois.

**La grille :** autour de chaque valeur par défaut (50 %, 75 %, 100 %, 125 %, 150 %), dans les bornes du paramètre, 24 réglages au plus. Une combinaison impossible (moyenne courte plus longue que la longue) est écartée.

**Une limite, dite ici :** le choix de la meilleure stratégie entre plusieurs modèles de la bibliothèque n'est pas compté d'un modèle à l'autre. Le compte est par modèle.

**La règle d'avertissement (F-EXT-02) :** le Sharpe hors échantillon perd plus de la moitié, ou le Sharpe dégonflé reste sous 95 %. Deux seuils simples, écrits dans `overfit_warning` et vérifiés un par un par les tests.

## D3 — L'éventail des chemins : bootstrap par blocs de 20 séances (EXT-15)

| Option | Pour | Contre |
|---|---|---|
| **Blocs de 20 séances tirés avec remise (retenue)** | garde ce qui lie des séances proches, sans modèle à supposer ; simple à expliquer | la longueur de bloc reste un choix |
| Tirage séance par séance | le plus simple | casse les périodes agitées : la volatilité paraît trop régulière |
| Simulation par un modèle (GBM, Merton) | le moteur existe | ne montrerait plus l'histoire de cet actif, mais celle du modèle |

**20 séances** : à peu près un mois de bourse, l'ordre de grandeur de ce qui lie les séances entre elles sur des données journalières.

**Le rejeu passe par `run_strategy`,** donc par le même modèle d'exécution que le backtest et le trading manuel. Écart de nuit et mouvement de séance sont tirés ensemble, avec la même séance : le coût d'exécution de l'ouverture reste juste.

**Graine fixe :** deux lancements donnent le même éventail. La graine est enregistrée et affichée.

**Les chemins portent le badge « Synthétique » :** ils n'ont jamais eu lieu. Le « Backtest réel » reste à côté, et sa place dans la distribution est dite.

## D4 — Le coach de débriefing lit, il ne conclut pas sur peu de positions (EXT-03)

**Rien de nouveau n'est enregistré.** Une position garde déjà ses dates, ses prix moyens et son P&L ; le journal garde ses frais ; les exécutions disent quel ordre l'a fermée ; les protections disent si un stop la couvrait. Le coach rapproche ces faits à la demande : aucune table, aucune copie à tenir à jour.

**Il vit dans `trading`,** qui dépend déjà de `portfolio` : le module `portfolio` n'expose qu'une lecture, `ClosedPositions`. La matrice prévoyait aussi `learning` : ce n'était pas nécessaire, le contenu pédagogique passe par le glossaire central.

**Le serveur rend des faits, l'écran écrit les phrases.** Les nombres gardent ainsi le format fr-FR à un seul endroit.

**Trois habitudes, trois règles écrites (F-EXT-05 à F-EXT-07),** chacune avec son minimum de positions. Sous ce minimum, le coach dit « Pas encore assez de positions » : deux pertes ne font pas un biais.

| Option pour l'effet de disposition | Pour | Contre |
|---|---|---|
| **Durée de détention des gains et des pertes (retenue)** | se calcule sur les positions fermées ; simple à expliquer et à vérifier | une mesure indirecte du biais |
| Mesure d'Odean (PGR et PLR) | la référence académique | demande de reconstituer les positions ouvertes à chaque vente, avec leur cours du moment |

**Une position retirée par une réinitialisation n'est pas débriefée :** personne ne l'a vendue.

**Limite :** les habitudes portent sur les 100 dernières positions d'un portefeuille. Le coach ne dit pas ce que le cours a fait entre l'entrée et la sortie : il faudrait relire les bougies, pour une phrase de plus.

## D5 — Le rapport hebdomadaire : un module qui lit, et une photographie (EXT-12)

**Un nouveau module, `reporting`.** Le rapport a besoin du portefeuille, des ordres et du risque. `trading` et `risk` dépendent déjà de `portfolio` : le rapport ne peut vivre dans aucun des trois sans créer un cycle. Il les lit par trois API publiques en lecture seule, `WeeklyPortfolioFacts`, `WeeklyTradingFacts` et `WeeklyRiskFacts`.

**Une photographie, pas un calcul rejoué.** Chaque rapport garde ce qu'il a lu, en JSON. Un rapport de la semaine 44 dit toujours la même chose, même après une réinitialisation.

| Option pour rédiger le PDF | Pour | Contre |
|---|---|---|
| **market-engine, par une route interne (retenue)** | ReportLab y rédige déjà les backtests ; un seul style ; aucune dépendance Java | un appel réseau au téléchargement |
| Une bibliothèque Java (OpenPDF, PDFBox) | core-api autonome | deux styles de rapport à tenir, une dépendance de plus |

**Un portefeuille à la fois, toutes les 5 secondes.** Le module partage un ordonnanceur de 2 fils avec les cotations. Un calcul de performance et un calcul de risque par portefeuille, mille portefeuilles : tout faire d'un coup le tiendrait un quart d'heure. Au goutte-à-goutte, tout est prêt en moins d'une heure et demie.

**La file se remplit au démarrage comme le lundi :** une plateforme arrêtée le lundi rattrape sa semaine. Une panne du calcul reporte le rapport, sans rien perdre : une ligne unique par portefeuille et par semaine évite aussi tout doublon.

**Le téléchargement à la demande** produit le rapport s'il n'existe pas encore : personne n'attend le goutte-à-goutte. Un portefeuille ouvert après la fin de la semaine n'a rien à dire sur elle : l'écran annonce son premier rapport.

**Limites, dites dans le rapport :** la valeur, les positions et le risque sont ceux du moment où le rapport est produit ; la performance vient de la courbe, séance par séance. Un concours a son classement : il n'a pas de rapport.

**Accessibilité du PDF :** du vrai texte dans l'ordre de lecture, un titre pour chaque section repris dans le plan du document, la langue déclarée. ReportLab ne produit pas de PDF balisé (PDF/UA) : c'est une limite connue.

`CLAUDE.md` §6 ne liste pas encore ce module : ce fichier reste sous protection, la mise à jour attend l'accord de l'utilisateur.

## D6 — La stratégie en direct : mêmes règles que le backtest, même chemin qu'un ordre manuel (EXT-16)

**Qui fait quoi.** `core-api` garde l'état et passe les ordres ; `market-engine` décide, car les règles et leurs indicateurs y vivent. La décision appelle le code même du backtest, `decide_at_close` : la marche réelle ne peut pas décider autrement.

**Une décision par clôture,** comme le backtest, qui décide à la clôture et exécute à la séance suivante. La décision lit l'historique journalier **jusqu'à la dernière séance close**, jamais celle du jour : le test d'intégration place un cours de 500 dans la séance en cours, et il n'est pas lu.

| Option pour décider | Pour | Contre |
|---|---|---|
| **À chaque clôture journalière (retenue)** | exactement la cadence du backtest : l'écart mesuré a un sens | une stratégie ne réagit pas dans la journée |
| À chaque cotation | plus vivant | d'autres règles que le backtest, donc un écart sans signification, et un biais d'anticipation facile à introduire |

**Le même chemin qu'un ordre manuel.** `OrderService` reçoit une nouvelle origine, `STRATEGY`, et passe par le même `submit` : instrument négociable, quantité détenue, feu de risque, limites, modèle d'exécution unique, audit `ORDER_PLACED`. `isCheckedAgainstRiskLimits` regroupe `MANUAL` et `STRATEGY` : seule une protection, qui réduit le risque, échappe aux limites.

**Jamais d'ordre hors séance.** Le ticker tourne chaque minute, mais il n'agit que place ouverte, selon la règle qui juge les ordres manuels (`is_session_open`). Une décision dépassée attend l'ouverture.

**Une décision, jamais deux ordres.** Une ligne unique par stratégie et par clôture, et une clé d'idempotence tirée de cette clôture : un plantage entre l'ordre et sa trace ne repasse pas l'ordre.

**Le compte de la stratégie n'existe pas à part.** Quantité, prix moyen et capital restant sont relus dans ses exécutions (`LiveLedger`, F-EXT-08) : ils ne peuvent pas s'écarter de ce qui a été exécuté.

**Le capital alloué** borne la taille des achats, avec la formule du backtest (lots entiers, frais compris). Il est exprimé dans la devise de l'instrument, comme le capital d'un backtest.

**L'écart.** À la dernière clôture, le rendement de la marche réelle moins celui du backtest rejoué sur la même période, en points. Il vient du prix réellement obtenu et de ce que la première décision porte sur la veille du lancement.

**Arrêter ne vend rien.** La position reste au portefeuille, et l'écran le dit. Vendre à l'arrêt serait une décision prise à la place de l'utilisateur.

**Bornes :** 5 stratégies en marche par personne, une par instrument et par portefeuille. Une stratégie ne vend que ce qu'elle a acheté : une vente manuelle de la même position fait refuser sa vente, et la raison s'affiche.

**Écarté :** le rejeu d'une stratégie par le module `demo`. Les clients de démonstration restent manuels.

## D7 — La machine à remonter le temps : les vrais cours dans le moteur des scénarios (EXT-01)

**Trois crises réelles,** dans le moteur de scénarios de la Phase 6 : l'automne 2008, le choc de 2020 et la hausse des taux de l'été 2022. Une partie se joue séance par séance, en accéléré (1, 5 ou toutes les séances), avec les ordres et le débriefing des scénarios.

**Les cours sont ceux qui ont eu lieu,** ramenés à 100 à la première séance (F-SCN-04) : le joueur lit des rendements réels, avec le badge « Rejeu ». Les quatre actifs portent leur vrai nom : S&P 500, Coca-Cola, or et euro contre dollar.

| Option pour les cours d'une crise | Pour | Contre |
|---|---|---|
| **L'historique réel de la base (retenue)** | exact, sourcé, déjà importé jusqu'à 2007 | exige l'historique réel : la partie est refusée sinon |
| Reproduire la crise avec les phases des scénarios | marche partout | des cours inventés présentés comme ceux de 2008 : contraire à la règle d'or 19 |
| Une copie figée des cours dans le dépôt | indépendant de la base | redistribue des cotations de Yahoo Finance |

**Rien de synthétique.** Une séance synthétique, ou une séance manquante, refuse la partie et le dit. Le calendrier est celui du premier actif ; une place fermée ce jour-là garde sa dernière clôture.

**Le pétrole est écarté :** son cours de clôture a été négatif le 20 avril 2020, ce qu'un jeu en base 100 ne sait pas représenter. Il n'y a pas d'obligation : aucun historique d'obligation ne remonte à 2008 dans la base.

**Trois périodes tenues en 60 séances,** la longueur maximale d'une partie. Pour 2022, c'est la fin de l'été, de Jackson Hole à l'intervention de la Banque d'Angleterre, et non toute l'année.

**Une crise ne se modifie pas :** l'écran d'administration masque « Modifier » et le serveur refuse. Elle peut être archivée.

## D8 — Le duel contre l'agent : sur une crise réelle, une partie par crise (EXT-02)

| Option | Pour | Contre |
|---|---|---|
| **L'agent de trading, sur les crises réelles (retenue)** | le vrai agent PPO, entraîné sur le vrai passé de la crise ; rien de la crise ne fuit | ne couvre pas les scénarios inventés |
| Sur tous les scénarios | plus de parties | un scénario inventé n'a ni passé réel ni séances d'avant, ses variables n'auraient aucun sens |
| Une règle simple qui jouerait le rôle de l'IA | immédiat | ce ne serait pas l'agent |

**Aucune fuite.** L'agent apprend sur les séances d'avant la crise : la mise à l'échelle des variables aussi. Il décide ensuite à chaque clôture, avec `read_decisions`, le code de l'agent de trading. Les coûts sont ceux du modèle d'exécution unique.

**L'agent joue une fois par crise.** Son résultat est gardé (`scenario_agent_plays`) : tous les joueurs affrontent la même partie, et le premier duel seul demande un entraînement. La graine est fixée et affichée.

**Le même capital, mais pas les mêmes actifs :** le joueur a quatre actifs ; l'agent ne sait que tenir le S&P 500 ou rester en liquidités. L'écran le dit. Le classement compare les valeurs finales du joueur, de l'agent et de l'investisseur passif.

**Le débriefing ne juge pas l'agent :** il dit ce qu'il a fait, chaque décision avec son assurance et son explication SHAP, et l'avertissement « Simulation éducative ».

**Écarté :** un classement entre joueurs. L'Arène en a déjà un, et le duel oppose chacun à la même référence.

## D9 — Le filtre de conformité islamique ne conclut que sur ce qu'il sait (EXT-05)

**Inspiré de la norme 21 de l'AAOIFI,** à valider avec l'encadrant, comme le demande le sujet. L'écran le dit, et rappelle qu'il ne remplace pas un comité de charia.

**Trois verdicts,** jamais deux : conforme, non conforme, et **non évalué**. Sur un millier d'actions, 22 ont un rapport annuel importé. Dire « conforme » sans bilan serait inventer une information.

| Règle | Seuil par défaut | Donnée |
|---|---|---|
| Activité | banque et assurance exclues | secteur du catalogue |
| Obligation classique | exclue | classe d'actif |
| Dette / capitalisation | 30 % | rapport annuel et cours |
| Liquidités / capitalisation | 30 % | rapport annuel et cours |

**La capitalisation est calculée,** donc dite comme telle (règle d'or 19) : cours × (résultat net / bénéfice dilué par action). Une perte ne donne pas de nombre d'actions : la société reste non évaluée.

**Limites, dites à l'écran :** le secteur ne distingue pas une banque islamique d'une banque conventionnelle, et la part de revenus non conformes (5 % dans la norme) n'est pas dans les rapports importés.

**Les seuils se règlent** dans la console, entre 5 % et 50 %, sous `simulation_settings:manage`, avec une trace au journal d'audit (`ISLAMIC_SCREENING_CHANGED`).

**Complété le 07/11/2026 (ADR-041 D2) :** seuils stricts, troisième seuil sur les revenus non conformes, mention « hypothèse à valider par l'encadrant ».

## D10 — Le laboratoire de courbe : deux modèles, et jamais un cours (EXT-06)

Sur la fiche d'une obligation, l'utilisateur règle une courbe et voit son prix changer. **Nelson-Siegel** décrit la forme d'une courbe ; **Vasicek** la déduit de la dynamique du taux court, en forme fermée (F-EXT-11).

**Le point de départ est réel :** les facteurs de la dernière courbe officielle de l'obligation, son écart de crédit, et sa date. Pour Vasicek, le taux court et le taux long viennent de cette courbe ; la vitesse (0,3) et la volatilité (1 %) sont des valeurs de départ, à régler. Une obligation sans courbe officielle part de son coupon, et l'écran le dit.

**Le prix passe par `clean_price`,** le code des obligations du simulateur, avec l'écart de crédit.

**Aucun prix du laboratoire ne devient un cours :** rien n'est enregistré, la réponse est un calcul, sous le badge « Calculé », avec la phrase « ni un cours, ni une prévision ».

**Écarté :** calibrer Vasicek sur la courbe. Le but est de voir ce que chaque paramètre change, pas de produire un modèle de plus.

## D11 — L'assistant pédagogique répond avec le glossaire, et dit quand il ne sait pas (EXT-09)

| Option | Pour | Contre |
|---|---|---|
| **Un moteur local sur le glossaire et les leçons (retenue)** | gratuit, sans clé, sans donnée envoyée ; ses réponses sont vérifiables, car ce sont celles de l'Académie | ne reformule pas, et ne répond qu'au vocabulaire |
| Un modèle de langue externe | des réponses plus souples | un service payant ou une clé obligatoire, et des réponses qu'on ne peut pas garantir |

**Un adaptateur :** `VocabularyAssistant` est une interface. Le moteur livré, `GlossaryAssistant`, rapproche les mots de la question de ceux des termes (F-EXT-12). Un autre moteur pourrait s'y brancher sans toucher au reste.

**Rien d'inventé :** sous le seuil, il répond que le mot n'est pas dans le glossaire. Le cahier ne lui demande que le vocabulaire : c'est son périmètre.

**Désactivable :** `floorlight.assistant.enabled=false`, et la carte disparaît de l'Académie.

## D12 — La visite guidée ne fait que naviguer (EXT-13)

**Un panneau, pas un voile :** un `section` étiqueté, non bloquant, dans le coin de l'écran. La page reste utilisable et lisible, avec ses vraies données ; un cadre lumineux désigne l'élément expliqué.

**Au clavier et au lecteur d'écran :** le titre de l'étape reçoit le focus à chaque changement, donc il est annoncé. Échap met en pause. Le cadre est purement visuel.

**Quittable et reprenable :** l'étape reste en mémoire dans le navigateur, même après un rechargement, et le menu du compte propose de reprendre.

**Proposée une fois :** une carte sur le tableau de bord à la première connexion, jamais une fenêtre qui s'impose.

**Le mode démonstration** enchaîne les étapes toutes les 8 secondes pour la soutenance. **Aucune étape n'écrit :** la visite ne fait qu'ouvrir des pages. Quitter rend la main à tout moment.

**Mouvement réduit :** ni le panneau ni le cadre ne s'animent, donc rien à désactiver.

**Écarté :** une bibliothèque de visite. Elle apporterait un voile modal et un poids de plus pour ce que 150 lignes font.
