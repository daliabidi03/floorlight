# ADR-032 — CI sobre en minutes et vérification locale temporaire

- **Statut :** accepté le 05/11/2026 (décision de l'utilisateur).
- **Exigences concernées :** NFR-06 (intégration continue), CLAUDE.md règles d'or 12, 16 et 17.
- **Liens :** `.github/workflows/ci.yml`, `.github/workflows/plateforme-reelle.yml`, `infra/ci/` ; journal de bord, entrée du 05/11/2026.

## Contexte

Le 05/11/2026 à 07:55 UTC, GitHub a refusé de lancer les 13 jobs de la CI : « *recent account payments have failed or your spending limit needs to be increased* ». Le dépôt est privé, le quota de minutes de GitHub Actions est épuisé.

La cause est mesurée : chaque push lançait les 13 jobs, dont un job de près d'une heure sur la plateforme réelle. À ce rythme, l'organisation d'avant consommerait **17 940 minutes par mois** (116 exécutions rejouées du 28/10 au 04/11/2026).

L'utilisateur a tranché : ne rien payer, garder le dépôt privé, et tenir dans **3 000 minutes par mois**.

## D1 — Règle temporaire : la vérification locale complète remplace la CI verte

Tant que les minutes sont épuisées, une fusion exige, sur le commit fusionné :

1. `task check` vert ;
2. `task test:e2e:stack` vert sur la plateforme réelle (`task up`, `task seed`) ;
3. au journal de bord : la sortie résumée de ces deux commandes et le commit vérifié.

**Cette règle ne s'applique qu'au manque de minutes.** Elle n'autorise pas à fusionner en ignorant une CI rouge pour une autre cause. Tests, linters et contrôles restent entiers (règle d'or 12).

**Limite assumée :** la machine locale n'est pas celle de la CI. Une vérification locale n'attrape pas ce qui dépend de la machine propre ou lente de GitHub. Exemple réel : l'erreur Nginx de la 1 000e requête n'apparaissait qu'en CI. D'où D4.

**Fin de la règle :** dès que D4 est terminée et verte, cette section et le passage de `CLAUDE.md` sont retirés.

## D2 — La plateforme réelle quitte chaque push

| Option | Pour | Contre |
|---|---|---|
| **Workflow à part : une fois par jour sur main si main a changé, et à la demande (retenue)** | environ une heure de moins par push ; une journée sans fusion ne coûte qu'une minute | une régression d'intégration peut attendre le lendemain |
| Garder le job sur chaque PR | détection immédiate | 94 minutes par passage : 31 passages par mois au plus, sans marge |
| Réduire les parcours rejoués | job plus court | affaiblit le contrôle, contraire à la règle d'or 12 |

Le contrôle quotidien compare `main` au dernier passage réussi. Si rien n'a changé, le job n'est pas lancé. Un passage échoué ne compte pas comme réussi : il est donc rejoué le lendemain.

En contrepartie, `task test:e2e:stack` reste exigé en local avant chaque fusion de tranche (règle d'or 16).

## D3 — Jobs rapides selon les dossiers modifiés

- Un job `changes` lit les fichiers modifiés et choisit les jobs (`infra/ci/select_jobs.py`).
- Une bibliothèque Python modifiée relance ses utilisateurs, y compris indirects. Un test compare cette table aux `pyproject.toml` : une nouvelle dépendance ne peut pas être oubliée.
- **Dans le doute, tout est relancé :** un fichier inconnu de la table (`Taskfile.yml`, `docker-compose.yml`, un workflow) lance tous les jobs.
- La documentation seule ne lance rien : aucun test ne lit `docs/`, vérifié le 05/11/2026.
- Une PR compare toute sa différence avec la branche de base, pas seulement le dernier push : un job rouge ne peut pas disparaître parce que le push suivant touche un autre dossier.
- La fusion d'une PR sur `main` ne relance pas les jobs déjà passés sur la PR : elle ne coûte que le job de sélection. Un push direct sur `main` est vérifié normalement.
- `gh workflow run ci.yml --ref <branche>` lance tout, à la demande.

**Risque accepté :** si `main` a bougé pendant la vie d'une PR, l'état fusionné n'a pas été testé tel quel avant le passage quotidien. La plateforme réelle couvre cette intégration le lendemain.

## D4 — Quand les minutes reviennent

Dans cet ordre :

1. `gh workflow run ci.yml --ref main` et `gh workflow run plateforme-reelle.yml --ref main` ;
2. même chose pour chaque fusion locale de la liste du journal, en lisant les relances automatiques (« flaky ») dans le journal de l'exécution, pas seulement le résultat vert ;
3. tout ce qui est rouge se corrige à sa cause, puis D1 est retirée.

Un push ordinaire suffit à savoir si les minutes sont revenues : tant qu'elles manquent, les jobs échouent en 2 secondes sans rien consommer.

## D5 — Mesure de l'estimation mensuelle

`infra/ci/estimate_minutes.py` rejoue les vraies exécutions : fichiers réellement modifiés, durée réelle de chaque job, arrondi de GitHub à la minute supérieure par job.

| Poste | Minutes par mois | Hypothèse |
|---|---|---|
| Plateforme réelle | 1 456 | 56 min (durée la plus longue relevée le 05/11/2026) sur 26 jours avec une fusion |
| Sélection sur `main` | 30 | une fusion par jour |
| Contrôle quotidien et liens officiels | 38 | 30 contrôles d'une minute, 4 passages de 2 minutes |
| **Sous-total fixe** | **1 524** | |
| Passages de PR | 38 par passage | moyenne mesurée sur les 6 passages de PR de la période |

**Résultat :** il reste de la place pour **38 passages de PR par mois**, soit 2 968 minutes au total, juste sous les 3 000. À 20 passages, le total tombe à 2 284 minutes ; à 30, à 2 664.

Cette marge est fine et dépend d'une habitude : **pousser une fois la tranche finie**, pas à chaque commit. `task check` et les parcours réels tournent en local sans consommer de minutes. L'estimation repose aussi sur peu de passages de PR (6) : elle sera refaite avec le script après un mois réel.

## D6 — Caches et garde-fous

- Déjà en place : npm, uv et Maven. Ajouté : les navigateurs de Playwright, avec une clé sur leur version.
- Annulation d'une exécution dépassée par un nouveau push (`concurrency`) : gardée et étendue au nouveau workflow.
- `timeout-minutes` sur chaque job : un blocage ne peut plus consommer jusqu'à 6 heures.
- **Écarté : cache des couches Docker.** Le gain possible est au plus de 5 à 6 minutes par passage (construction : 8 minutes). Il imposerait un constructeur différent de celui de `task up`, donc un chemin de CI qui ne ressemble plus à un poste réel, et le cache de GitHub est limité à 10 Go pour des images qui en pèsent plus de 8.

## Conséquences

- `CLAUDE.md` décrit la règle temporaire et le nouveau rythme de la plateforme réelle.
- Le dépôt n'a aucune protection de branche : une fusion n'est pas bloquée techniquement quand la CI manque. La discipline de D1 est le seul garde-fou pendant cette période.
