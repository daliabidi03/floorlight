# ADR-092 — Dali après la mesure du 17/11 : corriger la compréhension sans toucher aux prompts

- **Statut :** accepté le 17/11/2026, décisions prises en autonomie (mission [`docs/demandes/2026-11-17-produit-reel.md`](../demandes/2026-11-17-produit-reel.md), lot D).
- **Exigences :** EXT-149, EXT-150, EXT-151.
- **Prolonge :** ADR-078 (Dali en RAG), ADR-084 (mesure et rejeu).

## Le constat (mesure du 17/11, 29 tours faux sur 96)

L'enregistrement des réponses du modèle (`dali/recording/answers.jsonl`) montre trois erreurs de **compréhension**. La recherche et la rédaction n'y sont pour rien :

| Erreur | Exemple réel | Ce que le modèle a compris |
|---|---|---|
| Une définition lue comme un chiffre | « c koi le p&l latent » | « le P&L latent de **mon portefeuille** » (données du compte) |
| | « ok ama chnowa el volatilité » | « la volatilité **actuelle** de l'action Tesla » → « je ne sais pas » |
| | « ok, w chnowa el inflation » | « l'inflation **actuelle** en Tunisie » → « je ne sais pas » |
| Son propre compte lu comme celui d'un autre | « comment supprimer mon compte » | données d'une autre personne → refus |
| Du français abrégé lu comme de la derja | « kesk la diversificasion » | réponse en derja |

## D1 — Une correction après la compréhension, pas un nouveau prompt

| Option | Pour | Contre |
|---|---|---|
| **Un garde-fou déterministe après la compréhension (`DaliUnderstandingGuard`, retenue)** | vérifiable sur le message lui-même ; testé sur les compréhensions réellement rendues ; le rejeu des 62 tours justes reste entier | ne corrige que ce qu'on sait reconnaître |
| Réécrire le prompt de compréhension | corrigerait peut-être plus | change chaque prompt : tout l'enregistrement est perdu, plus aucune preuve sans quota, et rien ne dit que les 67 tours justes le restent |

**Les trois règles, chacune avec sa condition :**

1. **Définition.** Le message demande une définition (« c'est quoi », « c koi », « chnowa », « what is »…), même dans une suite : « et le réalisé ? » après « c koi le p&l latent ». Il ne parle pas de ses propres données. Si le modèle l'a lu comme une donnée du compte, ou comme un chiffre du moment (« actuel », « de mon »…), la question redevient : « que veut dire ce terme ? ».
2. **Son compte.** « mon compte », « my account », « compte mte3i », sans autre personne nommée : question sur le site.
3. **Langue.** La derja n'est retenue que si un mot de derja est là. Sinon, et s'il y a au moins deux mots outils du français (« la », « on », « pr », « cmt », « kesk »…), la langue est le français. « ma fhemt chay », sans mot français, garde la derja du modèle.

Une compréhension juste n'est jamais touchée (test).

## D2 — Le rejeu reste la preuve, sans quota

- Les 62 tours justes rejoués passent, à l'identique.
- Les 9 tours faux que la correction change de chemin sont nommés dans `DaliReplayIntegrationTest`. Ils sont rejoués **sans le modèle** : ils ne peuvent plus prendre une réponse enregistrée pour un autre tour, ce qui a été constaté avec C13.3.
- La prochaine mesure réelle les juge (la nuit, une seule fois, quota plein).
- **Deux tours justes dont la page a changé** (C27.2 sur le classement de l'Arène, C28.1 sur la façon de réussir un niveau) sont nommés à part, comme les tours de la recherche par le sens. La réponse enregistrée décrit l'ancienne page. Surtout, elle cite ses passages par leur rang dans une liste que le lot E a changée : rejouée, elle attribuerait le texte au mauvais passage. Ni rejoués ni jugés par le rejeu ; la mesure réelle les réenregistre, et les deux listes se vident alors.

## D3 — « Comment lire cette page ? » se lit sur la page, sans le modèle (EXT-150)

| Option | Pour | Contre |
|---|---|---|
| **Lire la page affichée (retenue)** | toujours juste et immédiat ; aucun quota ; une page qui change se relit d'elle-même ; chaque bloc est à un clic | ne dit que ce que la page montre |
| Demander au modèle | une réponse rédigée | peut se tromper de bloc ou de source, coûte du quota, et la mesure du 17/11 montre ses erreurs de source |

Ce qui est lu :

- le but de la page (`page-purposes.ts`) ;
- ses blocs dans l'ordre : les titres de niveau 2 qu'on voit ;
- la nature de ses données : les badges « Simulé », « Réel différé »… (`data-data-kind`) ;
- les sources qu'elle cite : ses liens vers un autre site.

Les questions proposées par page (EXT-119) restent dessous.

## D4 — Dali en plein écran (EXT-151)

- `/dali`, ouvert depuis le panneau (bouton « Ouvrir Dali en plein écran ») pour tout compte connecté, hors du menu : les menus par rôle ne changent pas.
- La conversation est le même composant que celui du panneau (`DaliChat`) : mêmes vérifications, même historique (« Mes conversations »).
- À côté : ce que Dali sait faire, et ce qu'il ne fait jamais (conseil, chiffre inventé, données d'un autre).

## Ce qui n'est pas corrigé ici, avec la raison

| Point | Raison |
|---|---|
| 14 tours « autre source que celle attendue » | La plupart des sources citées sont justes mais pas celles de la liste (le guide de compréhension au lieu du glossaire). Changer l'ordre des passages change les prompts des tours justes : à mesurer d'abord, en une seule mesure réelle avec quota. |
| Suites sans sujet trouvé (« elle ouvre à quelle heure ? », « pourquoi elle bouge ») | La compréhension est juste, c'est la recherche qui ne trouve pas : à traiter avec la mesure réelle. |
