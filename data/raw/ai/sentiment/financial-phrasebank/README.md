# Financial PhraseBank v1.0

| | |
|---|---|
| **Source** | Malo, P., Sinha, A., Takala, P., Korhonen, P. et Wallenius, J. (2013), « Good debt or bad debt: Detecting semantic orientations in economic texts », *Journal of the American Society for Information Science and Technology* ; copie publiée par les auteurs sur Hugging Face (`takala/financial_phrasebank`, révision `8d3fe0c36d5feec6b3cc5e455b0fcb4820fb9964`) |
| **Licence** | **CC BY-NC-SA 3.0** (`License.txt` de l'archive) : usage non commercial, auteurs cités, adaptation partagée sous la même licence |
| **Récupération** | 31/10/2026, `task data:ml` ; empreinte SHA-256 de l'archive vérifiée (`0e1a06c4…`) |
| **Fichier brut** | `FinancialPhraseBank-v1.0.zip`, 0,7 Mo : 4 fichiers de phrases (accord des annotateurs ≥ 50 %, ≥ 66 %, ≥ 75 %, 100 %), README, licence |
| **Table préparée** | `data/processed/ai/sentiment/financial-phrasebank/sentences.parquet`, 4 836 phrases, 0,4 Mo |

Phrases d'actualité financière en anglais (entreprises finlandaises surtout), classées du point de vue d'un investisseur par 16 annotateurs (5 à 8 avis par phrase).

## Colonnes de la table préparée

| Colonne | Type | Contenu |
|---|---|---|
| `sentence` | texte | la phrase, telle que publiée |
| `label` | texte | `positive` (1 361), `neutral` (2 871), `negative` (604) |
| `agreement` | décimal | plus fort accord des annotateurs atteint : 1,0 (2 259 phrases), 0,75 (1 189), 0,66 (761), 0,5 (627) |

Classes déséquilibrées (59 % de neutres) : la référence simple de la Phase 7 sera la classe majoritaire, puis une régression logistique sur les mots.

## Transformations

1. Les quatre fichiers sont emboîtés (une phrase à 100 % d'accord est aussi dans les trois autres) : chaque phrase n'est gardée qu'une fois, avec le plus fort accord atteint.
2. Chaque ligne est coupée au **dernier** « @ » (la phrase peut en contenir).
3. Fichiers lus en Latin-1. 111 phrases ont des lettres accentuées déjà abîmées dans la source (ex. « Sepp+ñl+ñ » pour Seppälä) : gardées telles quelles, jamais corrigées à la main.
4. **Retirées et comptées** : les phrases répétées (8 lignes en double dans le fichier à 50 %) et les 2 phrases classées deux fois différemment.

## Contrôles de qualité (31/10/2026)

| Contrôle | Gravité | Résultat |
|---|---|---|
| Phrase et étiquette renseignées | bloquant | ✅ |
| Étiquettes permises (`positive`, `neutral`, `negative`) | bloquant | ✅ |
| Phrases répétées dans la source | signalé | 8 lignes, gardées une fois |
| Une seule étiquette par phrase | signalé | 2 phrases contradictoires (6 lignes), retirées |
| Doublons de phrase dans la table | bloquant | ✅ aucun |
| Nombre de phrases annoncé (4 840) | signalé | ✅ 4 836 (−4 : retraits ci-dessus) |
