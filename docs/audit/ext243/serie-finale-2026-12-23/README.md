# Série intégrale du 23/12/2026 (pile isolée `floorlight-ext243`)

- Série complète : 313 parcours réussis, 2 échecs, 342 ignorés, 8 non lancés (le projet `request-budget`, bloqué par les deux échecs).
- Échec `strategies.spec.ts` : la touche Échap ne fermait pas le détail de la stratégie. Explication retenue, déduite du code : un avis d'ordre exécuté arrivé entre-temps reçoit Échap en premier. Le parcours ferme désormais par le bouton « Fermer ».
- Échec `ai-data.spec.ts` : « Agent de trading » est replié sous « Préparation et sources ». Le parcours déplie le détail.
- Rejeu : les 2 parcours corrigés et les 8 de `request-budget` réussissent ; garde de provenance et fermeture des sessions à 0.
- Lighthouse (mobile) : tableau de bord 98, portefeuilles 99, stratégies 100 ; accessibilité 100 ; CLS 0.
- La pile habituelle a été restaurée (20 services en bonne santé).
