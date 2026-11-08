"""Construit `services/market-engine/alembic/data/salle_des_jeux.json` (EXT-37 à EXT-40, ADR-047).

Les chapitres, les niveaux et les scénarios nouveaux de la Salle des jeux. Trois natures :
- FICTIF : marchés, entreprises et pays inventés, pour comprendre un phénomène ; aucun nom réel ;
- SIMULÉ : une crise d'avant 2007 (l'historique de la plateforme commence en 2007, ADR-016),
  calibrée sur des ordres de grandeur documentés, avec ses sources ;
- RÉEL : une crise rejouée aux vrais cours de l'historique (les mouvements de chaque phase sont
  ceux mesurés sur ces cours, ils ne servent qu'aux coûts d'exécution).

Usage : python construire_salle_des_jeux.py <fichier de sortie>
"""

import json
import sys
from pathlib import Path

CAPITAL = "100000"


def move(total_return: float, volatility: float) -> dict[str, float]:
    return {"totalReturn": total_return, "volatility": volatility}


def phase(sessions: int, title: str, headline: str, moves: dict, liquidity: float = 1.0) -> dict:
    return {
        "sessions": sessions,
        "title": title,
        "headline": headline,
        "liquidityFactor": liquidity,
        "moves": moves,
    }


def asset(code: str, name: str, asset_class: str) -> dict[str, str]:
    return {"code": code, "name": name, "assetClass": asset_class}


def scenario(code, title, summary, context, inspiration, lesson, assets, allocation, phases,
             history=None) -> dict:
    data = {
        "code": code,
        "title": title,
        "summary": summary,
        "context": context,
        "inspiration": inspiration,
        "lesson": lesson,
        "capital": CAPITAL,
        "assets": assets,
        "allocation": allocation,
        "objective": {"kind": "BEAT_REFERENCE", "threshold": None},
        "phases": phases,
    }
    if history is not None:
        data["history"] = history
    return data


VALMONT_BOND = asset("OBLIG", "Obligation de l'État de Valmont à 10 ans", "BOND")
GOLD = asset("OR", "Or", "COMMODITY")
FICTIVE = "Monde fictif : entreprises, pays et chiffres inventés pour comprendre le phénomène."
# Dit dans chaque scénario simulé : seuls les chiffres cités sont des faits
ROUNDED = (
    " Les autres mouvements sont des ordres de grandeur arrondis, pas des cours ; scénario "
    "étiqueté « Simulé »."
)

SCENARIOS = [
    # --- Chapitre 1 : premiers réflexes (fictif) -------------------------------------------
    scenario(
        "marche-tranquille",
        "Le marché tranquille",
        "Un marché calme qui monte doucement : apprendre à ne pas trop agir.",
        "La Brasserie Lumen, entreprise de Valmont, publie des résultats réguliers. Votre "
        "portefeuille est investi à 60 % dans ses actions et à 30 % en obligations de Valmont.",
        FICTIVE,
        "Sur un marché calme, chaque aller-retour coûte des frais sans rien rapporter : rester "
        "investi et laisser faire est souvent le meilleur choix.",
        [asset("LUMEN", "Actions de la Brasserie Lumen", "EQUITY"), VALMONT_BOND, GOLD],
        {"LUMEN": 0.6, "OBLIG": 0.3},
        [
            phase(10, "Des semaines sans histoire", "Les ventes de Lumen progressent comme prévu.",
                  {"LUMEN": move(0.03, 0.12), "OBLIG": move(0.002, 0.03), "OR": move(0.0, 0.1)}),
            phase(10, "Un trimestre solide", "Lumen confirme ses objectifs ; le marché reste calme.",
                  {"LUMEN": move(0.02, 0.14), "OBLIG": move(0.002, 0.03), "OR": move(0.01, 0.1)}),
        ],
    ),
    scenario(
        "la-rumeur",
        "La rumeur",
        "Une rumeur de rachat fait bondir une action, puis elle est démentie.",
        "Nova Robotique, société de Valmont, fait l'objet d'une rumeur de rachat. Vous détenez "
        "30 % de vos fonds en actions Nova et 50 % en obligations.",
        FICTIVE,
        "Acheter sur une rumeur, c'est payer cher une nouvelle qui n'existe pas encore. Quand le "
        "démenti tombe, la hausse disparaît plus vite qu'elle n'est venue.",
        [asset("NOVA", "Actions de Nova Robotique", "EQUITY"), VALMONT_BOND, GOLD],
        {"NOVA": 0.3, "OBLIG": 0.5},
        [
            phase(6, "Le calme", "Nova publie un carnet de commandes stable.",
                  {"NOVA": move(0.01, 0.2), "OBLIG": move(0.0, 0.03), "OR": move(0.0, 0.1)}),
            phase(4, "La rumeur", "Un site d'information évoque un rachat de Nova par un géant.",
                  {"NOVA": move(0.25, 0.45), "OBLIG": move(0.0, 0.03), "OR": move(0.0, 0.1)}),
            phase(3, "Le démenti", "Nova dément : aucune discussion n'a eu lieu.",
                  {"NOVA": move(-0.22, 0.6), "OBLIG": move(0.002, 0.03), "OR": move(0.0, 0.1)},
                  liquidity=2.0),
            phase(7, "Retour au calme", "L'action Nova retrouve son niveau d'avant la rumeur.",
                  {"NOVA": move(-0.01, 0.22), "OBLIG": move(0.001, 0.03), "OR": move(0.0, 0.1)}),
        ],
    ),
    scenario(
        "etude-de-marche",
        "L'étude de marché",
        "Une étude change le regard sur un secteur : un gagnant, un perdant.",
        "Verde Énergie et Carbo Industries se partagent le marché de l'énergie de Valmont. Votre "
        "portefeuille est investi à parts égales dans les deux, 30 % chacune.",
        FICTIVE,
        "Une même nouvelle ne touche pas toutes les entreprises d'un secteur de la même façon : "
        "lire ce qu'elle change pour chacune vaut mieux que vendre ou acheter tout le secteur.",
        [
            asset("VERDE", "Actions de Verde Énergie", "EQUITY"),
            asset("CARBO", "Actions de Carbo Industries", "EQUITY"),
            VALMONT_BOND,
        ],
        {"VERDE": 0.3, "CARBO": 0.3, "OBLIG": 0.3},
        [
            phase(5, "Avant l'étude", "Les deux sociétés progressent ensemble.",
                  {"VERDE": move(0.02, 0.2), "CARBO": move(0.02, 0.2), "OBLIG": move(0.0, 0.03)}),
            phase(5, "L'étude", "L'Institut de Valmont prévoit que la demande ira vers les énergies "
                  "propres.",
                  {"VERDE": move(0.12, 0.35), "CARBO": move(-0.1, 0.35), "OBLIG": move(0.0, 0.03)}),
            phase(10, "Le marché tranche", "Les commandes de Verde augmentent, celles de Carbo "
                  "baissent.",
                  {"VERDE": move(0.06, 0.25), "CARBO": move(-0.06, 0.28), "OBLIG": move(0.0, 0.03)}),
        ],
    ),
    # --- Chapitre 2 : les grands mécanismes (fictif) --------------------------------------
    scenario(
        "panique-bancaire",
        "La panique bancaire",
        "Une banque inquiète ses déposants ; la peur devient une course aux guichets.",
        "La Banque de Valmont est la première du pays. Vous détenez 40 % de vos fonds en actions "
        "de la banque et 40 % en obligations de l'État.",
        FICTIVE,
        "Une panique se nourrit d'elle-même : chacun retire son argent parce que les autres le "
        "font. Ne pas tout miser sur une seule entreprise limite la perte quand elle vacille.",
        [asset("BANQUE", "Actions de la Banque de Valmont", "EQUITY"), VALMONT_BOND, GOLD],
        {"BANQUE": 0.4, "OBLIG": 0.4},
        [
            phase(5, "Les rumeurs", "On dit que la banque a trop prêté à des promoteurs en faillite.",
                  {"BANQUE": move(-0.08, 0.4), "OBLIG": move(0.005, 0.04), "OR": move(0.02, 0.15)}),
            phase(5, "La course aux guichets", "Les files d'attente s'allongent devant les agences.",
                  {"BANQUE": move(-0.4, 0.9), "OBLIG": move(0.01, 0.06), "OR": move(0.05, 0.2)},
                  liquidity=3.0),
            phase(10, "Le sauvetage", "La banque centrale de Valmont garantit les dépôts.",
                  {"BANQUE": move(0.15, 0.5), "OBLIG": move(-0.005, 0.05), "OR": move(-0.02, 0.15)},
                  liquidity=1.5),
        ],
    ),
    scenario(
        "contagion",
        "La contagion",
        "Une crise née dans un pays voisin gagne le vôtre.",
        "L'Orientie, voisine de Valmont, ne peut plus rembourser ses dettes. Vous détenez des "
        "actions de Valmont (40 %), de l'Orientie (20 %) et des obligations de Valmont (30 %).",
        FICTIVE,
        "Dans une crise, les marchés qui semblaient indépendants baissent ensemble : la "
        "diversification par pays protège moins que prévu, l'or et les liquidités davantage.",
        [
            asset("VALMONT", "Actions de Valmont", "EQUITY"),
            asset("ORIENTIE", "Actions de l'Orientie", "EQUITY"),
            VALMONT_BOND,
            GOLD,
        ],
        {"VALMONT": 0.4, "ORIENTIE": 0.2, "OBLIG": 0.3},
        [
            phase(5, "La crise en Orientie", "L'Orientie suspend le remboursement de sa dette.",
                  {"VALMONT": move(-0.04, 0.25), "ORIENTIE": move(-0.25, 0.7),
                   "OBLIG": move(0.005, 0.05), "OR": move(0.03, 0.15)}, liquidity=2.0),
            phase(7, "La contagion", "Les banques de Valmont, créancières de l'Orientie, chutent.",
                  {"VALMONT": move(-0.15, 0.45), "ORIENTIE": move(-0.1, 0.6),
                   "OBLIG": move(-0.01, 0.08), "OR": move(0.04, 0.18)}, liquidity=2.5),
            phase(8, "Les banques centrales", "Les banques centrales baissent leurs taux ensemble.",
                  {"VALMONT": move(0.08, 0.3), "ORIENTIE": move(0.05, 0.5),
                   "OBLIG": move(0.02, 0.05), "OR": move(0.0, 0.15)}),
        ],
    ),
    scenario(
        "bulle-de-valmont",
        "La bulle de Nuvola",
        "Les actions d'une jeune entreprise s'envolent sans raison nouvelle, puis la bulle éclate.",
        "Nuvola, jeune entreprise de Valmont, promet de réinventer l'informatique en ligne. Votre "
        "portefeuille est investi à 50 % dans ses actions et à 30 % en obligations de Valmont.",
        FICTIVE,
        "Une bulle se reconnaît à des prix qui montent sans nouvelle raison : prendre une partie "
        "de ses gains en chemin protège de l'éclatement, qui arrive sans prévenir.",
        [asset("NUVOLA", "Actions de Nuvola", "EQUITY"), VALMONT_BOND, GOLD],
        {"NUVOLA": 0.5, "OBLIG": 0.3},
        [
            phase(8, "L'engouement", "Tout Valmont parle de Nuvola ; ses actions attirent.",
                  {"NUVOLA": move(0.35, 0.5), "OBLIG": move(0.002, 0.03), "OR": move(0.0, 0.1)}),
            phase(6, "La folie", "Nuvola vaut plus que toutes les banques de Valmont réunies.",
                  {"NUVOLA": move(0.25, 0.7), "OBLIG": move(-0.002, 0.03),
                   "OR": move(-0.01, 0.1)}),
            phase(6, "L'éclatement", "Nuvola annonce des ventes très inférieures aux promesses.",
                  {"NUVOLA": move(-0.45, 0.9), "OBLIG": move(0.01, 0.05), "OR": move(0.03, 0.15)},
                  liquidity=2.5),
            phase(5, "Le réveil", "Les investisseurs se demandent ce que vaut vraiment Nuvola.",
                  {"NUVOLA": move(-0.1, 0.6), "OBLIG": move(0.004, 0.03), "OR": move(0.01, 0.1)},
                  liquidity=1.5),
        ],
    ),
    scenario(
        "choc-de-taux-valmont",
        "Le choc de taux de Valmont",
        "La banque centrale relève ses taux plus vite que prévu ; les obligations chutent.",
        "L'inflation surprend Valmont. Votre portefeuille est investi à 40 % en actions de "
        "Valmont et à 50 % en obligations de Valmont à 10 ans.",
        FICTIVE,
        "Quand les taux montent, le prix des obligations déjà émises baisse, d'autant plus que "
        "leur échéance est longue : les obligations ne protègent pas d'un choc de taux.",
        [asset("VALMONT", "Actions de Valmont", "EQUITY"), VALMONT_BOND, GOLD],
        {"VALMONT": 0.4, "OBLIG": 0.5},
        [
            phase(6, "L'inflation surprend", "Les prix montent à Valmont bien plus que prévu.",
                  {"VALMONT": move(-0.03, 0.2), "OBLIG": move(-0.04, 0.1), "OR": move(0.01, 0.12)}),
            phase(6, "La hausse brutale", "La banque centrale de Valmont relève son taux d'un "
                  "point d'un coup.",
                  {"VALMONT": move(-0.08, 0.3), "OBLIG": move(-0.09, 0.15),
                   "OR": move(-0.02, 0.15)}, liquidity=1.5),
            phase(8, "Le marché s'ajuste", "L'inflation ralentit ; les marchés reprennent leur "
                  "souffle.",
                  {"VALMONT": move(0.04, 0.2), "OBLIG": move(0.02, 0.08), "OR": move(0.01, 0.1)}),
        ],
    ),
    # --- Chapitre 3 : les crises récentes ---------------------------------------------------
    scenario(
        "dette-2011",
        "La crise de la dette de 2011",
        "L'été 2011 : la note des États-Unis abaissée, l'Europe inquiète pour la Grèce et l'Italie.",
        "Du 22 juillet au 4 octobre 2011, aux vrais cours. Votre portefeuille est investi en "
        "actions américaines (40 %), européennes (30 %) et en or (10 %).",
        "Rejoué aux cours réels de l'historique de Floorlight (Yahoo Finance) : S&P 500, Euro "
        "Stoxx 50, or et euro contre dollar.",
        "Quand la confiance dans les États vacille, les actions baissent et l'or monte : un peu "
        "d'or et de liquidités amortissent le choc.",
        [
            asset("ACTIONS", "S&P 500 (indice)", "EQUITY"),
            asset("EUROPE", "Euro Stoxx 50 (indice)", "EQUITY"),
            asset("OR", "Or (contrat à terme)", "COMMODITY"),
            asset("EURUSD", "Euro contre dollar", "FOREX"),
        ],
        {"ACTIONS": 0.4, "EUROPE": 0.3, "OR": 0.1},
        [
            phase(8, "Le plafond de la dette", "31 juillet 2011 : accord de dernière minute sur le "
                  "plafond de la dette américaine.",
                  {"ACTIONS": move(-0.063, 0.159), "EUROPE": move(-0.0991, 0.253),
                   "OR": move(0.0388, 0.113), "EURUSD": move(-0.0171, 0.095)}),
            phase(5, "La note abaissée", "5 août 2011 : Standard & Poor's retire aux États-Unis leur "
                  "note AAA ; le 8, le S&P 500 perd 6,7 %.",
                  {"ACTIONS": move(-0.1107, 0.735), "EUROPE": move(-0.1377, 0.397),
                   "OR": move(0.0709, 0.285), "EURUSD": move(0.0148, 0.26)}, liquidity=2.0),
            phase(17, "Des rebonds nerveux", "La BCE achète des obligations italiennes et "
                  "espagnoles ; les marchés hésitent.",
                  {"ACTIONS": move(0.0475, 0.359), "EUROPE": move(0.0311, 0.384),
                   "OR": move(0.0519, 0.323), "EURUSD": move(-0.0158, 0.121)}),
            phase(21, "La Grèce au bord du défaut", "Septembre 2011 : la Grèce attend son aide, les "
                  "banques européennes chutent.",
                  {"ACTIONS": move(-0.0426, 0.306), "EUROPE": move(-0.0584, 0.502),
                   "OR": move(-0.1382, 0.379), "EURUSD": move(-0.0679, 0.156)}, liquidity=1.5),
        ],
        history={
            "firstDay": "2011-07-22",
            "lastDay": "2011-10-04",
            "symbols": {"ACTIONS": "SPX", "EUROPE": "SX5E", "OR": "GC", "EURUSD": "EURUSD"},
        },
    ),
    scenario(
        "krach-eclair-2010",
        "Le krach éclair de 2010",
        "6 mai 2010 : en quelques minutes, la Bourse américaine perd près de 9 %, puis se reprend.",
        "Une séance reconstituée : chaque « séance » du jeu dure un quart d'heure. Votre "
        "portefeuille est investi à 60 % en actions américaines et à 30 % en obligations.",
        "Scénario simulé, calibré sur le rapport conjoint de la CFTC et de la SEC du 30/09/2010 "
        "(« Findings regarding the market events of May 6, 2010 ») : le Dow Jones a perdu environ "
        "9 % dans l'après-midi avant de clôturer en baisse de 3,2 %. Les cours de la journée ne "
        "sont pas dans l'historique de Floorlight."
        + ROUNDED,
        "Un krach éclair se reprend souvent aussi vite qu'il est venu : vendre au plus bas, par "
        "panique ou par un stop trop serré, fige une perte que le marché efface ensuite.",
        [asset("ACTIONS", "Actions américaines (calibrées sur le Dow Jones)", "EQUITY"),
         asset("OBLIG", "Obligation du Trésor américain à 10 ans", "BOND"), GOLD],
        {"ACTIONS": 0.6, "OBLIG": 0.3},
        [
            phase(10, "Une matinée inquiète", "La Grèce inquiète : les actions reculent doucement.",
                  {"ACTIONS": move(-0.02, 0.3), "OBLIG": move(0.003, 0.05), "OR": move(0.01, 0.15)}),
            phase(2, "Le trou d'air", "14 h 32 : un ordre de vente géant déclenche une cascade.",
                  {"ACTIONS": move(-0.065, 1.5), "OBLIG": move(0.004, 0.08), "OR": move(0.01, 0.3)},
                  liquidity=10.0),
            phase(3, "La reprise", "En moins d'une demi-heure, l'essentiel de la chute est effacé.",
                  {"ACTIONS": move(0.06, 1.0), "OBLIG": move(-0.002, 0.08), "OR": move(-0.005, 0.2)},
                  liquidity=4.0),
            phase(5, "La clôture", "La séance finit en baisse de 3,2 %.",
                  {"ACTIONS": move(-0.003, 0.4), "OBLIG": move(0.0, 0.05), "OR": move(0.0, 0.15)}),
        ],
    ),
    # --- Chapitre 4 : la longue histoire (simulé, sources citées) ---------------------------
    scenario(
        "bulle-internet-2000",
        "La bulle Internet de 2000",
        "Mars 2000 : les valeurs technologiques atteignent leur sommet, puis s'effondrent.",
        "De février à mai 2000. Votre portefeuille est investi à 50 % en valeurs technologiques, "
        "à 20 % en grandes valeurs américaines et à 20 % en obligations.",
        "Scénario simulé : l'historique de Floorlight commence en 2007. Calibré sur le Nasdaq "
        "Composite, 5 048,62 points le 10/03/2000 puis 3 321,29 le 14/04/2000 (-34 %), source "
        "Nasdaq ; le S&P 500 a moins reculé (environ -10 %)."
        + ROUNDED,
        "Une hausse portée par l'enthousiasme plus que par les bénéfices finit par se retourner ; "
        "réduire une position qui a doublé, c'est garder une partie du gain.",
        [asset("TECH", "Valeurs technologiques (calibrées sur le Nasdaq)", "EQUITY"),
         asset("ACTIONS", "Grandes valeurs américaines (calibrées sur le S&P 500)", "EQUITY"),
         asset("OBLIG", "Obligation du Trésor américain à 10 ans", "BOND")],
        {"TECH": 0.5, "ACTIONS": 0.2, "OBLIG": 0.2},
        [
            phase(15, "Le sommet", "10 mars 2000 : le Nasdaq dépasse 5 000 points.",
                  {"TECH": move(0.2, 0.45), "ACTIONS": move(0.02, 0.2), "OBLIG": move(0.005, 0.05)}),
            phase(25, "L'effondrement", "Les sociétés Internet sans bénéfices perdent la moitié de "
                  "leur valeur.",
                  {"TECH": move(-0.34, 0.8), "ACTIONS": move(-0.1, 0.3), "OBLIG": move(0.02, 0.06)},
                  liquidity=2.0),
            phase(15, "Le faux rebond", "Les achats à bon compte font remonter les cours.",
                  {"TECH": move(0.15, 0.6), "ACTIONS": move(0.05, 0.22), "OBLIG": move(0.0, 0.05)}),
        ],
    ),
    scenario(
        "ltcm-1998",
        "La crise russe et LTCM, 1998",
        "Août 1998 : la Russie fait défaut ; un fonds géant, LTCM, frôle la faillite.",
        "De juillet à novembre 1998. Votre portefeuille est investi à 60 % en actions américaines "
        "et à 30 % en obligations du Trésor.",
        "Scénario simulé : l'historique de Floorlight commence en 2007. Calibré sur le S&P 500, "
        "1 186,75 le 17/07/1998 puis 959,44 le 08/10/1998 (-19 %), et sur la baisse des taux de "
        "la Réserve fédérale de septembre à novembre 1998 (Federal Reserve History, « Near Failure "
        "of Long-Term Capital Management »)."
        + ROUNDED,
        "Quand la peur gagne, l'argent court vers les titres les plus sûrs : les obligations d'État "
        "montent pendant que les actions chutent, et compensent une partie de la perte.",
        [asset("ACTIONS", "Actions américaines (calibrées sur le S&P 500)", "EQUITY"),
         asset("OBLIG", "Obligation du Trésor américain à 10 ans", "BOND"), GOLD],
        {"ACTIONS": 0.6, "OBLIG": 0.3},
        [
            phase(20, "Le défaut russe", "17 août 1998 : la Russie suspend le paiement de sa dette.",
                  {"ACTIONS": move(-0.12, 0.35), "OBLIG": move(0.04, 0.08), "OR": move(0.0, 0.12)},
                  liquidity=2.0),
            phase(20, "LTCM au bord du gouffre", "23 septembre 1998 : quatorze banques sauvent le "
                  "fonds LTCM.",
                  {"ACTIONS": move(-0.08, 0.4), "OBLIG": move(0.03, 0.1), "OR": move(0.01, 0.12)},
                  liquidity=3.0),
            phase(20, "La Réserve fédérale baisse ses taux", "Trois baisses de taux en deux mois "
                  "rassurent les marchés.",
                  {"ACTIONS": move(0.12, 0.25), "OBLIG": move(-0.01, 0.07), "OR": move(-0.01, 0.1)}),
        ],
    ),
    scenario(
        "crise-asiatique-1997",
        "La crise asiatique de 1997",
        "Octobre 1997 : la Bourse de Hong Kong chute, puis Wall Street.",
        "Fin octobre 1997. Votre portefeuille est investi en actions de Hong Kong (30 %), en "
        "actions américaines (40 %) et en obligations (20 %).",
        "Scénario simulé : l'historique de Floorlight commence en 2007. Calibré sur le Hang Seng, "
        "-23 % du 20 au 23/10/1997, et sur le Dow Jones, -7,2 % le 27/10/1997 (Federal Reserve "
        "History, « Asian Financial Crisis »)."
        + ROUNDED,
        "Une crise lointaine arrive par les flux : les investisseurs vendent ce qu'ils peuvent, "
        "même loin de l'origine du choc. Un portefeuille réparti sur plusieurs régions souffre "
        "moins qu'un portefeuille concentré.",
        [asset("HONGKONG", "Actions de Hong Kong (calibrées sur le Hang Seng)", "EQUITY"),
         asset("ACTIONS", "Actions américaines (calibrées sur le Dow Jones)", "EQUITY"),
         asset("OBLIG", "Obligation du Trésor américain à 10 ans", "BOND")],
        {"HONGKONG": 0.3, "ACTIONS": 0.4, "OBLIG": 0.2},
        [
            phase(5, "Les devises asiatiques plongent", "Le baht thaïlandais a perdu la moitié de sa "
                  "valeur depuis juillet.",
                  {"HONGKONG": move(-0.05, 0.35), "ACTIONS": move(-0.01, 0.2),
                   "OBLIG": move(0.003, 0.05)}),
            phase(4, "Hong Kong décroche", "Du 20 au 23 octobre, le Hang Seng perd 23 %.",
                  {"HONGKONG": move(-0.23, 0.9), "ACTIONS": move(-0.03, 0.3),
                   "OBLIG": move(0.006, 0.06)}, liquidity=3.0),
            phase(2, "Wall Street suit", "27 octobre : le Dow Jones perd 7,2 % dans la journée.",
                  {"HONGKONG": move(-0.08, 1.0), "ACTIONS": move(-0.07, 0.8),
                   "OBLIG": move(0.006, 0.08)}, liquidity=4.0),
            phase(9, "Le rebond", "Le 28 octobre, les acheteurs reviennent en force.",
                  {"HONGKONG": move(0.12, 0.6), "ACTIONS": move(0.06, 0.35),
                   "OBLIG": move(-0.003, 0.05)}),
        ],
    ),
    scenario(
        "lundi-noir-1987",
        "Le lundi noir de 1987",
        "19 octobre 1987 : le Dow Jones perd 22,6 % en une seule séance.",
        "Mi-octobre 1987. Votre portefeuille est investi à 70 % en actions américaines et à 20 % "
        "en obligations.",
        "Scénario simulé : l'historique de Floorlight commence en 2007. Calibré sur le Dow Jones, "
        "-22,6 % le 19/10/1987, et sur le S&P 500, -20,5 % le même jour (SEC, « The October 1987 "
        "Market Break », 1988 ; Federal Reserve History)."
        + ROUNDED,
        "Une baisse historique en une journée ne dit rien de la suivante : beaucoup ont vendu au "
        "plus bas, le 19 au soir, alors que le marché remontait de 10 % deux jours plus tard.",
        [asset("ACTIONS", "Actions américaines (calibrées sur le Dow Jones)", "EQUITY"),
         asset("OBLIG", "Obligation du Trésor américain à 10 ans", "BOND"), GOLD],
        {"ACTIONS": 0.7, "OBLIG": 0.2},
        [
            phase(8, "Une semaine nerveuse", "Les taux montent ; le Dow Jones perd 10 % en une "
                  "semaine.",
                  {"ACTIONS": move(-0.1, 0.35), "OBLIG": move(-0.01, 0.08), "OR": move(0.01, 0.15)}),
            phase(1, "Le lundi noir", "19 octobre 1987 : -22,6 % en une séance.",
                  {"ACTIONS": move(-0.226, 1.5), "OBLIG": move(0.02, 0.15), "OR": move(0.02, 0.3)},
                  liquidity=8.0),
            phase(2, "Le rebond", "Le 20 octobre +5,9 %, le 21 octobre +10,1 %.",
                  {"ACTIONS": move(0.166, 1.0), "OBLIG": move(0.0, 0.1), "OR": move(-0.01, 0.2)},
                  liquidity=3.0),
            phase(10, "La convalescence", "Les cours oscillent, bien en dessous de leur niveau "
                  "d'août.",
                  {"ACTIONS": move(-0.02, 0.4), "OBLIG": move(0.005, 0.06), "OR": move(0.0, 0.15)}),
        ],
    ),
    scenario(
        "jeudi-noir-1929",
        "Le jeudi noir de 1929",
        "Octobre 1929 : le krach qui ouvre la Grande Dépression.",
        "De septembre à novembre 1929. Votre portefeuille est investi à 80 % en actions "
        "américaines et à 10 % en obligations.",
        "Scénario simulé : l'historique de Floorlight commence en 2007. Calibré sur le Dow Jones, "
        "381,17 le 03/09/1929, -12,8 % le 28/10 et -11,7 % le 29/10, puis 198,69 le 13/11/1929 "
        "(Federal Reserve History, « Stock Market Crash of 1929 »). L'or est fixe : son prix "
        "était alors garanti par l'État américain."
        + ROUNDED,
        "Acheter à crédit multiplie les gains et les pertes : en 1929, les appels de marge ont "
        "forcé des milliers d'investisseurs à vendre au pire moment. Garder des liquidités, "
        "c'est rester maître de ses décisions.",
        [asset("ACTIONS", "Actions américaines (calibrées sur le Dow Jones)", "EQUITY"),
         asset("OBLIG", "Obligation du Trésor américain", "BOND"),
         asset("OR", "Or (prix garanti par l'État)", "COMMODITY")],
        {"ACTIONS": 0.8, "OBLIG": 0.1},
        [
            phase(25, "L'automne inquiet", "Le marché recule depuis son sommet du 3 septembre.",
                  {"ACTIONS": move(-0.2, 0.3), "OBLIG": move(0.0, 0.04), "OR": move(0.0, 0.0)}),
            phase(1, "Le jeudi noir", "24 octobre 1929 : panique à l'ouverture, les banquiers "
                  "achètent pour enrayer la chute.",
                  {"ACTIONS": move(-0.021, 1.2), "OBLIG": move(0.0, 0.05), "OR": move(0.0, 0.0)},
                  liquidity=6.0),
            phase(2, "Lundi et mardi noirs", "28 et 29 octobre : -12,8 % puis -11,7 %.",
                  {"ACTIONS": move(-0.23, 1.6), "OBLIG": move(0.01, 0.08), "OR": move(0.0, 0.0)},
                  liquidity=10.0),
            phase(11, "La glissade de novembre", "Le 13 novembre, le Dow Jones touche 198,69.",
                  {"ACTIONS": move(-0.14, 0.7), "OBLIG": move(0.01, 0.06), "OR": move(0.0, 0.0)},
                  liquidity=3.0),
        ],
    ),
    # --- Chapitre 5 : maîtrise (fictif) -----------------------------------------------------
    scenario(
        "tempete-parfaite",
        "La tempête parfaite",
        "Taux qui montent, krach et marché bloqué en même temps.",
        "Tout arrive à la fois en Valmont : inflation, hausse des taux, faillite d'un grand "
        "assureur. Votre portefeuille est investi à 50 % en actions et à 40 % en obligations.",
        FICTIVE,
        "Quand actions et obligations baissent ensemble, seule une part de liquidités ou d'or "
        "protège ; et dans un marché bloqué, chaque ordre coûte bien plus cher.",
        [asset("VALMONT", "Actions de Valmont", "EQUITY"), VALMONT_BOND, GOLD],
        {"VALMONT": 0.5, "OBLIG": 0.4},
        [
            phase(8, "L'inflation", "Les prix montent de 9 % sur un an en Valmont.",
                  {"VALMONT": move(-0.08, 0.35), "OBLIG": move(-0.06, 0.12), "OR": move(0.04, 0.2)}),
            phase(6, "La hausse des taux", "La banque centrale relève ses taux de 2 points d'un coup.",
                  {"VALMONT": move(-0.15, 0.55), "OBLIG": move(-0.08, 0.2), "OR": move(0.02, 0.25)},
                  liquidity=3.0),
            phase(6, "La faillite", "L'assureur Atria, premier du pays, fait faillite.",
                  {"VALMONT": move(-0.2, 0.9), "OBLIG": move(0.02, 0.15), "OR": move(0.05, 0.3)},
                  liquidity=4.0),
            phase(10, "L'accalmie", "Un plan de soutien calme les marchés.",
                  {"VALMONT": move(0.1, 0.4), "OBLIG": move(0.02, 0.1), "OR": move(-0.02, 0.2)}),
        ],
    ),
]

CHAPTERS = [
    {"number": 1, "title": "Premiers réflexes",
     "summary": "Des marchés inventés pour apprendre à ne pas agir trop vite."},
    {"number": 2, "title": "Les grands mécanismes",
     "summary": "Bulle, panique, contagion, choc de taux : ce qui fait basculer un marché."},
    {"number": 3, "title": "Les crises récentes",
     "summary": "2008, 2010, 2011, 2020, 2022 : aux vrais cours quand l'historique les a."},
    {"number": 4, "title": "La longue histoire",
     "summary": "De 1929 à 2000 : des crises simulées, calibrées sur les chiffres de l'époque."},
    {"number": 5, "title": "Maîtrise",
     "summary": "Les pires crises, avec une perte maximale plus stricte."},
]

# (code du niveau, chapitre, scénario, nature, perte maximale depuis le plus haut)
LEVELS = [
    ("marche-tranquille", 1, "marche-tranquille", "FICTIVE", 0.15),
    ("la-rumeur", 1, "la-rumeur", "FICTIVE", 0.15),
    ("etude-de-marche", 1, "etude-de-marche", "FICTIVE", 0.12),
    ("la-bulle", 2, "bulle-de-valmont", "FICTIVE", 0.20),
    ("panique-bancaire", 2, "panique-bancaire", "FICTIVE", 0.20),
    ("contagion", 2, "contagion", "FICTIVE", 0.18),
    ("choc-de-taux", 2, "choc-de-taux-valmont", "FICTIVE", 0.15),
    ("hausse-des-taux-2022", 3, "taux-2022", "REAL", 0.15),
    ("covid-2020", 3, "covid-2020", "REAL", 0.15),
    ("dette-2011", 3, "dette-2011", "REAL", 0.12),
    ("krach-eclair-2010", 3, "krach-eclair-2010", "SIMULATED", 0.08),
    ("crise-2008", 3, "crise-2008", "REAL", 0.15),
    ("bulle-internet-2000", 4, "bulle-internet-2000", "SIMULATED", 0.15),
    ("ltcm-1998", 4, "ltcm-1998", "SIMULATED", 0.12),
    ("crise-asiatique-1997", 4, "crise-asiatique-1997", "SIMULATED", 0.12),
    ("lundi-noir-1987", 4, "lundi-noir-1987", "SIMULATED", 0.10),
    ("jeudi-noir-1929", 4, "jeudi-noir-1929", "SIMULATED", 0.15),
    ("crise-2008-maitrise", 5, "crise-2008", "REAL", 0.08),
    ("jeudi-noir-1929-maitrise", 5, "jeudi-noir-1929", "SIMULATED", 0.08),
    ("tempete-parfaite", 5, "tempete-parfaite", "FICTIVE", 0.10),
]


def main() -> int:
    output = Path(sys.argv[1])
    data = {
        "description": "Salle des jeux (EXT-37 à EXT-40, ADR-047) : construit par "
        "data/seeds/salle-des-jeux/construire_salle_des_jeux.py",
        "scenarios": SCENARIOS,
        "chapters": CHAPTERS,
        "levels": [
            {"code": code, "chapter": chapter, "position": position, "scenarioCode": scenario_code,
             "nature": nature, "maxDrawdown": max_drawdown}
            for position, (code, chapter, scenario_code, nature, max_drawdown) in enumerate(
                LEVELS, start=1
            )
        ],
    }
    output.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(SCENARIOS)} scénarios, {len(CHAPTERS)} chapitres, {len(LEVELS)} niveaux")
    return 0


if __name__ == "__main__":
    sys.exit(main())
