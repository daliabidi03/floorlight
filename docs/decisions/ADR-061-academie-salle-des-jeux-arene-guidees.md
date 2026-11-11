# ADR-061 — Académie, Salle des jeux et Arène guidées

- **Statut :** accepté le 11/11/2026, décisions prises en autonomie (programme de la semaine, lot H).
- **Exigences :** EXT-81, EXT-82, EXT-83 ; renforce FOR-01 à FOR-03, FOR-05, FOR-06, EXT-37 à EXT-41.
- **Liens :** [ADR-023](ADR-023-academie-et-arene.md), [ADR-025](ADR-025-scenarios-de-marche.md), [ADR-026](ADR-026-arene.md), [ADR-047](ADR-047-salle-des-jeux.md), [ADR-058](ADR-058-marches-expliques.md) (guides écrits une fois, par le service qui calcule).

## Contexte

La demande : une Académie avec beaucoup moins de texte, des images et des graphiques, guidée pas à pas pour un jeune débutant ; une Salle des jeux où chaque scénario est guidé, avec chandeliers japonais, images et « ce qui s'est passé et pourquoi », en temps compressé (vitesses, pause), le niveau suivant s'ouvrant à la fin ; une Arène qui dit ce qu'elle est, comment elle marche, ce qu'on y trouve, pourquoi chaque choix, et où l'on est.

## D1 — Les chandeliers viennent du moteur, jamais du navigateur

| Option | Pour | Contre |
|---|---|---|
| **Bougies servies par market-engine (`GET /scenario-runs/{id}/candles`), retenu** | une crise réelle montre ses vraies bougies ; un scénario inventé, des bougies calculées et étiquetées « Simulé » ; tout vient de l'API (règle d'or 15) | une requête de plus par séance |
| Bougies dessinées dans le navigateur à partir des clôtures | aucune requête | plus haut et plus bas inventés à l'écran (règle d'or 19) |
| Stocker les bougies au départ de la partie | lecture directe | les parties déjà commencées n'en auraient pas |

Crise réelle : les vraies bougies journalières, rebasées comme les clôtures (F-SCN-04) ; un jour où la place d'un actif était fermée, sa dernière clôture, sans plus haut ni plus bas inventés. Scénario généré (F-SCN-05) : ouverture sur la clôture précédente (le prix d'exécution des ordres de la séance), clôture de la séance, et entre les deux un pont brownien de la volatilité de la phase, tiré par la graine de la partie et le numéro de la séance. Les clôtures ne changent pas, la même partie montre toujours les mêmes bougies. Seules les séances jouées sont servies.

## D2 — Le temps compressé se joue dans le navigateur, une séance à la fois

La partie avance d'une séance à chaque pas, à quatre vitesses (15 s, 6 s, 2 s, 0,6 s par séance) ; le pas suivant attend que le coup précédent soit fini. La lecture se met en pause d'elle-même à chaque nouvelle phase, pour lire ce qui s'est passé et pourquoi, à la fin de la partie et après un coup refusé. L'écran dit ce que la vitesse compresse : « 83 jours de crise joués en 5 min 48 s ». Les scénarios durent 60 séances au plus : « deux ans en deux heures » se lit comme un ordre de grandeur, la compression réelle est affichée.

**Écarté :** une partie qui avance seule côté serveur (un processus de plus, une partie qui continue sans le joueur).

## D3 — « Pourquoi » : une phrase par phase, rattachée à son titre

Chaque phase des 23 scénarios livrés reçoit son mécanisme en une phrase (`alembic/data/pourquoi_des_phases.json`, migration 0052). Le texte est rattaché au titre de la phase : une phase qu'un instructeur a renommée n'est pas touchée, et le champ reste facultatif dans l'éditeur. L'effet de la phase sur chaque actif est calculé à l'écran à partir des clôtures servies par l'API.

## D4 — Les images : le catalogue d'archives existant

Une image par scénario et par parcours, prise dans les images d'archives du site (EXT-64 : domaine public ou CC0, créditées sur la page des sources). Aucune image nouvelle, aucun risque de licence. Pour une crise réelle, l'image est une illustration : sa légende dit ce qu'elle montre, jamais qu'elle montre la crise jouée (sauf 1929, qui la montre).

## D5 — Une leçon guidée sans rien retirer

Le contenu des 22 leçons ne change pas. La page donne son plan en étapes (l'essentiel, les sections, le schéma à manipuler après la première section, le quiz, la pratique), chaque section porte son rang et montre d'abord ce qu'il faut retenir, la première explication et l'exemple chiffré ; le reste du texte se déplie. Le texte visible au premier regard diminue nettement, et tout reste lisible en un clic.

**Écarté :** une étape par écran (diaporama) : les parcours réels et le lecteur d'écran perdraient la page entière, et revenir en arrière deviendrait laborieux.

## D6 — L'Arène se guide par son propre guide

core-api écrit le guide de l'Arène (`GET /api/v1/arena/guide`) : quatre réponses, les étapes de chaque onglet, chaque choix et sa raison, en citant les règles appliquées (relevé toutes les 60 minutes, 50 % de la plus forte baisse, podium à partir de 5 inscrits). Chaque onglet et la page d'un concours disent « vous êtes ici » ; l'étape d'un élève dans un concours se déduit de son inscription et de l'état du concours.
