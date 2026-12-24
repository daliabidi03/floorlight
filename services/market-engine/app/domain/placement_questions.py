"""Les questions du test de niveau (EXT-249) : six par bloc, quatre tirées à chaque essai.

Un bloc vérifie les notions d'un chapitre de la Salle des jeux. Une seule réponse est juste ; les
calculs se font de tête. Rien n'est un conseil : chaque question porte sur un mécanisme.
"""

from app.domain.placement import PlacementQuestion

FIRST_REFLEXES = 1
MECHANISMS = 2
RECENT_CRISES = 3
LONG_HISTORY = 4

PLACEMENT_QUESTIONS: tuple[PlacementQuestion, ...] = (
    PlacementQuestion(
        code="une-action",
        chapter=FIRST_REFLEXES,
        prompt="Que possédez-vous quand vous achetez une action ?",
        choices=(
            "Un prêt fait à l'entreprise",
            "Une petite part de l'entreprise",
            "Un droit d'acheter ses produits moins cher",
            "Une garantie de gagner de l'argent",
        ),
        answer_index=1,
        explanation=(
            "Une action est une part du capital de l'entreprise. Sa valeur monte ou baisse avec le "
            "cours, sans garantie."
        ),
    ),
    PlacementQuestion(
        code="une-obligation",
        chapter=FIRST_REFLEXES,
        prompt="Que fait celui qui achète une obligation à son émission ?",
        choices=(
            "Il prête de l'argent à un État ou à une entreprise",
            "Il devient propriétaire d'une part de l'entreprise",
            "Il emprunte de l'argent à une banque",
            "Il s'engage à acheter une action plus tard",
        ),
        answer_index=0,
        explanation=(
            "Une obligation est un prêt : l'émetteur verse des intérêts, puis rembourse à "
            "l'échéance, sauf s'il fait défaut."
        ),
    ),
    PlacementQuestion(
        code="gain-simple",
        chapter=FIRST_REFLEXES,
        prompt=(
            "Vous achetez 10 actions à 20 USD et vous les revendez à 23 USD. Quel est votre gain, "
            "avant les frais ?"
        ),
        choices=("3 USD", "23 USD", "30 USD", "230 USD"),
        answer_index=2,
        explanation="3 USD de gain par action, sur 10 actions : 30 USD, avant les frais.",
    ),
    PlacementQuestion(
        code="allers-retours",
        chapter=FIRST_REFLEXES,
        prompt=(
            "Vous achetez puis revendez dix fois la même action, et son cours n'a pas bougé. Que "
            "devient votre capital ?"
        ),
        choices=(
            "Il ne change pas",
            "Il augmente un peu",
            "Il double",
            "Il baisse un peu",
        ),
        answer_index=3,
        explanation=(
            "Chaque aller-retour coûte des frais et l'écart entre le prix d'achat et le prix de "
            "vente. Sans hausse du cours, le capital baisse."
        ),
    ),
    PlacementQuestion(
        code="cours-limite",
        chapter=FIRST_REFLEXES,
        prompt=(
            "Une action cote 50 USD. Quel ordre permet de l'acheter seulement si son cours "
            "descend à 48 USD ou moins ?"
        ),
        choices=(
            "Un ordre d'achat au marché",
            "Un ordre de vente stop à 48 USD",
            "Un ordre d'achat à cours limité à 48 USD",
            "Un ordre de vente au marché",
        ),
        answer_index=2,
        explanation=(
            "L'ordre à cours limité fixe le prix maximal d'un achat. S'il n'est jamais atteint, "
            "l'ordre n'est pas exécuté."
        ),
    ),
    PlacementQuestion(
        code="une-rumeur",
        chapter=FIRST_REFLEXES,
        prompt=(
            "Une rumeur de rachat fait bondir une action. Que risque celui qui achète juste après "
            "ce bond ?"
        ),
        choices=(
            "Rien, une rumeur est toujours confirmée",
            "Que la rumeur soit démentie et que le cours retombe",
            "De ne plus jamais pouvoir revendre",
            "De devoir racheter toute l'entreprise",
        ),
        answer_index=1,
        explanation=(
            "Le cours contient déjà l'espoir du rachat. Si la nouvelle est démentie, cette hausse "
            "peut disparaître très vite."
        ),
    ),
    PlacementQuestion(
        code="une-bulle",
        chapter=MECHANISMS,
        prompt="Quel signe fait penser à une bulle ?",
        choices=(
            "Des prix qui montent vite sans nouvelle raison de monter",
            "Des prix qui baissent un peu chaque jour",
            "Des bénéfices qui montent aussi vite que les prix",
            "Des prix qui ne bougent plus",
        ),
        answer_index=0,
        explanation=(
            "Dans une bulle, on achète surtout parce que le prix monte. Quand les acheteurs "
            "manquent, il retombe brutalement."
        ),
    ),
    PlacementQuestion(
        code="taux-et-obligations",
        chapter=MECHANISMS,
        prompt=(
            "Les taux d'intérêt montent. Que fait en général le prix des obligations à taux fixe "
            "déjà émises ?"
        ),
        choices=("Il monte", "Il ne change pas", "Il double", "Il baisse"),
        answer_index=3,
        explanation=(
            "Les nouvelles obligations rapportent plus. Les anciennes ne trouvent preneur qu'à un "
            "prix plus bas."
        ),
    ),
    PlacementQuestion(
        code="echeance-longue",
        chapter=MECHANISMS,
        prompt=(
            "Les taux montent d'un point. Entre ces obligations à taux fixe du même État, laquelle "
            "perd en général le plus de valeur ?"
        ),
        choices=(
            "Celle remboursée dans 6 mois",
            "Celle remboursée dans 2 ans",
            "Celle remboursée dans 30 ans",
            "Elles perdent toutes autant",
        ),
        answer_index=2,
        explanation=(
            "Plus l'échéance est lointaine, plus longtemps on garde un taux devenu trop faible : "
            "le prix baisse davantage."
        ),
    ),
    PlacementQuestion(
        code="panique-bancaire",
        chapter=MECHANISMS,
        prompt="Pourquoi une panique bancaire peut-elle faire tomber une banque ?",
        choices=(
            "Parce que ses clients empruntent trop à la fois",
            "Parce que tous les clients retirent leur argent en même temps",
            "Parce que ses guichets ferment le week-end",
            "Parce que ses actions montent trop vite",
        ),
        answer_index=1,
        explanation=(
            "Une banque prête la plus grande partie des dépôts : elle n'a pas tout en caisse. Si "
            "chacun retire parce que les autres retirent, l'argent manque."
        ),
    ),
    PlacementQuestion(
        code="diversification",
        chapter=MECHANISMS,
        prompt=(
            "Un portefeuille d'une seule action est réparti sur vingt entreprises de secteurs "
            "différents. Quel risque diminue le plus ?"
        ),
        choices=(
            "Celui qu'une seule entreprise fasse chuter tout le portefeuille",
            "Celui d'une baisse de toute la Bourse",
            "Celui d'une hausse des prix à la consommation",
            "Tous les risques disparaissent",
        ),
        answer_index=0,
        explanation=(
            "La diversification réduit le risque propre à chaque entreprise. Une baisse générale "
            "du marché touche encore le portefeuille."
        ),
    ),
    PlacementQuestion(
        code="contagion",
        chapter=MECHANISMS,
        prompt=(
            "Pendant une crise, les Bourses de plusieurs pays baissent souvent ensemble. Quelle en "
            "est la conséquence ?"
        ),
        choices=(
            "Les obligations ne sont plus remboursées",
            "Les frais de Bourse disparaissent",
            "Les cours ne peuvent plus remonter",
            "Répartir ses actions entre pays protège moins que d'habitude",
        ),
        answer_index=3,
        explanation=(
            "Les investisseurs vendent partout à la fois. Des marchés qui semblaient indépendants "
            "se mettent à bouger ensemble : c'est la contagion."
        ),
    ),
    PlacementQuestion(
        code="remonter-la-pente",
        chapter=RECENT_CRISES,
        prompt=(
            "Un placement perd 20 %. Quelle hausse faut-il ensuite pour revenir au point de départ "
        ),
        choices=("20 %", "25 %", "40 %", "80 %"),
        answer_index=1,
        explanation="100 devient 80. Pour revenir à 100, il faut gagner 20 sur 80, soit 25 %.",
    ),
    PlacementQuestion(
        code="perte-maximale",
        chapter=RECENT_CRISES,
        prompt=(
            "Un portefeuille passe de 100 000 à 120 000 USD, puis retombe à 90 000 USD. Quelle est "
            "sa perte maximale depuis le plus haut ?"
        ),
        choices=("10 %", "20 %", "25 %", "30 %"),
        answer_index=2,
        explanation=(
            "Le plus haut est 120 000 USD. La perte est de 30 000 USD sur 120 000, soit 25 %, même "
            "si le portefeuille n'a perdu que 10 % depuis le départ."
        ),
    ),
    PlacementQuestion(
        code="volatilite",
        chapter=RECENT_CRISES,
        prompt="Que mesure la volatilité d'un actif ?",
        choices=(
            "L'ampleur des variations de son cours",
            "Son bénéfice annuel",
            "Le nombre de ses acheteurs",
            "Sa hausse depuis un an",
        ),
        answer_index=0,
        explanation=(
            "Un actif volatil bouge beaucoup, à la hausse comme à la baisse. La volatilité monte "
            "souvent pendant une crise."
        ),
    ),
    PlacementQuestion(
        code="stop-et-saut",
        chapter=RECENT_CRISES,
        prompt=(
            "Un ordre de vente stop, au marché une fois déclenché, est placé à 95 USD. Le cours "
            "saute d'un coup de 97 à 88 USD. À quel prix vend-il ?"
        ),
        choices=(
            "Exactement 95 USD",
            "97 USD",
            "Il est annulé",
            "Autour de 88 USD",
        ),
        answer_index=3,
        explanation=(
            "Le stop se déclenche sous 95 USD, puis se vend au prix disponible. Il ne garantit pas "
            "le prix quand le cours saute."
        ),
    ),
    PlacementQuestion(
        code="annee-2022",
        chapter=RECENT_CRISES,
        prompt=(
            "En 2022, actions et obligations ont baissé en même temps. Quelle en est la cause "
            "principale ?"
        ),
        choices=(
            "La faillite d'une grande banque américaine",
            "La hausse rapide des taux contre l'inflation",
            "Une forte baisse des taux d'intérêt",
            "La fermeture des Bourses",
        ),
        answer_index=1,
        explanation=(
            "Les banques centrales ont vite relevé leurs taux pour freiner l'inflation. Cela a "
            "pesé sur le prix des obligations et sur celui des actions."
        ),
    ),
    PlacementQuestion(
        code="marche-peu-liquide",
        chapter=RECENT_CRISES,
        prompt=(
            "Pendant une crise, les acheteurs et les vendeurs se font rares. Que devient l'écart "
            "entre le prix d'achat et le prix de vente ?"
        ),
        choices=(
            "Il s'élargit : chaque ordre coûte plus cher",
            "Il se réduit : chaque ordre coûte moins cher",
            "Il disparaît",
            "Il ne dépend jamais du marché",
        ),
        answer_index=0,
        explanation=(
            "Quand un marché est moins liquide, l'écart s'élargit. Acheter ou vendre dans "
            "l'urgence coûte alors plus cher."
        ),
    ),
    PlacementQuestion(
        code="effet-de-levier",
        chapter=LONG_HISTORY,
        prompt=(
            "Avec 10 000 USD à vous et 10 000 USD empruntés, vous achetez 20 000 USD d'actions. "
            "Elles perdent 30 %. Que vous reste-t-il une fois l'emprunt remboursé, hors frais et "
            "intérêts ?"
        ),
        choices=("7 000 USD", "14 000 USD", "4 000 USD", "0 USD"),
        answer_index=2,
        explanation=(
            "Les actions valent 14 000 USD. Après avoir rendu 10 000 USD, il reste 4 000 USD : 60 "
            "% de perte pour une baisse de 30 %."
        ),
    ),
    PlacementQuestion(
        code="appel-de-marge",
        chapter=LONG_HISTORY,
        prompt="Qu'est-ce qu'un appel de marge ?",
        choices=(
            "Une prime versée aux meilleurs investisseurs",
            "Un appel pour proposer une nouvelle action",
            "Une baisse des frais de Bourse",
            "La demande d'ajouter de l'argent pour garder une position à crédit",
        ),
        answer_index=3,
        explanation=(
            "Quand une position à crédit perd trop, le courtier réclame de l'argent. Sans "
            "versement, il peut vendre la position, souvent au pire moment."
        ),
    ),
    PlacementQuestion(
        code="fuite-vers-la-securite",
        chapter=LONG_HISTORY,
        prompt=(
            "En 1998, après le défaut de la Russie, beaucoup d'investisseurs ont fui le risque. "
            "Que recherchaient-ils surtout ?"
        ),
        choices=(
            "Les actions des pays émergents",
            "Les obligations d'État jugées les plus sûres",
            "Les obligations d'entreprises fragiles",
            "Les actions de jeunes entreprises",
        ),
        answer_index=1,
        explanation=(
            "C'est la fuite vers la sécurité : l'argent va vers les titres les plus sûrs et les "
            "plus faciles à revendre, dont le prix monte."
        ),
    ),
    PlacementQuestion(
        code="correlation",
        chapter=LONG_HISTORY,
        prompt=(
            "Deux actifs ont une corrélation proche de +1. Quelle protection apporte le fait de "
            "détenir les deux plutôt qu'un seul ?"
        ),
        choices=(
            "Presque aucune : ils bougent presque toujours ensemble",
            "Une protection totale contre les pertes",
            "Une forte protection : l'un monte quand l'autre baisse",
            "Une protection seulement quand les cours montent",
        ),
        answer_index=0,
        explanation=(
            "À +1, les deux actifs varient dans le même sens. C'est une corrélation faible ou "
            "négative qui amortit les baisses."
        ),
    ),
    PlacementQuestion(
        code="moitie-liquidites",
        chapter=LONG_HISTORY,
        prompt=(
            "Un portefeuille est à moitié en actions, à moitié en liquidités. Les actions perdent "
            "16 %. De combien baisse le portefeuille ?"
        ),
        choices=("16 %", "4 %", "8 %", "32 %"),
        answer_index=2,
        explanation=(
            "Seule la moitié investie perd 16 %, soit 8 % du total. Les liquidités n'ont pas bougé."
        ),
    ),
    PlacementQuestion(
        code="option-de-vente",
        chapter=LONG_HISTORY,
        prompt=(
            "Un investisseur détient des actions et une option de vente achetée sur ces mêmes "
            "actions. Leur cours s'effondre avant l'échéance. Que se passe-t-il ?"
        ),
        choices=(
            "L'option double sa perte",
            "L'option perd toute sa valeur",
            "Il doit acheter d'autres actions",
            "L'option prend de la valeur et compense une partie de la perte",
        ),
        answer_index=3,
        explanation=(
            "Une option de vente donne le droit de vendre à un prix fixé. Plus le cours tombe sous "
            "ce prix, plus ce droit vaut cher."
        ),
    ),
)
