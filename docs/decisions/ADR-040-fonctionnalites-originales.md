# ADR-040 — Fonctionnalités originales

- **Statut :** accepté le 07/11/2026 (autonomie de phase, CLAUDE.md §14).
- **Exigences concernées :** EXT-01 à EXT-06, EXT-09, EXT-10, EXT-12 à EXT-16.
- **Liens :** `docs/01-cahier-des-charges.md` §12, `docs/formules.md` F-EXT-*.

## D1 — « Pourquoi ce prix bouge ? » : rapprocher, jamais conclure (EXT-10)

**Ce qui est inhabituel** ne change pas : ce sont les détecteurs d'IA-PRD-03, z-score et Isolation Forest, déjà marqués sur le graphique. Rien n'est désigné à la main.

**Fenêtre :** la veille, le jour même et le lendemain de la séance. Le lendemain compte, car un article suit souvent le mouvement ; la distance est affichée, et un article du lendemain ne peut pas se lire comme une annonce.

**Ce qui est cherché :** les actualités qui citent l'instrument ou sa zone monétaire, et les événements du calendrier de cette zone. Pour une action, la zone vient de sa devise : une décision de la Fed touche Coca-Cola.

**Rien n'est présenté comme une cause.** Une phrase le rappelle à chaque ouverture. S'il n'y a rien, l'écran le dit, et il distingue deux cas : rien dans une période couverte, ou une séance plus ancienne que les actualités gardées. Le silence d'une période non couverte ne veut pas dire qu'il ne s'est rien passé.

**Écarté :** un score de lien entre un article et un mouvement. Il donnerait l'apparence d'une preuve à une simple coïncidence.
