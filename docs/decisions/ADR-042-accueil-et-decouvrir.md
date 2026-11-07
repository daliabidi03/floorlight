# ADR-042 — Accueil et Découvrir pour tout le monde

- **Statut :** accepté le 07/11/2026 (lot 1, décisions prises en autonomie, à relire par l'utilisateur).
- **Exigences :** EXT-19, EXT-20, EXT-21, EXT-11.

## D1 — Le « ? » est un composant à part

`SourceHint` s'ouvre au survol et reste utilisé ailleurs sur l'accueil. La demande porte sur « Quatre marchés » : `FigureQuestion` (`shared/ui`) y ouvre la même fiche `SourceCard` au clic seulement, avec le Popover de Radix : clavier, Échap, clic à l'extérieur, retour du focus. Cible de 44 px au toucher.

## D2 — « Découvrir » est réécrite, le récit garde sa propre adresse

**Contexte.** L'ancienne page racontait « Comment fonctionne une salle de marché » en sept chapitres, avec démonstrations vivantes. La demande veut une page qui présente Floorlight à tout le monde.

**Options.** Supprimer le récit, l'intégrer à la nouvelle page, ou lui garder sa page.

**Choix.** `/discover` est la nouvelle présentation. Le récit passe à `/discover/trading-floor`, tous ses tests et ses démonstrations avec lui, et « Découvrir » y mène. Rien de construit n'est perdu, et la nouvelle page reste courte. La planète interactive reste sur `/discover` (EXT-11).

## D3 — Le récit n'annonce plus rien « à venir »

Il annonçait encore l'Académie, l'IA, les banques et l'assurance « à venir », en citant des phases du projet, alors que ces modules existent. Ces chapitres décrivent désormais ce que fait chaque module, au présent.

## D4 — Le tableau de mesures reste dans le récit

« Livraison, 95e centile » n'aide pas un débutant. `LiveStatusBoard` retourne dans le récit, à côté du chapitre « Sous le capot » qu'il cite.

## D5 — Le crédit quitte tout l'accueil, pied de page compris

Le pied de page répétait le crédit de la vidéo sur chaque page publique, accueil compris. Il garde un lien « Crédits » vers `/sources#credits`, avec la vidéo, le logotype et les licences des bibliothèques. La licence Pexels n'exige pas d'attribution (`docs/medias-accueil.md`). La vidéo n'est pas modifiée.

## D6 — Marchés fermés : pas de grand zéro

Le premier écran affichait « 0 instruments cotés » le week-end, ce qui ressemblait à une panne. Quand aucune place n'est ouverte, il affiche le catalogue suivi et le dit (« toutes les places sont fermées »). `heroCountOf` le décide à partir des places réelles, et le chiffre garde sa fiche de source.

## D7 — Remarques de la critique indépendante (07/11/2026)

**Corrigé :** appel à l'action illisible en thème clair (bande gardée de nuit), planète déplacée après l'origine des données, largeur de l'en-tête alignée sur le contenu, cartes à la hauteur de leur contenu, surlignage sur toute la ligne, escalier de « Comprendre, s'exercer, mesurer » retiré, mêmes mots d'action que l'accueil, écart de 26 indices dit à côté des quatre chiffres, « la meilleure des cinq », singulier de « place ouverte », bouton « ? » plus lisible, titres de Sources alignés.

**Non retenu :** trois tailles de titres sur l'accueil. C'est un choix écrit de l'ADR-033 D1 (« dix titres identiques feraient un motif ») ; la taille suit ce qui domine chaque section. Le bandeau reste absent de l'accueil seulement (NFR-10, décision du 05/11/2026).

**Reporté au lot 3 :** le panneau des villes de la planète (liste coupée, lien répété, état choisi, « 0/7 » non expliqué), que le lot 3 reprend.

