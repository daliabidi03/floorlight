# ADR-108 — Stabiliser Floorlight avant la soutenance (EXT-241)

- **Statut :** accepté le 25/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-25-ext241.md`](../demandes/2026-11-25-ext241.md) : « si un choix est ambigu, prends la décision la plus prudente, note-la dans l'ADR et continue »).
- **Exigence :** EXT-241 (visite complète, corrections, performance sous charge, composants communs, preuve finale, démonstration). Aucune fonctionnalité nouvelle.
- **Prolonge :** ADR-034 (valeurs de marché, règle d'or 19), ADR-043 (registre des places), ADR-032 (vérification locale), ADR-107 (corrections de l'audit EXT-238).
- **Numéro :** ADR-108 est le premier numéro libre (ADR-107 est le dernier).

## Contexte

La visite de la partie A ([`docs/audit/ext241/visite.md`](../audit/ext241/visite.md)) relève ce qu'un jury verrait comme faux, incohérent ou technique. Plusieurs écarts viennent de ce que deux pages ne comptent pas la même chose sous le même mot, ou reprennent tels quels des noms de sources anglaises.

## D1 — « Places » : un seul nombre ; la planète compte des « marchés » (V-01)

Constat : l'accueil et « Découvrir » disaient « 71 places », la page des places « 62 places ». Les deux sont justes, mais ne comptent pas la même chose :
- 62 = les places boursières du registre ISO 10383 qui ont des données (page « Places boursières du monde ») ;
- 71 = les marchés du catalogue : ces bourses (Bombay en a deux, réunies en un seul marché), plus 10 marchés hors bourse ou de contrats à terme (changes, emprunts d'État de gré à gré, bons du Trésor tunisiens, pupitres de l'ICE et du CBOT).

Options : (1) un seul nombre partout ; (2) garder les deux nombres sous deux mots, avec une phrase qui explique ; (3) changer le registre pour y faire entrer les marchés hors bourse.

**Choix : (1) pour le mot « places », (2) pour la planète.** Le mot « places » désigne partout les places boursières du registre : l'accueil, « Découvrir » et les « Sources » lisent le même nombre que la page des places (`/public/figures` compte désormais le registre public). La planète et l'horloge de séance, qui comptent aussi les changes, les emprunts d'État et les contrats à terme, disent « marchés » (l'horloge le disait déjà : « 14/71 marchés ouverts »). La page des places dit en une phrase ce que la planète ajoute. (3) est écarté : un marché de gré à gré n'a pas de code MIC et n'est pas une place.

Les places ouvertes suivent le même partage : « marchés ouverts » sur la planète, « places ouvertes » sur la page des places.

## D2 — Un seul nom par place, des villes en français (V-02, V-04)

Le registre reprenait les noms de la liste ISO 10383 : villes en anglais, ancien nom d'Astana (« Nur-Sultan »), nom du groupe à la place de celui de la bourse (« Intercontinental Exchange, Inc. » pour le NYSE, « Japan Exchange Group, Inc. » pour Tokyo), casse de la liste (« Bolsa DE Madrid », « nuam exchange »).

**Choix : une migration de données (market-engine, 0055)**, la plus prudente :
- chaque ville prend son nom français d'usage (Lisbonne, Varsovie, Copenhague, Astana…), dans le registre et dans les places du catalogue venues du registre ;
- chaque place prend un seul nom : celui du catalogue quand elle y est (le nom que montrent déjà Marchés, la fiche et le Trader), sinon son nom officiel écrit proprement ; les trois places de nuam deviennent « Bourse de Bogota (nuam) », « Bourse de Lima (nuam) », « Bourse de Santiago (nuam) » ;
- une valeur changée entre-temps par un administrateur n'est pas touchée (seul l'ancien texte exact est remplacé) ; la migration se défait ;
- le nom ISO reste dans `iso_name` et la source le cite toujours.

Le fichier `alembic/data/places_du_monde.json` n'est pas réécrit : il garde la liste telle que publiée, et 0055 s'applique après 0046 et 0049 sur une base neuve.

## D3 — Un fuseau se lit en clair (V-03)

« America/Argentina/Buenos_Aires » est un identifiant technique. Partout où un fuseau est montré (tableau et fiche des places, horaires de séance), il devient « UTC−3, heure normale d’Argentine » : le décalage du jour (heure d'été comprise) et le nom que le navigateur donne en français (`formatTimeZoneName`). L'export CSV suit le même texte, et l'état d'une place y est écrit en français.

## D4 — « Ouverts maintenant » (V-06) : expliqué, gardé par la démonstration

Le 1 056 observé est exactement le nombre d'instruments négociables du catalogue : c'est ce que le serveur compte quand les horaires de séance sont ignorés, ce que fait une série réelle (mode de test des parcours, ADR-032). Hors série, la valeur est stable (569 à 1 s et à 6 s le 25/11, visite). Pas de correction de l'écran ; `task demo:check` vérifie que les horaires sont appliqués avant une démonstration, et la liste de contrôle interdit une série pendant la soutenance.

## D5 — Un classement d'obligations le dit, même vide (V-10)

Le calcul était juste : un visiteur ne voit bouger que les obligations calculées sur les courbes officielles (29 le 25/11), toutes en hausse ce jour-là. Mais « Plus fortes baisses : aucune baisse mesurée aujourd'hui » laissait croire au marché entier. Le titre et la phrase vide se fondent désormais sur les deux listes ensemble : « Plus fortes baisses des obligations · Aucune obligation mesurée en baisse aujourd'hui. »
