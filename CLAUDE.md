# CLAUDE.md — Floorlight

Simulateur pédagogique de salle de marché (Projet Intégré ESPRIT, Fintech, 2026-2027). Monorepo.
Règles complètes : `docs/constitution.md` (ancien `CLAUDE.md`, mêmes numéros de §). Les renvois « CLAUDE.md §N » y mènent.
Ne pas la charger en entier : lire seulement le § utile. En cas de contradiction, le présent fichier prime.

## Stack détectée
- **Web** (`apps/web`) : React 19 · TypeScript 6 strict · Vite 8 · React Router 8 · TanStack Query 5 · Zustand 5 · react-hook-form + zod 4 · client API généré par orval
- **Style** : Tailwind CSS 4 (`@theme` dans `styles/global.css`, tokens dans `styles/tokens.css` et `terminal.css`) · Radix UI · Motion
- **Icônes** : `lucide-react`, aucun autre jeu d'icônes
- **Graphiques** : lightweight-charts · composants maison `shared/ui/charts` · three / d3-geo
- **Java 21** : Spring Boot 4.1, Spring Modulith, Maven (`core-api`) · Spring Cloud Gateway (`gateway`)
- **Python 3.14 + uv** : FastAPI, SQLAlchemy, Alembic (`market-engine`, `ai-service`, `risk-lab`)
- **Infra** : PostgreSQL, Redis, Docker Compose, Taskfile, GitHub Actions
- **Tests** : Vitest, Playwright, JUnit, pytest

## Dossiers
```
apps/web/src/app/                    routeur, providers, layout
apps/web/src/features/<x>/           {components,hooks,…} : un dossier par fonctionnalité
apps/web/src/shared/{ui,lib,i18n}/   design system, utilitaires, client API généré, textes
services/{gateway,core-api,market-engine,ai-service,risk-lab}/
libs/                                paquets Python partagés
docs/ · infra/ · data/
```

## UI/UX et design
- Esthétique SaaS moderne, épurée, espaces généreux. Référence : `docs/02-design-et-ux.md`.
- Espacements : échelle Tailwind uniquement, régulière. Couleurs : tokens uniquement (`bg-surface-1`, `text-text-muted`…), jamais de hex.
- Hiérarchie typographique nette : un titre par écran, niveaux distincts, texte secondaire atténué.
- Mobile d'abord, puis `md:` et `lg:` ; vérifier 390, 768 et 1 440 px quand un contrôle visuel est demandé.
- Partie publique en thème clair, application en thème sombre. Accessibilité : clavier, focus visible, contraste.
- Composants modulaires et réutilisables, un par fichier, moins de 200 lignes ; accès aux données dans les hooks.
- États vide, chargement et erreur toujours prévus.

## Économie de jetons (strict)
- Aucune explication avant ou après une modification de code, sauf si je la demande.
- Produire seulement les changements nécessaires ; jamais de fichier entier réécrit pour une petite retouche.
- Chercher dans `shared/ui` et la feature avant de créer un composant ; réutiliser d'abord.
- Après une petite retouche d'interface : ni build, ni lint, ni tests, sauf demande explicite.
- Cibler les lectures (recherche, puis extrait). Ne pas ouvrir `node_modules`, `dist`, `build`, verrous, images,
  client API généré, ni `docs/journal-de-bord.md` en entier.
- Pas de sous-agent sans demande.

## Règles essentielles (détail dans la constitution)
- Code en anglais simple ; interface, docs et commits en français. Format `fr-FR`, devise explicite.
- Argent : `BigDecimal` / `Decimal`, jamais de flottant (§9). Aucune valeur de marché inventée ; « Simulé » étiqueté (§2, règle 19).
- Le web ne parle qu'au gateway ; client API généré, jamais écrit à la main (§5).
- Interdits : `TODO`, `any`, `catch` vide, `console.log`, test ou linter affaibli, secret dans le code (§2, §11).
- Ne supprimer ni fichier ni donnée sans accord ; ne jamais toucher aux volumes Docker ; `docs/01-cahier-des-charges.md` seulement sur demande.
- Avant un commit de fonctionnalité : `lint`, `typecheck`, `test` ; matrice et journal à jour (§12, §14). Push sur demande.

## Commandes
`task up` · `task down` · `task dev:web` · `task lint` · `task typecheck` · `task test` · `task test:e2e` · `task check` · `task seed`
