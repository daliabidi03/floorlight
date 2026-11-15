# Activer le modèle de rédaction de Dali

Dali marche **sans rien activer** : son moteur cherche la réponse dans les contenus du site et la cite (ADR-062, ADR-074). Le modèle de rédaction est facultatif. Il reformule la réponse trouvée, dans la langue de la question (français, anglais, derja), en une à trois phrases.

Ce qui part chez le fournisseur : la question et les passages cités, qui sont des contenus publics du site. Ni le nom, ni l'adresse, ni les portefeuilles ou la progression du compte.

## Option retenue : Groq (gratuit, avec une clé)

1. Créez un compte sur [console.groq.com](https://console.groq.com) (gratuit, sans carte bancaire au 13/11/2026).
2. Dans **Settings → Data Controls**, activez **Zero Data Retention**. Groq ne garde alors aucune question, même pour enquêter sur un incident.
3. Dans **API Keys**, choisissez **Create API Key**, nommez-la « floorlight-dali » et copiez-la. Elle ne s'affiche qu'une fois.
4. Dans le fichier `.env` à la racine du dépôt (jamais dans git, jamais dans une conversation) :

   ```
   DALI_MODEL_BASE_URL=https://api.groq.com/openai/v1
   DALI_MODEL_NAME=qwen/qwen3.8-27b,openai/gpt-oss-120b,openai/gpt-oss-20b
   DALI_MODEL_API_KEY=la-clé-copiée
   ```

5. Redémarrez core-api seul : `docker compose up -d --no-deps --wait core-api`.
6. Vérifiez : posez « what does limit order mean » à Dali. La réponse est en anglais et porte « Reformulé par un modèle de langue, à partir de la source citée ».

Les modèles sont essayés dans l'ordre : un modèle retiré, au bout de son quota (chaque modèle a le sien) ou muet laisse la place au suivant. Ceux qu'ouvre votre compte se lisent dans la console Groq (ou `GET /openai/v1/models`) ; le 14/11/2026, `llama-3.3-70b-versatile` n'y était pas (« does not exist or you do not have access to it ») : `qwen/qwen3.8-27b` répond en derja naturelle en 0,5 s, `openai/gpt-oss-120b` sert de relais (ADR-076).

**Quota de l'offre gratuite (relevé le 14/11/2026, ADR-078 D7).** Chaque modèle a droit à 8 000 jetons par minute et à **200 000 jetons par jour**, sur une fenêtre glissante de 24 h. Un message de Dali en coûte environ 3 500. Cela fait à peu près 55 messages par jour et par modèle, et 170 avec les trois modèles de la liste. Au-delà, Dali répond avec son moteur de repli. Ne mesurez donc pas Dali pendant que d'autres l'utilisent : une mesure complète des conversations consomme plus d'une journée de quota d'un modèle.

**Limites.** Groq fixe un quota par minute et par jour pour chaque modèle (voir [Rate Limits](https://console.groq.com/docs/rate-limits) dans votre console). Au-delà, Groq refuse sans rien facturer, et Dali répond avec son seul moteur. Après plusieurs échecs, Dali n'appelle plus Groq pendant une minute.

## Autre possibilité : Ollama, sur ce Mac

Rien ne quitte la machine, mais un modèle de 3 milliards de paramètres prend plusieurs Go de mémoire pendant qu'il répond. Le 13/11/2026, le Mac utilisait déjà 9,7 Go d'échange : à n'essayer qu'avec la plateforme arrêtée ou une machine plus grande.

1. Installez Ollama ([ollama.com/download](https://ollama.com/download)), puis `ollama pull qwen2.5:3b` (1,9 Go).
2. Dans `.env` :

   ```
   DALI_MODEL_BASE_URL=http://host.docker.internal:11434/v1
   DALI_MODEL_NAME=qwen2.5:3b
   DALI_MODEL_API_KEY=
   ```

3. Redémarrez core-api comme ci-dessus.

## Revenir au moteur seul

Videz les trois lignes `DALI_MODEL_…` de `.env`, puis redémarrez core-api.
