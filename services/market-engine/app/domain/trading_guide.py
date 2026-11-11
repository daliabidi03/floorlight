"""« Comment trader ici » (EXT-74) : le chemin d'un ordre et les réponses aux questions qu'on se
pose devant le ticket. Les coûts chiffrés ne sont pas écrits ici : ils sont lus dans les
paramètres du modèle d'exécution en vigueur (route du guide).
"""

from dataclasses import dataclass

from floorlight_execution_model.parameters import MAX_MARKET_IMPACT

NBSP = "\u00a0"
MAX_IMPACT_PERCENT = int(MAX_MARKET_IMPACT * 100)


@dataclass(frozen=True, slots=True)
class GuideStep:
    title: str
    text: str


@dataclass(frozen=True, slots=True)
class GuideAnswer:
    question: str
    answer: str


STEPS = (
    GuideStep(
        "Le portefeuille et l'instrument",
        "Le portefeuille paie l'achat et reçoit la vente, en argent virtuel. Cherchez "
        "l'instrument par son nom ou son symbole : son graphique et son carnet s'affichent.",
    ),
    GuideStep(
        "Le sens et le type",
        "Acheter ou vendre ; au marché pour exécuter tout de suite, à cours limité pour fixer "
        "un prix, stop pour réagir à un seuil.",
    ),
    GuideStep(
        "La quantité",
        "Un multiple de la taille de lot. Plus l'ordre est gros face au volume habituel, plus "
        "le prix glisse.",
    ),
    GuideStep(
        "Le coût et le risque, avant l'envoi",
        "Le prix estimé, la fourchette, le glissement et les frais sont calculés par le modèle "
        "qui exécutera l'ordre ; le feu de risque dit ce que l'ordre change au portefeuille.",
    ),
    GuideStep(
        "Envoyer, puis suivre",
        "L'ordre part au marché ou attend son prix ; vous êtes prévenu à son exécution. Il se "
        "suit, se modifie ou s'annule dans la liste des ordres.",
    ),
)

ANSWERS = (
    GuideAnswer(
        f"Pourquoi mon prix n'est-il pas le dernier cours{NBSP}?",
        "Un achat paie l'ask, une vente reçoit le bid : la fourchette les sépare. Un gros ordre "
        f"glisse en plus, selon sa taille, jusqu'à {MAX_IMPACT_PERCENT}{NBSP}% au plus. Le prix "
        "s'arrondit ensuite au pas de cotation, jamais en votre faveur.",
    ),
    GuideAnswer(
        f"Quand mon ordre s'exécute-t-il{NBSP}?",
        "Au marché : tout de suite, place ouverte. À cours limité : dès que le prix le permet, "
        "jamais au-delà de la limite. Stop : quand le cours touche le seuil. Un ordre trop gros "
        "s'exécute en plusieurs fois, une part du volume habituel à chaque passage.",
    ),
    GuideAnswer(
        f"Et si la place est fermée{NBSP}?",
        "L'ordre attend l'ouverture. Un ordre « jour » vaut pour la séance suivante et expire à "
        "sa clôture ; un ordre « jusqu'à annulation » reste en attente.",
    ),
    GuideAnswer(
        f"Puis-je vendre ce que je n'ai pas{NBSP}?",
        "Non : la vente à découvert n'est pas permise. On vend au plus ce que le portefeuille "
        "détient.",
    ),
    GuideAnswer(
        f"Mon ordre peut-il être refusé{NBSP}?",
        "Oui, si les liquidités manquent ou si l'ordre franchit une limite de blocage du "
        "portefeuille : le feu de risque le dit avant l'envoi, avec la raison.",
    ),
)
