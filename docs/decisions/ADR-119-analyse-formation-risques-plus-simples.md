# ADR-119 — Analyse et IA, Formation, Risques : des pages qui se comprennent seules

- **Statut :** accepté (24/12/2026)
- **Exigence :** EXT-250, demande du 24/12/2026 : ces trois groupes de pages doivent servir vraiment, être bien rangés, dire comment les utiliser et rester simples.

## D1 — « Comment faire », au même endroit sur les douze pages

Deux ou trois gestes numérotés sous le titre, selon le rôle, repliables ; le choix est gardé dans le navigateur, page par page. Une seule source : `app/page-steps.ts`.

## D2 — La réponse avant les chiffres

Agent IA et Stratégies répondent d'abord à leur question : « Oui » ou « Non », puis la phrase et les chiffres. Le verdict ne porte que sur la période testée. Sans référence, aucun verdict.

## D3 — Ne montrer que ce qui sert

- Mes analyses : un onglet par type d'analyse déjà faite ; un type illisible garde le sien.
- Structuration : le tableau comparatif à partir de deux modèles ; le risque dit en mots simples, le nom de métier dessous.
- Stratégies : avant un résultat, ce qu'il dira, et non les étapes du formulaire une seconde fois.
- Scénarios et seuils : le texte commun des repères, une seule fois ; le mode d'emploi après les valeurs.
- Actuariat : une question par onglet ; le calcul détaillé replié en bas ; en Tarification, le prix avant l'entraînement.
- Arène : les concours d'abord, « Concours entre amis » ensuite.
- Suivi des apprenants : un indicateur mène à la liste qu'il compte.

## Ce qui ne change pas

« Simulé », la source et le retard des prix, « aucun conseil en investissement », les logos, les calculs et les API. La Salle des jeux ne reçoit que la bande « Comment faire » (la page appartient à EXT-249).
