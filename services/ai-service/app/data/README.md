# Financial PhraseBank en français

**Traduit de l'anglais vers le français par traduction automatique**, à partir de Financial PhraseBank v1.0 (Malo, Sinha, Takala, Korhonen, Wallenius, *Good debt or bad debt*, JASIST, 2013).

| | |
|---|---|
| Fichier | `financial-phrasebank-fr.csv.gz` : 4 836 phrases, colonnes `sentence`, `label`, `agreement`, `sentence_fr` |
| Licence | CC BY-NC-SA 3.0, comme le jeu d'origine : usage non commercial, attribution, partage dans les mêmes conditions |
| Modification | Ajout de `sentence_fr`. Les phrases et les étiquettes d'origine ne sont pas modifiées |
| Traduction | `Helsinki-NLP/opus-mt-en-fr` (Apache 2.0), révision figée, exécuté sur le poste le 05/11/2026 |
| Reproduire | `uv run python -m app.commands.translate_phrasebank <phrases.csv> app/data/financial-phrasebank-fr.csv.gz` |
| Décision | ADR-020 D7, ADR-028 D10 |

Ce jeu n'est **jamais mélangé** au jeu original sans le dire : un modèle entraîné dessus le déclare, et ses mesures sont données langue par langue.

## Qualité de la traduction

**Relecture humaine : à faire.** L'ADR-020 D7 exige un échantillon relu phrase par phrase, avec le nom des relecteurs. `relecture-traduction.csv` contient 60 phrases tirées au hasard (graine 42). Le relecteur remplit `docs/relecture-traduction.md`, tiré du même fichier (le classeur `docs/relecture-traduction.xlsx` en est la version tableur) : une phrase anglaise, sa traduction, une case « validé », et, si besoin, le problème (« sens changé » ou « étiquette changée »). Ses réponses sont ensuite reportées dans la colonne `verdict` du CSV : `fidele`, `sens_change` ou `etiquette_changee`. Aucun résultat n'est publié ici tant que cette relecture n'est pas faite.

Contrôles automatiques du 05/11/2026 : aucune traduction vide, une phrase identique à l'originale, rapport médian des longueurs 1,16 (de 0,59 à 2,19).
