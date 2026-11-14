# Demande de l'utilisateur du 14/11/2026 (soir) : tableau de bord et site au niveau des meilleures plateformes, Académie, Dali mis en valeur

> Enregistrée mot pour mot. À relire à chaque reprise, avec le journal de bord.

```text
Réponses à tes deux décisions :
1. Mesure finale de Dali : lundi soir, après la professeure, une seule fois, quota plein.
2. Test qui bloque toute baisse : oui, enregistre une fois les réponses du modèle et
   rejoue-les sans fournisseur à chaque changement.

Ensuite, travaille SANS T'ARRÊTER jusqu'à la dernière fusion de tout ce qui suit.

══ Ordre ══
1. Cette nuit : garde ton plan (série complète à 1 h, task check, fusion de
   feature/EXT-106-dali-rag si tout est vert).
2. En attendant, commence la nouvelle série ci-dessous dans un worktree git séparé, pour
   ne jamais toucher la copie de travail utilisée par la série de nuit. Aucune mise en
   ligne de la nouvelle série avant la fusion d'EXT-106.
3. Après la fusion : continue la nouvelle série lot par lot, jusqu'au bout.

Enregistre d'abord cette demande mot pour mot dans docs/demandes/ et ajoute les
exigences à docs/01 (à partir du prochain EXT libre, avec mon autorisation). Ingénieur
senior : ADR et « Décisions prises à ta place », tests et commit séparés, 0 €, rien
d'inventé, aucune question avant la fin.

══ Contraintes ══
- La professeure consulte le site jusqu'à lundi : en journée, task dev:web et tests
  ciblés ; mise en ligne conteneur par conteneur, image précédente étiquetée, retour en
  une commande, coupure de quelques secondes ; série complète des parcours réels la
  nuit (1 h – 7 h).
- Avant toute construction : docker builder prune -f puis df -k / ; sous 15 Go libres,
  ne construis pas et préviens-moi, et avance le code en attendant.
- Clés dans .env : ne les affiche jamais.
- Économise le quota de Groq : aucune mesure de Dali avant lundi soir.
- Coupure ou limite : à la reprise, relis le journal et docs/demandes/, puis reprends à
  la dernière action non terminée.

══ But de la nouvelle série ══
Je veux le tableau de bord le plus fort et le plus beau possible, partout : qu'on ait
l'impression d'un vrai site réel, au niveau des meilleures plateformes. L'écriture et le
design doivent être bien meilleurs qu'aujourd'hui. Tout doit rester clair, visible et
simple pour l'utilisateur : peu de texte, une idée par phrase, l'essentiel d'abord.

══ Lot 1 — Fondations visuelles de l'application ══
- Typographie : titres, texte et chiffres plus beaux et plus lisibles, échelle et
  interlignes revus, hiérarchie nette.
- Organisation : grille, espacements, cartes, tableaux et graphiques harmonisés ; états
  de chargement, vide et erreur soignés.
- Images et vidéos : une image ou une courte vidéo par page, ou par section quand elle
  aide à comprendre le sujet (bandeau de page, illustration de section, état vide).
  Licence libre seulement, crédits dans les sources. Budget : image AVIF ou WebP de
  150 Ko au plus, vidéo courte de 3 Mo au plus avec image d'attente, sans son, en pause
  hors de l'écran, remplacée par l'image sur téléphone et si l'on réduit les animations.
- Effets au défilement dans l'application : apparition section par section, chiffres
  qui comptent jusqu'à leur valeur, en-têtes avec léger parallaxe, navigation de section
  collante, barre de progression sur les pages longues. Un seul gestionnaire de
  défilement, prefers-reduced-motion respecté, rien qui bouge au chargement.

══ Lot 2 — Pages principales ══
Tableau de bord, Marchés, fiche d'instrument, Trader, Portefeuilles, Historique : chaque
page reprend les fondations, avec son image, sa hiérarchie, ses chiffres clés en premier
et ses explications derrière ⓘ.

══ Lot 3 — Académie de niveau professionnel ══
- Catalogue des parcours comme les meilleures plateformes d'apprentissage : cartes
  illustrées (niveau, durée, progression), prochaine leçon conseillée.
- Leçon : chapitres, étapes illustrées (image, schéma animé ou courte vidéo), points à
  retenir, quiz intégrés avec l'explication de chaque réponse, exercice guidé dans le
  simulateur avec retour immédiat.
- Exercices, évaluations, scénarios, Arène et concours, Salle des jeux : même niveau de
  soin, guidés pas à pas, avec images.
- Progression, badges et suivi rendus visibles et motivants.

══ Lot 4 — Laboratoire, Risk Lab et administration ══
Stratégies, Agent IA, Mes analyses, Stress testing, Actuariat et les pages
d'administration : mêmes fondations, même niveau de finition.

══ Lot 5 — Dali mis en valeur ══
1. Historique : chaque conversation de chaque utilisateur reste enregistrée. Liste de
   ses conversations, reprise, renommage, suppression, export. Incluse dans l'export et
   la suppression du compte. Aucun administrateur ne lit leur contenu (seulement des
   compteurs). Mets à jour la page de confidentialité.
2. Performance : réponse qui s'affiche au fur et à mesure, cache des réponses fréquentes
   (par langue et version du contenu), prompts plus courts, recherches en parallèle,
   gestion du quota avec priorité aux vraies conversations. Objectif : première phrase
   en moins de 2 s, réponse complète en moins de 6 s au 95e centile. Mesure avant et
   après sans consommer de quota inutilement.
3. Connaissance complète du site : Dali doit tout connaître en détail. Corpus généré à
   partir du code et des documents (chaque route, chaque section, chaque bouton
   important, chaque formule, chaque source, chaque ADR, le guide de compréhension et le
   guide utilisateur), régénéré à chaque construction. Un test vérifie que chaque route
   et chaque section a ses passages.
4. Mise en valeur : bouton « Demander à Dali sur cette page » dans chaque en-tête,
   3 questions suggérées propres à chaque page, carte d'accueil soignée, panneau plus
   beau et plus lisible.

══ Vérification ══
Skills frontend-design, ui-ux-pro-max et taste-skill. Boucle de design à 1440, 768 et
390 px. Critique indépendante par sous-agent (3 au maximum) : tableau de bord et pages
principales, Académie, Dali. Si cette session n'a plus de sous-agent, fais ta propre
relecture selon la grille de docs/02 §11, note la critique comme à refaire, et continue.
Captures avant et après de chaque page. Lighthouse téléphone : 90 au moins sur le
tableau de bord et une leçon. Les tests de budget de mots, de chevauchement et de texte
coupé restent bloquants. À la fin de chaque lot : tableau « Ma demande → ce qui est
fait → preuve », mise en ligne et fusion selon les contraintes, puis lot suivant sans
attendre.
```
