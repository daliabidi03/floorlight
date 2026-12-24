# Guide utilisateur — Floorlight

Floorlight reproduit une salle de marché pour apprendre sans risquer d'argent. L'argent y est virtuel, et rien ici n'est un conseil en investissement.

Ce guide suit l'ordre dans lequel on découvre la plateforme : d'abord sans compte, puis comme client, comme formateur, comme analyste, enfin comme administrateur. La section 3 décrit le tableau de bord de chaque rôle. Les captures montrent la démonstration créée par `task seed`.

## Sommaire

1. [Avant de commencer](#1-avant-de-commencer)
2. [Découvrir sans compte](#2-découvrir-sans-compte)
3. [Le tableau de bord](#3-le-tableau-de-bord)
4. [Marchés et fiches](#4-marchés-et-fiches)
5. [Passer un ordre](#5-passer-un-ordre)
6. [Suivre un portefeuille](#6-suivre-un-portefeuille)
7. [Tester une stratégie](#7-tester-une-stratégie)
8. [L'agent de trading et Mes analyses](#8-lagent-de-trading-et-mes-analyses)
9. [Apprendre dans l'Académie](#9-apprendre-dans-lacadémie)
10. [Concourir dans l'Arène](#10-concourir-dans-larène)
11. [Stress testing bancaire](#11-stress-testing-bancaire)
12. [Actuariat](#12-actuariat)
13. [Administrer la plateforme](#13-administrer-la-plateforme)
14. [Questions fréquentes](#14-questions-fréquentes)
15. [Exporter son historique](#15-exporter-son-historique)
16. [Structuration : portefeuilles modèles et politiques](#16-structuration--portefeuilles-modèles-et-politiques)
17. [La Salle des jeux : briefing et durée](#17-la-salle-des-jeux--briefing-et-durée)
18. [Animer un concours (formateur)](#18-animer-un-concours-formateur)
19. [Dali, page par page et en plein écran](#19-dali-page-par-page-et-en-plein-écran)

## 1. Avant de commencer

**Les rôles.** Ce que vous voyez dépend de votre rôle.

| Rôle | Ce qu'il fait |
|---|---|
| Trader (client) | trade, apprend, concourt, teste des stratégies |
| Formateur | crée les leçons et les concours, suit les élèves |
| Analyste | utilise le stress testing et l'actuariat |
| Administrateur | gère les comptes, les données de marché, les modèles et les réglages |

**Lire une valeur.** Chaque chiffre de marché porte un badge qui dit sa nature :

| Badge | Ce qu'il veut dire |
|---|---|
| Statistique officielle | publiée par une institution, avec lien et date |
| Réel différé | cours d'un fournisseur public, avec l'heure et le retard |
| Calculé | déduit d'une donnée officielle, méthode à l'appui |
| Simulé, Synthétique, Rejeu | produit par un modèle ou rejoué, jamais présenté comme réel |

La page **Sources** détaille chaque fournisseur, sa licence et ce qu'il couvre.

**À quoi sert cette page.** Sous le titre de chaque page, une ligne le dit en une phrase.

**Reconnaître un instrument.** Un petit rond le précède partout : le logo de la société, le drapeau du pays (devise, indice, obligation) ou une photo de la matière première. Sans image libre, ses initiales. La fiche, onglet **Données et provenance**, donne la licence et l'auteur de l'image.

**Comprendre un mot.** L'icône ⓘ à côté d'un terme ouvre sa définition, avec un exemple chiffré. Le glossaire complet est dans **Apprendre**.

**Le clavier.** `Ctrl K` ouvre la recherche d'un instrument (la pilule « Rechercher un actif » de la barre du haut ; à côté, **Passer un ordre** sur grand écran). Toute l'interface s'utilise au clavier. Le bouton soleil ou lune change de thème, et votre choix est gardé dans votre profil.

## 2. Découvrir sans compte

Sans compte, vous pouvez parcourir les marchés, lire les fiches, le glossaire et les sources.

![Liste des marchés vue par un visiteur](captures/guide/01-marches-visiteur.webp)

Certains cours sont réservés aux inscrits : les conditions de leur fournisseur ne permettent pas de les afficher à un visiteur. La fiche reste lisible, sans le prix.

Pour créer un compte, choisissez **Commencer gratuitement**, puis validez le lien reçu par e-mail. Le mot de passe compte au moins 12 caractères. La double authentification s'active ensuite dans **Mon profil**.

## 3. Le tableau de bord

Chaque rôle a le sien. En haut, « Bonjour » suivi de votre prénom, un badge qui nomme votre rôle, une phrase qui dit à quoi sert la page, et trois actions rapides au plus. Le menu ne montre que les écrans que votre rôle peut ouvrir. Une adresse tapée à la main hors de votre rôle mène à **Accès non autorisé**, avec un bouton **Retour à mon tableau de bord**.

### L'apprenant (compte client)

Il répond à une question : **comment va mon portefeuille, et où en suis-je ?**

![Tableau de bord d'un client](captures/guide/10-tableau-de-bord.webp)

- **Où en suis-je ?** donne trois chiffres, chacun menant à son écran :
  - l'Académie : leçons validées et prochaine leçon ;
  - la Salle des jeux : points et niveaux réussis ;
  - l'Arène : votre rang dans le concours en cours.
- **Ce qui compte maintenant** liste ce qui a changé depuis votre dernière visite, vos alertes, la position qui bouge le plus et la prochaine échéance économique. Chaque ligne mène à l'action à faire.
- **La valeur du portefeuille** donne sa variation du jour, puis celle de la semaine à côté de sa mini-courbe.
- **La liste de suivi** montre vos instruments en cartes qui défilent, avec leur courbe des 7 derniers jours. Suivez un instrument avec **Suivre**, sur sa fiche.
- **Personnaliser** choisit et ordonne les blocs.
- **Actions rapides :** Passer un ordre, Continuer la leçon, Rejoindre le concours.

### Le formateur

Il répond à une question : **comment va ma classe ?**

- Trois chiffres :
  - les apprenants actifs ces 7 derniers jours ;
  - ceux qui sont en difficulté (au moins deux quiz tentés sans réussite) ;
  - les concours en cours.
- **Où en est la classe ?** donne la part moyenne des leçons validées de chaque parcours, parmi ceux qui l'ont commencé.
- **Qui a besoin d'aide ?** mène à la progression de chaque apprenant en difficulté, sous son pseudonyme.
- **Quels concours sont ouverts ?** et **Qu'ai-je publié dernièrement ?** listent les concours et les dernières leçons publiées.
- **Actions rapides :** Créer un concours (l'éditeur s'ouvre directement), Écrire une leçon, Voir les apprenants.

Le formateur suit l'Arène et le classement de la Salle des jeux sans y jouer ni concourir. Il ne passe aucun ordre et n'a pas de portefeuille.

### L'analyste de risque

Il répond à une question : **les banques résistent-elles ?**

- **Dernier stress test** : son feu (vert, orange ou rouge), la pire zone atteinte par une banque d'après les seuils en vigueur.
- **Banques fragiles** : combien franchissent un seuil clé.
- **Sous le seuil de solvabilité** : combien passent sous le minimum de la BCT.
- **Dernier calcul actuariel** : sa date et sa nature.
- **Les banques résistent-elles au dernier scénario ?** donne le verdict de chaque banque et sa solvabilité au pire du scénario.
- **Actions rapides :** Lancer un stress test, Ouvrir l'actuariat.

L'analyste lit les scénarios et les seuils (**Scénarios et seuils**, en lecture seule) ; seule l'administration les change.

### L'administrateur

Il répond à une question : **comment va la plateforme ?**

- **En un coup d'œil** : services, sources à revoir, clients actifs, ordres du jour, erreurs.
- **Qui utilise la plateforme ?** : les comptes actifs de chaque rôle et les nouveaux inscrits des 7 derniers jours.
- **Que vient-il de se passer ?** : les dernières entrées du journal d'audit.
- **Dali répond-il ?** : chaque modèle de rédaction, disponible ou au repos après son quota, sans jamais montrer de clé.
- **Aperçu par rôle** montre le menu, le tableau de bord et les droits d'un autre rôle, en lecture seule. Il ne prend l'identité d'aucun compte, et chaque ouverture entre au journal d'audit.

### Pour tous

- À la première connexion de chaque compte, **Commencer la visite** présente en 4 ou 5 étapes les écrans de votre rôle.
- **Mon profil › Mes droits** dit en français simple ce que votre rôle permet ; **Relancer la visite** la reprend quand vous voulez.

## 4. Marchés et fiches

**Marchés** a trois onglets : Instruments, Actualités et Économie. Sous le titre, l'heure de la dernière mise à jour des cours (« il y a 2 minutes »). Recherchez par symbole, nom ou ISIN. Les filtres réduisent la liste par classe d'actifs, place ou secteur.

![Liste des marchés](captures/guide/11-marches.webp)

Une fiche réunit le cours, le graphique, les indicateurs, la prévision de l'IA et les liens officiels. La section **Liens officiels** mène à l'émetteur ou à la place de cotation, et **Historique** dit d'où viennent les données.

![Fiche d'une action](captures/guide/12-fiche-action.webp)

Le prix d'une obligation est **calculé** : aucune cotation gratuite n'existe. La fiche indique la courbe de taux utilisée, sa date et la méthode.

![Fiche d'une obligation](captures/guide/13-fiche-obligation.webp)

**La prévision de l'IA** s'accompagne d'un intervalle, de la version du modèle et d'une explication. Si le modèle ne fait pas mieux qu'une référence simple, l'écran le dit. Lisez-la comme un exercice : elle ne prédit pas le marché.

## 5. Passer un ordre

![Écran Trader](captures/guide/14-trader.webp)

1. Choisissez le portefeuille et l'instrument.
2. Choisissez le sens, le type d'ordre et sa validité.
3. Saisissez la quantité. **Le coût estimé** (fourchette, glissement, frais, conversion) et **le feu de risque** s'affichent avant l'envoi.
4. Ajoutez au besoin un stop-loss, un take-profit ou un stop suiveur.
5. Envoyez.

| Type d'ordre | Quand il s'exécute |
|---|---|
| Au marché | tout de suite, au meilleur prix disponible |
| À cours limité | seulement à votre prix ou mieux |
| Stop | quand le cours atteint votre seuil, au marché |
| Stop limite | quand le cours atteint le seuil, puis à votre limite |

Si le marché est fermé, l'ordre attend l'ouverture. Si un ordre dépasse une limite de risque, il est refusé et la raison est affichée.

## 6. Suivre un portefeuille

Vous pouvez ouvrir plusieurs portefeuilles, un par stratégie. Chacun a son capital virtuel et sa devise de référence.

![Portefeuille](captures/guide/16-portefeuille.webp)

- **Performance** compare le portefeuille au S&P 500.
- **Positions** donne, pour chaque ligne, la quantité et son prix moyen, le dernier cours, la courbe des 7 jours, la valeur actuelle et le montant investi, le P&L latent fléché et les protections. Le bouton **Protéger** ajoute un stop ; **Acheter** ouvre l'écran Trader sur cet instrument.
- **Fermées** montre les positions soldées. **Comprendre** explique chacune d'elles.
- **Vos habitudes de trading** analyse vos positions fermées, par exemple si vous coupez vos gains trop vite.
- **Risque** présente la VaR, l'Expected Shortfall, la concentration et les limites que vous réglez vous-même.

**Historique** liste chaque exécution de tous vos portefeuilles, avec un export CSV.

## 7. Tester une stratégie

**Stratégies** rejoue une règle sur l'historique réel d'un actif, avec les mêmes frais que vos vrais ordres.

![Stratégies et backtesting](captures/guide/18-strategies.webp)

1. Choisissez un préréglage, ou composez vos stratégies.
2. Choisissez l'instrument, la période et le capital.
3. **Lancez le backtest**.

Sous le résultat, deux questions testent sa solidité :

- **Chercher le surapprentissage** essaie plusieurs réglages et compte les essais. Plus on essaie, moins un bon résultat est surprenant.
- **Voir 200 chemins possibles** montre que l'historique n'est qu'un chemin parmi d'autres.

Une stratégie peut ensuite passer **en direct** : elle décide à chaque clôture et passe de vrais ordres virtuels sur votre portefeuille, soumis aux mêmes limites de risque.

## 8. L'agent de trading et Mes analyses

**Agent IA** entraîne un agent sur un instrument, en une minute environ. Son résultat est comparé à l'achat conservé et à une stratégie simple, avec les mêmes coûts. Chaque décision est expliquée, et vous pouvez dire si vous êtes d'accord.

**Mes analyses** garde tout ce que vous avez calculé : backtests, tests de robustesse, prédictions, recommandations, entraînements, rapports hebdomadaires. Vous pouvez les rouvrir, les comparer et les exporter.

![Mes analyses](captures/guide/20-mes-analyses.webp)

## 9. Apprendre dans l'Académie

Trois parcours : Débutant, Intermédiaire et Avancé. Une leçon explique un mécanisme, propose un schéma à manipuler, puis un quiz et un exercice dans le simulateur. **Un mot à comprendre ?** répond à une question de vocabulaire à partir du glossaire.

![Académie](captures/guide/21-academie.webp)

**Ma progression** montre vos leçons validées, vos scores et vos compétences. Une leçon est validée à 80 % de bonnes réponses. Un quiz se refait, et le meilleur score est gardé.

![Ma progression](captures/guide/22-progression.webp)

**Scénarios de marché** rejoue une crise réelle. Vous tradez pendant le scénario, puis vous lisez un débriefing. Vous pouvez aussi défier l'agent sur la même crise. **Stratégies avancées** couvre la couverture et le trading de paires.

## 10. Concourir dans l'Arène

Inscrivez-vous à un concours pour recevoir un portefeuille dédié. Tout le monde part du même capital, sur les mêmes dates.

![Classement d'un concours](captures/guide/26-classement.webp)

Le score corrige le rendement du risque pris : `score = rendement − ½ × baisse maximale`. L'onglet **Défis et badges** propose aussi des objectifs personnels.

## 11. Stress testing bancaire

*Pour les analystes.* La question : **cette banque résiste-t-elle au scénario ?**

![Résultat d'un stress test](captures/guide/30-stress-test.webp)

**Comprendre** commence par le principe en un schéma : **Banque + Scénario → Moteur → Résultat**, et les trois origines d'un scénario (une crise rejouée, un scénario publié, le vôtre). Chaque indicateur y dit sa définition, son seuil et d'où il vient.

1. Choisissez un scénario et son niveau : **Faible**, **Modéré** ou **Sévère**. Ses trajectoires sur trois ans s'affichent, une par variable.
2. Choisissez les banques : les groupes de la BCT, onze banques cotées (BIAT, BNA, STB, BT, UIB, ATB, UBCI, Attijari, Amen Bank, BH Bank et Wifak Bank, la seule islamique) et, avec **Ajouter une banque européenne**, une banque du stress test de l'EBA.
3. Lancez : la préparation s'affiche étape par étape (données, scénario, projection, analyses), puis l'**espace de résultats** s'ouvre. Vous pouvez quitter la page : une notification vous ramène aux résultats.

Les années sont les vraies : les bilans de fin 2024, puis 2025, 2026 et 2027.

L'onglet **Crises** rejoue des crises réelles (Asie 1997, Tunisie 2011, zone euro, Covid…) sur les chiffres publiés du pays touché ; un clic ouvre sa fiche : récit, causes, effet sur les banques, chiffres sourcés, frise et références.

Dans **Scénarios**, les variables sont liées : quand le tourisme baisse, la croissance suit, puis le chômage, selon des relations estimées sur les séries publiées. Le graphe dit lesquelles sont retenues et pourquoi les autres ne le sont pas. Décochez **Déduite** pour fixer une variable vous-même.

Un clic sur le nom d'une banque ouvre sa **fiche** : pays, type, statut, taille, ratios, résultats passés, et pour chaque chiffre s'il est **lu** (avec sa page), **calculé** ou **estimé** (avec sa méthode). **Notre modèle face à l'EBA** compare, banque par banque, notre baisse de CET1 à celle publiée par l'EBA, et dit l'écart et sa raison. Le bouton **Avant : notre chaîne** / **Après : recalée** montre la même comparaison après un recalage sur les expositions publiées de chaque banque ; chaque banque y est prédite par un modèle qui ne l'a pas vue, et le tableau dit l'avant et l'après sous quatre validations. Sous **D'où vient le gain, et sa limite** : le gain vient surtout du résultat avant provisions, et le recalage ne s'applique qu'aux banques européennes. **Cotées, non testées** montre la BTE, dont le ratio de solvabilité publié est déjà négatif, avec ses chiffres et la raison.

Chaque terme technique a sa bulle **ⓘ** : définition, valeur ici, seuil, pourquoi il compte, et un repère **Critique**, **Important** ou **Informatif**. Le **Rapport PDF** reprend tout, en douze parties, lexique compris.

**Scénarios et seuils** (administrateur, dans la même section) publie un scénario pour tous les analystes et règle les seuils des zones. Chaque seuil dit s'il vient d'une règle de la BCT (la solvabilité, 10 %) ou d'un repère de lecture.

Les chiffres des banques cotées viennent de leurs états financiers publiés au CMF ; ceux des groupes, de la BCT ; ceux des banques européennes, de l'EBA. Les trois banques islamiques A, B et C restent **synthétiques**, et l'écran l'indique. Les scénarios sont **simulés**.

Une banque islamique ne réagit pas comme une banque conventionnelle : les titulaires de comptes participatifs absorbent une part des pertes. La carte **Quel type de banque encaisse le mieux ?** compare les deux.

## 12. Actuariat

*Pour les analystes.* La question : **ce produit d'assurance est-il bien tarifé ?**

| Onglet | Ce qu'il permet |
|---|---|
| Produits | créer un produit : garanties, franchise, plafond, chargements |
| Tarification | entraîner un tarif, le comparer à une prime unique, calculer une prime |
| Marges | mesurer ce qu'un produit rapporte, par segment, et simuler un changement |
| Sinistralité | estimer la probabilité d'un sinistre |
| Provisions | Chain-Ladder, Bornhuetter-Ferguson et erreur de Mack |
| Risques | simuler la charge totale et la probabilité de ruine |

![Marges d'un produit](captures/guide/31-marges.webp)

Les marges se mesurent sur des contrats que le tarif n'a jamais vus. **Et si ?** change le tarif ou la franchise, à portefeuille égal. Si les sinistres observés dépassent les primes, l'écran annonce un **produit déficitaire**.

## 13. Administrer la plateforme

*Pour les administrateurs.* Le tableau de bord répond à : **comment va la plateforme ?**

![Tableau de bord de l'administrateur](captures/guide/40-tableau-de-bord-admin.webp)

| Écran | Ce qu'il permet |
|---|---|
| Utilisateurs et rôles | inviter, désactiver, changer un rôle, voir les permissions |
| Données de marché | masquer un instrument, corriger ses textes, gérer les flux, voir l'état des sources |
| Paramètres de simulation | changer de mode, régler les modèles de prix, les courbes et les coûts |
| Scénarios | publier les scénarios de marché et de stress |
| Contenus pédagogiques | écrire et publier des leçons (aussi pour le formateur) |
| Modèles d'IA | comparer, activer, ré-entraîner |
| Résultats | retrouver tout ce qui a été calculé, par qui et quand |
| Statistiques | clients actifs, ordres, usage des modules |
| Supervision | santé des services et des sources, requêtes coûteuses |
| Journal d'audit | toutes les actions sensibles, chaînées et vérifiables |

Un administrateur **ne peut pas créer un instrument** : ce serait inventer un actif réel. Un instrument n'entre que par l'import du catalogue, à partir des listes officielles.

![Journal d'audit](captures/guide/47-journal-d-audit.webp)

## 14. Questions fréquentes

**Pourquoi mon ordre attend-il ?** La place est fermée. Un ordre « jour » vaut pour la prochaine séance.

**Pourquoi mon ordre est-il refusé ?** Il dépasse une limite de risque, ou vos liquidités ne suffisent pas. Le message donne la raison. Vous réglez vos limites sur la page du portefeuille, dans la carte des limites de risque.

**Pourquoi un cours est-il « Simulé » ?** Aucune source autorisée n'existe pour cet instrument, ou la source est indisponible. C'est le cas de la Bourse de Tunis.

**Pourquoi la prévision de l'IA est-elle si prudente ?** Sur un marché presque efficient, prévoir une variation est très difficile. L'écran le montre au lieu de le cacher.

**Puis-je remettre mon portefeuille à zéro ?** Oui, avec **Réinitialiser**. Un portefeuille de concours ne se réinitialise pas.

**Comment supprimer mon compte ?** Dans **Mon profil**. Vous pouvez aussi y exporter vos données.

## 15. Exporter son historique

Dans **Historique**, **Exporter en CSV** télécharge toutes les transactions des filtres choisis, une ligne par exécution. Le fichier s'ouvre tel quel dans Excel en français.

Chaque ligne donne :

- la date et l'heure dans votre fuseau, avec le fuseau ;
- l'instrument : symbole, nom, ISIN, classe, place, devise ;
- l'ordre : sens, type, validité, quantité, prix demandés et obtenu ;
- les coûts : fourchette, glissement, frais ;
- les montants dans les deux devises, le taux de change ;
- le résultat réalisé, la position et les liquidités après ;
- le feu de risque au moment de l'ordre, et son origine.

Une ligne « Total » par devise termine le fichier. **Dictionnaire des colonnes** télécharge la définition de chaque colonne. Pour les ordres d'avant le 17/11/2026, la nature du cours et le feu n'ont pas été enregistrés : le fichier écrit « non enregistré ».

## 16. Structuration : portefeuilles modèles et politiques

Dans **Laboratoire › Structuration** :

- **Portefeuilles modèles.** L'analyste compose un modèle (des instruments et leur part, 100 % en tout) et le compare aux autres : volatilité, VaR, perte maximale, lignes effectives, ratio de diversification. Publié, il est lu par tous ; personne ne trade à votre place, vous vous en inspirez.
- **Politiques.** L'analyste propose des limites de répartition (par secteur, zone, classe, devise ou instrument) ; l'administrateur les valide ou les refuse. Validée, une politique s'adopte pour un de vos portefeuilles personnels : ses règles deviennent ses limites. Aucun ordre n'est passé.
- **Produits structurés** (analyste). Un capital garanti ou un reverse convertible, sur une vraie action, décomposé en obligation et options, avec ce qu'il rend à l'échéance.

## 17. La Salle des jeux : briefing et durée

**Passer le test de niveau** (facultatif) : 16 questions, environ cinq minutes. Le résultat dit à quel niveau commencer. Les niveaux d'avant restent ouverts, et rien de ce que vous avez réussi ne change. Le test se repasse après 24 heures ; seul votre meilleur départ compte.

**Jouer** ouvre d'abord le **briefing** :

- le contexte ;
- l'objectif ;
- les règles ;
- la perte permise ;
- ce qu'il faut surveiller.

Choisissez ensuite la durée, de 15 à 30 minutes. Plus longue, une partie inventée ou simulée a plus de séances. Une crise réelle garde ses vraies séances : seule l'horloge ralentit. La vitesse « Durée choisie » finit la partie à l'heure. À la fin, le rapport ajoute la leçon du niveau, le nombre d'ordres passés et la durée jouée.

## 18. Animer un concours (formateur)

1. **Nouveau concours** : titre, règles, dates, capital. Il naît **brouillon** : les élèves ne le voient pas.
2. **Publier** le rend visible.
3. Sur sa page, **Nouvelle annonce** écrit un message lu par tous.

L'Arène range les concours par mois, puis les concours passés. Le classement donne, pour chaque participant, le rendement, la perte maximale, le Sharpe (dès cinq jours) et les ordres exécutés.

Chaque concours a ses garde-fous :

- les inscriptions ferment dans le dernier cinquième du concours ;
- un portefeuille de concours passe au plus 50 ordres par jour.

## 19. Dali, page par page et en plein écran

Dans le panneau de Dali, **Comment lire cette page ?** montre :

- le but de la page ;
- ses blocs dans l'ordre (un clic y mène) ;
- la nature de ses données ;
- les sources qu'elle cite.

Le bouton en haut du panneau ouvre Dali **en plein écran**, avec ce qu'il sait faire et ce qu'il ne fait jamais. Il ne donne jamais de conseil en investissement.

