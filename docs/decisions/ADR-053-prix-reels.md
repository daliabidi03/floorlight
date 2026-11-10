# ADR-053 — Les prix réels : jamais un prix simulé pour un instrument qui a une source

- **Statut :** accepté le 10/11/2026, décisions prises en autonomie (programme de la semaine, lot B).
- **Exigences :** EXT-56, EXT-57, EXT-58, EXT-59, EXT-60 ; renforce la règle d'or 19, CTX-03, ADM-12.
- **Liens :** [ADR-010](ADR-010-sources-temps-reel.md) (sources, D3 et D4 remplacés en partie), [ADR-016](ADR-016-catalogue-de-500-instruments.md) D10 (paliers, corrigé), [ADR-034](ADR-034-valeurs-de-marche.md) (quatre natures, D6 remplacé), [ADR-014](ADR-014-donnees-officielles.md) (courbes officielles), audit [`docs/audit-provenance-prix.md`](../audit-provenance-prix.md).

## Contexte

Coca-Cola (KO) et d'autres valeurs connues affichaient « Simulé » en mode Réel différé. Le 10/11/2026 à 12:03 UTC, sur la plateforme locale : **303 instruments simulés sur 1 105** (72,6 % de valeurs réelles), dont **229 avaient pourtant une source**. Trois causes, trouvées sur la plateforme réelle et reproduites par un test chacune :

1. **Un repli remplaçait le vrai prix par un prix simulé.** Quand un fournisseur se taisait (quota, panne), ou avant sa première réponse, ses instruments recevaient les prix du fil simulé. Après un redémarrage, ADR-034 D6 reprenait la dernière cotation de `quote:latest:*` ; or les parcours réels démarrent le fil en mode Simulé : cette clé contenait alors un prix simulé, et le redémarrage le gardait. Les 12 paires du dinar (BCT) sont restées simulées des heures, la BCT répondant pourtant (HTTP 200).
2. **La question groupée de Yahoo omet un symbole sans cours de 5 minutes ce jour-là**, et l'omis comptait comme relevé. KVUE, ZR=F et INR=X n'avaient donc jamais de vrai cours, alors que la question détaillée en donne un.
3. **Les instruments « regardés » étaient exclus des paquets.** Ils n'avaient que la question détaillée, une toutes les 4 secondes. Avec 680 instruments regardés (positions des comptes de démonstration), chacun n'était relu que toutes les 45 minutes : KO gardait la clôture de la veille 20 minutes après l'ouverture de New York.

## D1 — Un instrument qui a une source n'a jamais de prix simulé

| Option | Pour | Contre |
|---|---|---|
| Garder le repli sur le simulé (ADR-010 D3) | un prix bouge toujours | un faux prix à la place d'un vrai : contraire à la règle d'or 19 |
| Ne plus rien afficher | rien de faux | écrans vides, ordres impossibles, graphiques coupés |
| **Garder le dernier vrai cours, daté, marqué « fil interrompu », retenue** | vrai, daté, honnête | le prix ne bouge plus pendant l'interruption |

- **Au démarrage**, le fil reprend le dernier vrai cours de chaque instrument servi : la clé `quote:real:*` (écrite pour chaque vraie cotation, jamais pour une simulée), sinon la dernière journée réelle en base. Sans aucun vrai cours connu, rien n'est publié pour lui jusqu'à la première réponse.
- **Quand un fournisseur se tait**, le dernier vrai cours de chacun de ses instruments est republié une fois avec `feedInterruptedSince` (l'heure du début de l'interruption). La première vraie réponse l'efface.
- **Aucun mouvement simulé n'est ajouté à un vrai prix** : le fil simulé interne ne publie que pour les instruments sans source.
- **L'état du fil reste « Réel différé »** même si tous les fournisseurs se taisent. L'interface dit « Fil interrompu » (badge, bandeau, horloge, fiche : « Fil interrompu depuis le … : Yahoo Finance ne répond plus. Voici son dernier vrai cours, du …. Aucun prix simulé ne le remplace. »). « Simulé (repli) » disparaît.

**Limite connue :** pendant une interruption, un ordre au marché s'exécute au dernier vrai cours, dont l'heure est affichée. Avant, il s'exécutait sur un prix simulé. Refuser les ordres sur un cours interrompu est une décision de trading, notée au journal pour le lot F (Trader).

## D2 — La santé de chaque source dans Supervision

Chaque fournisseur publie le nombre d'instruments qu'il couvre, combien ont un vrai cours, et les symboles qu'il dit ne pas connaître. Supervision affiche « 990 vrais cours sur 990 instruments couverts » sous la dernière réception, « Fil interrompu (quota atteint) : ses instruments gardent leur dernier vrai cours, jamais un prix simulé. » pendant une interruption, et « Symboles inconnus de ce fournisseur : … » sinon.

## D3 — La question groupée corrigée, sans dépenser plus de questions

- **Symbole omis sans aucun vrai cours** : question détaillée aussitôt, après les instruments regardés.
- **Symbole omis dont le vrai cours a plus de 4 jours** (valeur suspendue ou retirée de la cote, comme KVUE) : une question détaillée par heure au plus ; elle donne sa vraie heure.
- **Symbole omis avec un vrai cours récent** (place pas encore ouverte, week-end, jour férié) : il garde ce cours jusqu'au paquet suivant, sans question de plus. Une première version envoyait tous les omis en question détaillée : au redémarrage avant l'ouverture de New York, des centaines de questions inutiles retardaient les vrais cours. Trouvé sur la plateforme, couvert par `test_a_symbol_left_out_with_a_recent_real_price_keeps_it_without_any_extra_question`.
- **Symbole inconnu (HTTP 404)** : il ne concerne que son instrument, jamais le fournisseur entier (pas de repli) ; il est nommé dans Supervision et l'audit.

## D4 — Les instruments regardés vont aussi dans les paquets

Les paquets relisent tous les instruments au même rythme (3 minutes place ouverte, 1 heure place fermée), regardés compris. La question détaillée reste un plus pour les regardés (plus haut, plus bas, volume), toutes les 60 secondes au mieux. **Remplace** la règle d'ADR-016 D10 qui réservait les regardés à la question détaillée.

## D5 — La nature de chaque valeur, et la raison exacte d'un prix simulé

- `domain/price_provenance.py` range chaque cotation dans une des quatre natures d'ADR-034 : **officielle** (BCT), **différée** (Yahoo), **calculée** (courbe officielle), **simulée**.
- Un instrument sans source porte sa raison, donnée par market-engine (`simulatedReason`) et lue dans la bulle ⓘ : la Bourse de Tunis vend ses données sous contrat (ADR-010) ; les BTA n'ont ni cotation gratuite en séance ni courbe officielle quotidienne en données ouvertes (ADR-014).
- `task audit:prices` imprime le relevé de la plateforme qui tourne : natures par classe d'actif et par place, raison de chaque instrument simulé, vrais cours de plus de 5 jours.

## D6 — Marchés : la part de valeurs réelles et le filtre « Nature de la valeur »

En haut de la liste : « 93,3 % de valeurs réelles » (part du catalogue entier, que les filtres ne changent pas) et un raccourci « Voir les instruments simulés ». Dans la fenêtre des filtres : Officielle, Différée, Calculée, Simulée, chacune avec son nombre d'instruments, filtrées par le serveur comme les autres filtres (`?nature=differee` dans l'adresse).

## D7 — Les sources officielles demandées, et pourquoi aucune n'est ajoutée comme cours

Le programme demande les taux de référence de la BCE et de la BCT, les séries EIA et FRED, les courbes du Trésor américain, de la BCE et de la Bundesbank. État après D1 à D4 :

| Classe | Réel | Source actuelle |
|---|---|---|
| Devises | 44 sur 44 | Yahoo (32 paires, différées) ; BCT (12 paires du dinar, officielles) |
| Matières premières | 25 sur 25 | Yahoo (contrats à terme, différés) |
| Obligations | 29 sur 31 | courbes officielles du Trésor américain, de la BCE et de la Bundesbank (ADR-014) ; les 2 BTA restent simulés |

- **Taux de référence de la BCE, séries EIA et FRED : non ajoutés comme cours.** Ces classes sont déjà entièrement réelles, avec des cours différés de quelques minutes ; une valeur quotidienne les remplacerait par une valeur moins fraîche. Leur seul usage serait un repli officiel pendant une interruption de Yahoo ; D1 y répond déjà par le dernier vrai cours. Reporté, avec cette raison, dans la liste du lot.
- Les courbes du Trésor, de la BCE et de la Bundesbank servent déjà les 29 obligations calculées.
- Les 74 instruments simulés restants (71 actions et l'indice de la Bourse de Tunis, 2 BTA) n'ont aucune source gratuite et autorisée.

## Conséquences

- Avant / après sur la plateforme locale : 72,6 % de valeurs réelles à 12:03 UTC (303 simulés, dont 229 avec une source) ; 93,3 % à 14:22 UTC (74 simulés, tous sans source). Relevé complet dans l'audit.
- Les contrats changent : `feedInterruptedSince` (cotations de core-api), `instruments`, `realPrices`, `notFound` (état du fil, Supervision), `simulatedReason`, `priceNature`, `priceNatures`, `realShare` (catalogue).
- Tests qui reproduisent chaque défaut : `test_after_a_restart_the_last_real_price_replaces_a_simulated_one_left_behind`, `test_after_three_failures_the_last_real_price_stays_marked_as_interrupted`, `test_a_symbol_left_out_without_any_real_price_gets_a_detailed_question_that_gives_it`, `test_watched_instruments_also_ride_in_batches_at_the_batch_rhythm`.
