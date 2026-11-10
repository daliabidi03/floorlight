# ADR-052 — Notifications, préférences, alertes de prix et annonces

- **Statut :** accepté le 09/11/2026, décisions prises en autonomie (demande du 09/11/2026, partie 4).
- **Exigences :** EXT-53, EXT-54, EXT-55 ; renforce UI-08, ADM-01, SEC-07.
- **Liens :** [ADR-002](ADR-002-architecture.md) D6 (événements internes), D8 (jobs) ; [ADR-007](ADR-007-marches-et-donnees.md) D12 (boîte d'envoi d'audit) ; [ADR-051](ADR-051-connexion-sociale.md) D6 (e-mails de sécurité).

## Contexte

La demande : une cloche avec le nombre de non lues ; des notifications enregistrées en base et poussées en temps réel pour l'ordre exécuté ou rejeté, le stop déclenché, l'alerte de prix, le job terminé (backtest, stress test, entraînement), le niveau réussi ou débloqué, le résultat de concours, la sécurité et l'annonce ; un panneau (lu, tout lu, filtre par type, lien) ; une page « Toutes les notifications » ; des préférences par type (application, e-mail, désactivé) ; des annonces de l'administration à tous ou à un rôle, avec l'historique des envois ; tout audité.

## D1 — Un module `notifications` dans core-api, nourri par des événements

| Option | Pour | Contre |
|---|---|---|
| **Module `notifications` de core-api ; chaque module publie un événement métier, le module l'écoute, retenue** | les modules ne se connaissent pas (Spring Modulith le vérifie) ; même chemin que l'audit ; la cloche et le WebSocket sont déjà dans core-api | un événement de plus par source |
| Appels directs des modules vers un service de notification | moins de types | chaque module dépend des notifications ; une erreur de notification ferait échouer un ordre |
| Service à part | isolement | un service de plus pour quelques tables ; règle « simple avant malin » |

L'écouteur est un `@ApplicationModuleListener` : il s'exécute **après** la validation de l'action, dans sa propre transaction, sur un fil à part. Une notification qui échoue n'annule jamais un ordre ; l'événement reste « non terminé » dans le registre `event_publication` (déjà en base depuis V2, purgé de ses lignes terminées par `CompletedEventPurge`), où il se voit. Pas de relance automatique au démarrage (`republish-outstanding-events-on-restart`) : elle relancerait aussi les écouteurs existants (risque après l'ordre, poussées), pensés pour un seul passage. Les notifications sont écrites, puis poussées sur `/user/queue/notifications` après leur propre validation.

Les écouteurs tournent sur un petit groupe de fils nommé (`AsyncEventsConfiguration`, 2 à 4 fils), donné par un `AsyncConfigurer` et non publié comme bean : les autres injections d'exécuteurs ne changent pas (leçon d'ADR-017). Le niveau réussi arrive par l'événement `ExternalActionRecorded`, publié seulement pour les actions reçues des autres services : écouter toutes les actions d'audit aurait écrit une ligne du registre par action.

## D2 — Les sources

| Type | Source | Événement |
|---|---|---|
| Ordre exécuté · ordre rejeté · stop déclenché | trading | `OrderNotice` (ordre entièrement exécuté ; rejeté avec sa raison ; ordre stop dont le seuil est atteint ; stop-loss, take-profit ou stop suiveur déclenché) |
| Alerte de prix | notifications (D4) | prix reçu (`PriceChanged`) |
| Job terminé | jobs (relais Redis, ADR-002 D8) | `JobFinished` : backtests, stress tests, entraînements et calculs actuariels réussis ou échoués ; les calculs courts (explications, sentiments) n'en produisent pas |
| Niveau réussi (et le suivant débloqué) | market-engine | action `GAME_LEVEL_PASSED` livrée par la boîte d'envoi d'audit existante (ADR-007 D12), relue par core-api comme toute action externe : au moins une fois, sans doublon |
| Résultat de concours | challenges | `CompetitionFinished`, publié par le classement final (une notification par inscrit : rang sur nombre d'inscrits) |
| Sécurité | identity | `SecurityNotice` : nouvelle connexion, 2FA activée ou désactivée |
| Annonce | notifications (D5) | — |

## D3 — Les préférences

Pour chaque type : **Dans l'application** (par défaut), **Par e-mail** (dans l'application et par e-mail) ou **Désactivé**. « Par e-mail » garde la notification dans la cloche : la page « Toutes les notifications » reste l'historique complet. Le serveur applique le choix au moment de créer la notification ; aucune ligne n'est écrite pour un type désactivé.

**Sécurité :** l'e-mail d'alerte part toujours (ADR-051 D6), quel que soit le choix ; la préférence ne règle que la copie dans la cloche (« Par e-mail » vaut « Dans l'application »).

## D4 — Les alertes de prix (minimales)

Aucune alerte de prix n'existait. Le strict nécessaire : sur la fiche d'un instrument, « M'alerter si le cours passe au-dessus de… / au-dessous de… » ; une alerte se déclenche une fois puis s'éteint ; 20 alertes actives au plus par compte ; refusée si le cours est déjà de l'autre côté du seuil (elle se déclencherait aussitôt). Les seuils actifs sont gardés en mémoire par symbole et comparés à chaque prix reçu : aucune lecture en base par cotation. Le déclenchement est écrit une seule fois (`triggered_at` nul → rempli).

## D5 — Les annonces

Une permission nouvelle, `announcements:send` (V72), au seul rôle ADMIN. Une annonce (titre 120 caractères, texte 2 000, texte brut, jamais de HTML) part à tous les comptes actifs ou aux comptes actifs d'un rôle ; chaque destinataire la reçoit selon sa préférence « Annonce ». L'historique montre chaque envoi, son public et le nombre de destinataires. Action d'audit `ANNOUNCEMENT_SENT`.

**Écrite d'un coup.** Une annonce à des centaines de comptes lit les préférences de tous en une requête, écrit les notifications en une insertion groupée, puis lit les nombres de non lues en une requête avant de les pousser. La première version, une notification après l'autre, prenait 12,6 s pour 205 traders sur la plateforme réelle (trouvé par `e2e/notifications.spec.ts`) ; le test `anAnnouncementToManyAccountsIsWrittenAtOnceAndFollowsEachChoice` couvre le chemin groupé et le respect de chaque choix.

## D6 — L'écran

| Choix | Pourquoi |
|---|---|
| Cloche dans la barre du haut, pastille du nombre de non lues (« 9+ » au-delà) | demandée ; la pastille dit le nombre aux lecteurs d'écran |
| Panneau : les 20 dernières, filtre par type, « Marquer comme lu », « Tout marquer comme lu », lien vers l'écran concerné | demandés ; le lien marque aussi la notification comme lue |
| Page `/notifications` : toutes, filtres par type et « non lues », pages de 50 | l'historique complet |
| Carte « Notifications » du profil : un choix par type | préférences |
| Écran d'administration « Annonces » : formulaire, aperçu du public, historique | annonces |
| Une notification qui arrive pendant qu'on regarde l'écran fait aussi un message discret (toast) | le temps réel se voit |

## D7 — Ce qui est gardé

Titre et texte courts, rédigés en français par le serveur, sans donnée personnelle d'un tiers ; lien interne seulement (commence par `/`). Rien n'est effacé automatiquement ; un compte supprimé perd ses notifications, ses préférences et ses alertes (`AccountErasure`).
