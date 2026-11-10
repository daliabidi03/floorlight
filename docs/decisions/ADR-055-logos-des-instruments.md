# ADR-055 — Le logo de chaque instrument : Wikidata, Wikimedia Commons, gardé en base

- **Statut :** accepté le 10/11/2026, décisions prises en autonomie (programme de la semaine, lot C).
- **Exigence :** EXT-65 ; renforce UI-01, UI-06.
- **Liens :** [ADR-016](ADR-016-catalogue-de-500-instruments.md) (catalogue et éléments Wikidata), [ADR-031](ADR-031-sauvegardes.md) (sauvegardes), [ADR-054](ADR-054-typographie.md).

## Contexte

La demande : un petit logo à côté de chaque instrument, partout où il apparaît ; logos de Wikidata et de Wikimedia Commons avec leur licence et un cache local ; drapeaux libres pour les devises ; une image par matière première ; le drapeau de la place pour les indices ; un monogramme propre sinon, jamais un vide.

## D1 — D'où vient chaque image

| Instrument | Image | Source |
|---|---|---|
| Action | logo de la société | son élément Wikidata, déjà au catalogue (ADR-016) : « petit logo ou icône » (P8972), sinon « logo » (P154) |
| Paire de devises | drapeau du pays de la devise de base (Union européenne pour l'euro) | drapeau en vigueur du pays sur Wikidata (P41), par son code ISO |
| Indice | drapeau du pays de sa place | pays de la place (`place_registry`) |
| Obligation | drapeau du pays émetteur | `issuerCountry` |
| Matière première | photographie de la matière (or, blé, pétrole…) | image (P18) de son élément Wikidata ; les 25 éléments vérifiés un par un |

Le fichier vient toujours de Wikimedia Commons, qui donne sa licence et son auteur. Les logos de Commons sont libres ou trop simples pour être protégés (« Public domain ») ; un logo reste une marque : il sert seulement à reconnaître l'instrument, jamais à faire croire à un partenariat.

**Relevé du 10/11/2026 :** 857 images (709 logos, 124 drapeaux, 24 matières premières) ; 248 instruments sans image (192 sociétés sans logo sur Wikidata, 56 sans élément Wikidata, surtout des actions tunisiennes) ont un monogramme.

## D2 — Gardées en base, servies par Floorlight

| Option | Pour | Contre |
|---|---|---|
| **Téléchargées une fois et gardées dans le schéma de market-engine (`instrument_logos`, migration 0051), retenue** | aucune infrastructure de plus ; sauvegardées avec la base ; le navigateur ne va jamais chez Wikimedia | quelques Mo en base (96 px, environ 3 Ko chacune) |
| Volume Docker de fichiers | fichiers lisibles | un volume de plus à sauvegarder |
| Liens directs vers Wikimedia | rien à garder | dépend d'un site tiers à chaque affichage, révèle la navigation des utilisateurs |

`task data:logos` (commande `download_logos`) ne demande que les instruments sans image ; `-- --refresh` reprend tout. Chaque image devient un carré de 96 px en WebP : un drapeau ou une photo recadré au centre, un logo posé entier avec une marge. Route publique `GET /api/v1/market/public/logos/{symbol}` (un logo n'est pas un cours), gardée une semaine par le navigateur ; le catalogue donne `logoUrl` (vide : monogramme), pour qu'aucune image absente ne soit demandée.

**Politique des robots de Wikimedia :** un client sans lien de contact est refusé (HTTP 403, vérifié le 10/11/2026). La commande s'identifie avec le lien public du responsable du projet, jamais une adresse e-mail.

## D3 — À l'écran

`InstrumentLogo` : l'image dans un rond, sur fond blanc ; sans image, ou si elle ne se charge pas, un monogramme (initiales des deux premiers mots du nom). Présent dans la liste des marchés, la fiche de l'instrument (et la fiche publique), la recherche (Ctrl+K), les positions et la liste de suivi ; `SymbolLogo` retrouve l'image d'un instrument connu par son seul symbole, depuis le catalogue déjà gardé par l'écran. L'onglet « Données et provenance » de la fiche dit la nature, la licence, l'auteur et la page de l'image.
