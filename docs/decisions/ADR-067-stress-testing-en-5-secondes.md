# ADR-067 — Le stress testing compris en 5 secondes

- **Statut :** accepté le 12/11/2026, décisions prises en autonomie (demande du 12/11/2026, [`docs/demandes/2026-11-12-identite-tableau-de-bord-clarte.md`](../demandes/2026-11-12-identite-tableau-de-bord-clarte.md), lot 4).
- **Exigences :** **EXT-91** ; ST-RES-01 à ST-RES-07, EXT-69, EXT-70, EXT-71 ; EXT-87 (peu de texte).
- **Liens :** guide « Comprendre » ([ADR-061](ADR-061-academie-salle-des-jeux-arene-guidees.md) et lot D du 11/11/2026) ; seuils et leur base (EXT-71) ; calculs longs par job (ADR-002 D8).

## Contexte

L'écran ouvrait sur un titre-question et un formulaire : il fallait lire plusieurs cartes pour savoir ce qu'il faisait et si une banque tenait. La demande fixe un critère simple : une critique indépendante doit répondre « oui » à « Après 10 secondes, peux-tu dire ce que fait cette page ? ».

## D1 — En entrant

Sous l'en-tête commun, une carte : la phrase de la demande, mot pour mot (« On simule une crise sur une banque pour voir si elle reste solide. »), le schéma Banque → Crise (choc) → Effets sur ses indicateurs → Verdict, et le bouton « Démo guidée ». La ligne d'objectif de l'en-tête ne répète plus la phrase : « Choisir une banque et une crise, puis lire le verdict. » Sur téléphone, les quatre étapes passent en deux colonnes sans flèches pour tenir sur un écran (`StepChain`, option partagée).

## D2 — La règle du verdict

| Verdict | Quand |
|---|---|
| **Fragile** | la solvabilité passe sous le minimum réglementaire de la BCT (10 %), ou la liquidité sous son seuil (repère de lecture), à un moment du scénario |
| **Résiste** | sinon |

Un autre indicateur entré en zone rouge (rentabilité, créances douteuses…) **ne change pas le verdict** : il est écrit « À surveiller », en mots simples, avec son année et sa valeur. Première version : « Fragile » dès qu'un indicateur, quel qu'il soit, entrait en zone rouge (comme l'alerte de vulnérabilité ST-MDL-04). Sur la plateforme réelle, la démo affichait alors « Fragile » à cause du ROA, avec une solvabilité de 10,7 % et une liquidité de 12,6 % au-dessus de leurs seuils : la critique a relevé cinq signaux contradictoires. Le verdict repose désormais sur les deux chiffres qu'il affiche. L'alerte de vulnérabilité (zone rouge, tous indicateurs) reste plus bas, inchangée.

Sous le verdict : la solvabilité et la liquidité « au départ → au plus bas », le seuil écrit en clair (« Minimum réglementaire : 10,0 % » ou « Repère de lecture »), la définition et la base du seuil derrière ⓘ (texte du guide de risk-lab).

## D3 — La démo guidée

Un vrai stress test, lancé comme les autres (job de risk-lab, il rejoint « Mes analyses ») : la hausse des taux (`RATE_SHOCK`) sur les banques conventionnelles tunisiennes, profil calculé d'après la BCT, plutôt qu'une banque fictive. Les étapes se montrent une par une, une phrase courte chacune, calculée sur le résultat :

1. « Les 19 banques conventionnelles tunisiennes, vues comme une seule : solvabilité de 14,5 %. »
2. « Crise : hausse des taux, de 2025 à 2027. »
3. « Sa solvabilité tombe à 10,7 % au plus bas (minimum 10,0 %). »
4. « Résiste : solvabilité et liquidité restent au-dessus de leurs seuils. » (chiffres de la plateforme le 12/11/2026)

Puis la carte du verdict. Les étapes à venir affichent « … » ; à la dernière, le bouton « Étape suivante » disparaît.

## D4 — Le détail reste où il était

Variables, formules, sources et modèles restent dans les onglets (Comprendre, Scénarios, Modèles, Banques) et derrière ⓘ ; dans un résultat, le verdict vient d'abord, le reste suit dans l'ordre habituel. Le groupe « Modèles » du formulaire devient « Scénarios types » (ce sont des scénarios, l'onglet « Modèles » parle des modèles statistiques).

## Critique indépendante

« Oui » à 1 440 et à 390 px. Ses remarques corrigées : chiffres du verdict qui se chevauchaient, verdict incohérent avec les chiffres (D2), phrase « ROA sous 0,0 % », seuil peu visible, « une banque » pour un groupe de 19, étapes de largeurs différentes qui sautaient pendant la démo, schéma trop long sur téléphone, entrée active de la barre latérale hors de vue, barre rouge pleine pour un écart affiché « 0,0 pt ». Non corrigée, à valider : un scénario nommé « test », publié pour tous, visible dans le formulaire (une donnée de la plateforme, jamais supprimée sans accord, règle d'or 10).

## Conséquences

- La page dit ce qu'elle fait avant toute lecture ; la démo montre un calcul réel en quelques secondes.
- Une seule règle de verdict, écrite ici et testée (`verdict.test.ts`).
