# ADR-113 — ETF, et ordre depuis le graphique

- **Statut :** accepté (23/12/2026)
- **Exigence :** EXT-244. StockTrak propose les ETF ; TradingView laisse poser et déplacer un ordre sur le graphique.

## D1 — Un ETF est une action pour les ordres, un fonds pour la fiche

Huit ETF : QQQ, ACWI, VXUS, SOXX (Nasdaq), SXR8, EUNL (Xetra), CAC, CW8 (Euronext Paris). Classe `EQUITY` : mêmes ordres, mêmes frais, mêmes chocs de scénario, mêmes limites. Une cinquième classe aurait touché la contrainte du cahier (OBJ-02, quatre classes) et tous les services pour un même comportement. `attributes.isEtf` le distingue ; l'écran dit « ETF », l'indice suivi et l'émetteur.

- Aucun ETF obligataire ni de matières premières : sous la classe « Actions », leur risque serait mal décrit.
- Aucun secteur, aucun compte de société, aucun verdict du filtre islamique : l'écran le dit.
- Cours, volatilité et volume : Yahoo Finance, dernière séance finie (`task data:etf`). Frais de gestion absents : aucune source lue automatiquement ne les donne.
- Simulation : le modèle et les sauts d'un indice (panier diversifié), avec la volatilité mesurée du fonds.

## D2 — Un clic donne un cours, jamais un ordre

- Sur le Trader, un clic sur les prix remplit la limite du ticket, au pas de cotation. L'envoi reste celui du ticket, après le coût estimé et le feu de risque.
- Un ordre en attente est tracé à son cours. Choisi dans la liste au-dessus du graphique, il se déplace d'un clic ; la fenêtre « Modifier » s'ouvre remplie, et l'on confirme.
- Pas de glisser-déposer : au doigt, le même geste fait défiler le graphique, et un ordre ne doit pas partir d'un geste raté. Au clavier, les mêmes cours se tapent dans le ticket et dans la liste des ordres.
