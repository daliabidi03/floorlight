# ADR-035 — L'administrateur gère les données de marché, il ne les invente pas

- **Statut :** accepté le 06/11/2026 (demande de l'utilisateur du 05/11/2026).
- **Exigences concernées :** ADM-02, CLAUDE.md règle d'or 19.
- **Liens :** `docs/01-cahier-des-charges.md` ADM-02 ; ADR-007 D20 (remplacé sur l'ajout d'instruments) ; ADR-014 D7, ADR-016, ADR-034.

## Contexte

ADM-02 demande que l'administrateur « gère » les données du marché et les actualités. L'écran permettait de créer un instrument de toutes pièces, avec un prix de départ saisi à la main et cinq ans d'historique synthétique. C'était inventer un actif réel, ce qu'interdit la règle d'or 19.

## D1 — Pas de création d'instrument

| Option | Pour | Contre |
|---|---|---|
| **Retirer la route et l'écran (retenue)** | le serveur refuse (405), rien à contourner | un nouvel instrument demande l'import |
| Masquer le bouton seulement | moins de code retiré | la route reste ouverte : le contrôle serait côté interface |
| Garder la création, marquée « Simulé » | souplesse | un actif imaginaire dans le catalogue réel |

Un nouvel instrument n'entre que par `task data:catalogue`, à partir des listes officielles, avec ses sources.

## D2 — Ce que l'administrateur garde

- **Activer ou masquer** un instrument. « Archiver » est le mot de l'écran pour masquer : rien n'est supprimé.
- **Corriger les textes descriptifs :** nom, description, secteur, unité, émetteur. Tout autre champ est refusé (`extra="forbid"`, 400).
- **Le symbole chez le fournisseur n'est plus modifiable :** il décide d'où vient le cours. Le changer à la main pouvait rattacher une action à la cotation d'une autre.
- **Gérer les flux d'actualités et les sources**, comme avant.

## D3 — Relancer une mise à jour

| Option | Pour | Contre |
|---|---|---|
| **Une table `data_refreshes`, lue par les processus (retenue)** | même transaction que l'audit ; une demande n'est prise qu'une fois ; la dernière relance reste lisible | jusqu'à une minute d'attente |
| Un message Redis | immédiat | perdu si le processus redémarre, invisible dans l'audit |
| Lancer la collecte dans la requête | réponse directe | plusieurs minutes dans un appel HTTP, contraire à CLAUDE.md §5 |

Deux mises à jour : actualités et données officielles. Les cotations n'ont pas de bouton : leur fil est continu, et Yahoo limite le rythme des questions.

## D4 — L'état de chaque source

`source_state` classe chaque source : à jour, en retard, jamais relevée, import ponctuel ou calcul interne. Les fenêtres sont fixées en code : 2 heures pour un flux RSS, 2 jours pour un calendrier, 4 jours pour un fournisseur, 8 jours pour un indicateur officiel. Elles valent environ deux passages manqués. La dernière réponse d'un fournisseur en direct vient de l'état publié par le fil.

## D5 — Aucun instrument sans lien

`links_for` donne toujours au moins un lien, vérifié par un test sur tout le catalogue. Sans site propre, l'instrument renvoie à sa place, et `link_note_for` dit pourquoi. Les BTA tunisiens renvoient à la BCT et à la Bourse de Tunis : le site du ministère des Finances a un certificat invalide.

**Remplace** `NO_OFFICIAL_LINK` et `noOfficialLinkReason`.

## D6 — D'où vient l'historique

`history_ranges` compte désormais les séances et date la dernière écriture : la fiche ne relit aucune bougie. Chaque fiche dit la source nommée, la période, le nombre de séances, la dernière mise à jour et la page officielle où consulter l'historique.

**La page officielle est celle de la place, pas celle du titre.** Un lien direct par instrument demanderait une règle d'adresse par place, invérifiable sur mille instruments. La page d'une obligation suit sa courbe, celle d'une paire sa banque centrale.

Ces pages entrent dans le contrôle automatique des liens (`all_links`).

## Conséquences

- Les tests de création et le domaine `instrument_definition` qui les servait sont retirés ; il n'en reste que les paramètres de départ du catalogue.
- La page d'historique de la NSE refuse les robots : elle est donnée telle quelle, et la fiche dit « le site refuse les robots ». Les autres pages ont répondu au contrôle du 06/11/2026.
