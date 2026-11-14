# ADR-080 — Académie de niveau professionnel : couvertures, leçons illustrées et guidées, progression

- **Statut :** accepté le 14/11/2026, décisions prises en autonomie (demande du 14/11/2026 au soir, [`docs/demandes/2026-11-14-design-academie-dali.md`](../demandes/2026-11-14-design-academie-dali.md), lot 3).
- **Exigences :** EXT-111, EXT-112, EXT-113, EXT-114.
- **Prolonge :** [ADR-079](ADR-079-fondations-visuelles-application.md), ADR-023, ADR-027, ADR-061.

## Ce qui existait déjà, et reste

Une leçon avait déjà :
- un plan en étapes ;
- des sections avec « À retenir » ;
- un schéma à manipuler ;
- un exemple chiffré ;
- un quiz dont chaque réponse est expliquée après la correction ;
- des exercices vérifiés dans le simulateur (EXT-31) ;
- « Essayer dans le simulateur ».

L'Arène, la Salle des jeux et les scénarios avaient leur guide pas à pas (EXT-83). Ce lot les met en valeur au lieu de les refaire.

## D1 — Chaque parcours a sa couverture (EXT-111)

La couverture d'un parcours montre :
- l'image du parcours en grand (720 px, 16:9) ;
- son niveau, son nombre de leçons et sa durée totale ;
- la barre de progression et les compteurs ;
- **une seule action**, « Continuer : <la prochaine leçon conseillée> ».

Ce bouton est secondaire : le seul bouton principal de la page reste « Votre prochaine étape » (docs/02 §11). Les leçons suivent la couverture.

## D2 — Une leçon illustrée et guidée (EXT-112)

- **Une image par leçon**, choisie pour son sujet parmi les images d'archive libres du site : la monnaie pour les devises, les joueurs d'échecs pour les options, la chambre forte pour le risque, la machine à calculer pour les coûts. Elle est montrée à côté du titre quand l'en-tête a la place (880 px, ADR-079), et la vignette de la ligne d'objectif s'efface alors.
- **Le plan numéroté reste collé en haut** pendant la lecture et marque l'étape en cours (`SectionNav`). Le titre « Votre parcours » reste dans la page, hors de la bande collée ; sans lui, le premier écran dépassait le budget de 120 mots (122, test bloquant).
- **Limite assumée :** une image différente pour **chaque étape** d'une leçon demanderait un contenu illustré écrit étape par étape, avec des images libres et pertinentes pour chacune. Les leçons gardent leur schéma à manipuler, une étape sur sept ou huit. C'est noté pour la suite, sans être fabriqué.

## D3 — La progression d'un coup d'œil (EXT-114)

« Ma progression » s'ouvre sur trois grands chiffres :
- les leçons validées sur le total de tous les parcours ;
- les compétences acquises ;
- les badges gagnés sur les défis, seulement si le rôle concourt dans l'Arène.

Puis vient le détail par parcours. Les chiffres viennent tous de l'API ; ils sont les mêmes que sur le profil.

## Conséquences

- Nouveaux composants : `ProgressHighlights`, `useMyBadges` ; `BannerImage` exporté.
- Tests : `ProgressHighlights.test.tsx` (calcul à la main), `LessonPage.test.tsx` (plan), budgets de mots des leçons verts à toutes les largeurs.
