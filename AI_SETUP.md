# AI_SETUP.md — Configurer et utiliser les outils IA de Floorlight

> Pour la reprise du 17/12/2026, le développement se fait depuis Codex dans l'interface ChatGPT avec le compte Pro de l'utilisateur. Les commandes locales et Docker sont pilotés depuis la conversation. La configuration historique ci-dessous est conservée comme référence du poste.
>
> Poste de développement 100 % gratuit : OpenCode + Ollama local, avec modèles cloud gratuits en secours manuel.
> Vérifié le 15/12/2026 sur MacBook Pro M2 Pro, 16 Go de RAM, OpenCode 1.19.6, Ollama, Antigravity 2.41.1.

## 1. En résumé

| Outil | Rôle | Modèle / accès |
|---|---|---|
| **OpenCode 1.19.6** | agent de code en terminal, dans le dépôt | `ollama/qwen3.5:4b` par défaut (local) |
| **Ollama** | moteur local, API `http://127.0.0.1:11434` | `qwen3.5:4b`, contexte 32 768 |
| **OpenCode Zen (gratuit)** | modèles cloud gratuits quand le local est trop lent | via le fournisseur `opencode`, ex. `opencode/deepseek-v4.1-flash-free` |
| **Antigravity App 2.41.1** | agent graphique | **ne supporte pas Ollama** dans l'application |

- Aucun abonnement, aucune carte bancaire, aucune clé API payante n'est nécessaire pour le local.
- Le cloud gratuit est une **bascule manuelle** : OpenCode 1.19.6 n'a pas de fallback automatique entre fournisseurs.
- Ne jamais coller de secret, de clé ou de contenu de `.env` dans un prompt cloud.

## 2. Lancer OpenCode

```bash
cd ~/Projects/floorlight
opencode                         # utilise le modèle par défaut : ollama/qwen3.5:4b
opencode -m ollama/qwen3.5:4b    # forcer le modèle local
opencode -m opencode/deepseek-v4.1-flash-free   # exemple de modèle cloud gratuit
```

- Dans OpenCode : `/models` pour changer de modèle à la main.
- La configuration globale est dans `~/.config/opencode/opencode.jsonc` ; elle s'applique à tous les projets.
- **OpenCode 1.19.6 utilise le schéma V1** (clé `provider` au singulier, `model`, `small_model`, `tool_output`). Les pages `https://opencode.ai/docs/*` décrivent la V2 : ne pas recopier `providers`, `agents.title`, etc. dans ce fichier sans vérifier la version. Documentation V1 : `https://opencode.ai/v1/docs/config`.
- Commandes utiles :

```bash
opencode models ollama              # doit afficher ollama/qwen3.5:4b
opencode models opencode | grep free
```

## 3. Configuration locale actuelle

### OpenCode (`~/.config/opencode/opencode.jsonc`)

- `model` et `small_model` : `ollama/qwen3.5:4b`.
- Fournisseur `ollama` avec `npm: "@ai-sdk/openai-compatible"`, `baseURL: "http://127.0.0.1:11434/v1"`.
- Modèle `qwen3.5:4b` : contexte `32768`, sortie `8192`, `tool_call: true`, modalités texte.
- Compaction : `auto: true`, `prune: true`, `preserve_recent_tokens: 6000`, `reserved: 6000`.
- Sortie d'outil limitée à 500 lignes / 20 000 octets pour protéger le contexte local.

### Ollama (mémoire et cloud)

- `~/.ollama/server.json` contient `{"disable_ollama_cloud": true}` : pas d'envoi de requêtes vers Ollama Cloud.
- Variables d'environnement appliquées au lancement de l'application Ollama (via `launchctl setenv`) :

```bash
launchctl setenv OLLAMA_FLASH_ATTENTION 1
launchctl setenv OLLAMA_KV_CACHE_TYPE q8_0
launchctl setenv OLLAMA_CONTEXT_LENGTH 32768
launchctl setenv OLLAMA_NUM_PARALLEL 1
launchctl setenv OLLAMA_MAX_LOADED_MODELS 1
launchctl setenv OLLAMA_KEEP_ALIVE 3m
```

Après un redémarrage du Mac, ces variables sont perdues : les rejouer, quitter puis rouvrir l'application Ollama.

- Vérifications :

```bash
launchctl getenv OLLAMA_CONTEXT_LENGTH     # 32768
ollama list                                # qwen3.5:4b présent
curl -s http://127.0.0.1:11434/api/tags    # API vivante
ollama ps                                  # modèle chargé ? taille, contexte, processeur
```

- À la demande, `qwen3.5:4b` occupe environ **4,1 à 4,6 Go** avec un contexte de 32 768 (chargé à 100 % sur le GPU, runner MLX). Il se décharge après 3 minutes d'inactivité.

## 4. Mémoire, vitesse et bon usage

- Machine : 16 Go de RAM ; la pile Docker Floorlight consomme environ 2,5 Go (20 services). Éviter de lancer une série E2E lourde pendant qu'un modèle local est chargé.
- Le local est plus lent qu'un modèle cloud : compter **1,5 à 3 minutes** pour une petite tâche, davantage pour une tâche complexe.
- Donner **une action par prompt** (« lis ce fichier », puis « modifie cette fonction », puis « lance ce test ») et vérifier chaque étape avec `git status` / `git diff`.
- Le modèle peut annoncer une action sans l'avoir exécutée : toujours vérifier le résultat sur le disque et dans les tests.
- Contexte limité à 32 768 jetons : `AGENTS.md` et `CLAUDE.md` sont chargés automatiquement. Ne pas charger `docs/journal-de-bord.md` en entier (environ 770 Ko) ; lire seulement les premières lignes.
- Changer de modèle à la main quand le local est trop lent ou bloqué :

```bash
opencode -m opencode/hy4-flash-free
opencode -m opencode/flint-v1.1-free
```

  La liste exacte des modèles gratuits évolue : `opencode models opencode | grep free`.

- Aucun fallback automatique : en cas d'échec ou de quota atteint sur un modèle cloud gratuit, rouvrir OpenCode avec `-m` vers un autre modèle, ou revenir au local. Seul le repli au démarrage vers le modèle par défaut disponible existe.

## 5. Antigravity

- Application Antigravity **2.41.1** (`com.google.antigravity`) : pas de champ « URL de modèle personnalisée » ni de support d'Ollama dans l'interface. Ne pas contourner cette limite.
- Le **SDK Antigravity** séparé expose `LocalOpenAIAgentConfig` pour utiliser Ollama dans un agent programmatique. Il ne rend pas l'application compatible avec Ollama.
- Les crédits Antigravity étant épuisés, utiliser OpenCode pour coder sur ce poste.

## 6. Dépannage

| Symptôme | Vérifier / action |
|---|---|
| `ollama/qwen3.5:4b` absent ou erreur de connexion | Ollama est-il ouvert ? `open -a Ollama`, puis `curl -s http://127.0.0.1:11434/api/tags` |
| Contexte ou cache non appliqué | `launchctl getenv OLLAMA_CONTEXT_LENGTH`, `ps eww <pid Ollama>` ; quitter et rouvrir Ollama après avoir posé les variables |
| Machine qui rame | `ollama ps` (modèle chargé) et `docker stats` ; ne pas lancer de tests lourds en parallèle ; attendre le déchargement (3 min) |
| Le modèle local n'exécute pas les outils | Vérifier `tool_call: true` dans la config ; reformuler en une seule action ; sinon basculer sur un modèle cloud gratuit |
| Modèle cloud gratuit indisponible | Quota journalier atteint ou modèle retiré : essayer un autre `opencode/*-free` ou revenir à `ollama/qwen3.5:4b` |
| Avertissements de schéma dans OpenCode | Ne pas migrer vers la config V2 ; ce poste utilise OpenCode 1.19.6 |
| Le modèle invente une preuve | Ne rien déclarer terminé sans commande, test ou capture réelle ; relire les diffs |

## 7. Sécurité et garde-fous

- Ne jamais afficher `.env`, les clés, les jetons ou les mots de passe ; ne jamais les mettre dans un prompt (surtout cloud).
- Ne pas pousser sur GitHub sans demande explicite.
- Ne pas supprimer de fichiers, volumes, sauvegardes ou données ; pas de `docker system/volume/image prune -a` ; ne pas réduire le disque Docker.
- Une seule opération lourde à la fois, sur batterie comme sur secteur. Lancer les opérations sans attendre un seuil de charge. Réduire le parallélisme en cas de saturation mémoire constatée.
- `CLAUDE.md` reste la constitution du projet ; pour reprendre une session, lire aussi `AI_HANDOFF.md` et `AGENTS.md`.
