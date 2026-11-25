"""Les places et leurs villes portent un seul nom, en français (EXT-241, ADR-108 D2).

Révision : 0055
Précédente : 0054
Créée le : 2026-11-25

Le registre des places (0046, 0049) reprenait les noms de la liste ISO 10383 : villes en anglais
(« Lisbon », « Warsaw », « København »), ancien nom d'Astana (« Nur-Sultan », renommée en 2022),
nom du groupe à la place de celui de la bourse (« Intercontinental Exchange, Inc. » pour le New York
Stock Exchange), casse de la liste (« Bolsa DE Madrid », « nuam exchange »). La même place portait
alors deux noms selon la page. Ici :
- chaque ville prend son nom français d'usage, dans le registre et dans les places du catalogue ;
- chaque place prend un seul nom, celui de la place : le nom du catalogue quand elle y est, sinon
  son nom officiel écrit proprement.
Le nom de l'indice de New York devient celui de l'indice suivi (S&P 500). Une valeur qu'un
administrateur a changée entre-temps n'est pas touchée : seul l'ancien texte exact
est remplacé. Le nom ISO reste dans `iso_name`, la source le cite toujours.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0055"
down_revision: str | None = "0054"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Nom anglais de la liste ISO 10383 : nom français d'usage
FRENCH_CITIES: dict[str, str] = {
    "Abu Dhabi": "Abou Dabi",
    "Algiers": "Alger",
    "Athens": "Athènes",
    "Baghdad": "Bagdad",
    "Baku": "Bakou",
    "Beijing": "Pékin",
    "Beirut": "Beyrouth",
    "Bishkek": "Bichkek",
    "Brussels": "Bruxelles",
    "Bucharest": "Bucarest",
    "Cairo": "Le Caire",
    "Cape Town": "Le Cap",
    "Damascus": "Damas",
    "Dhaka": "Dacca",
    "Dubai": "Dubaï",
    "Frankfurt": "Francfort",
    "Guatemala City": "Guatemala",
    "Hanoi": "Hanoï",
    "Ho Chi Minh City": "Hô-Chi-Minh-Ville",
    "Kathmandu": "Katmandou",
    "Kuwait City": "Koweït",
    "København": "Copenhague",
    "Lisbon": "Lisbonne",
    "London": "Londres",
    "Manila": "Manille",
    "Mexico City": "Mexico",
    "Moscow": "Moscou",
    "Mumbai": "Bombay",
    "Muscat": "Mascate",
    "Nablus": "Naplouse",
    "Nicosia": "Nicosie",
    "Nur-Sultan": "Astana",
    "Panama City": "Panama",
    "Port Louis": "Port-Louis",
    "Port-of-Spain": "Port-d'Espagne",
    "Reykjavík": "Reykjavik",
    "Riyadh": "Riyad",
    "Santo Domingo": "Saint-Domingue",
    "Seoul": "Séoul",
    "Singapore": "Singapour",
    "St. Peter Port": "Saint-Pierre-Port",
    "Tashkent": "Tachkent",
    "Tehran": "Téhéran",
    "Ulaanbaatar": "Oulan-Bator",
    "Valletta": "La Valette",
    "Vienna": "Vienne",
    "Warsaw": "Varsovie",
    "Yerevan": "Erevan",
    "Zürich": "Zurich",
}

# Code MIC : (nom repris de la liste ISO 10383, nom de la place)
PLACE_NAMES: dict[str, tuple[str, str]] = {
    # Places du catalogue : le nom que montrent déjà Marchés, la fiche et le Trader
    "BVMF": ("B3 - Brasil Bolsa Balcão", "B3 (São Paulo)"),
    "XAMS": ("Euronext - Euronext Amsterdam", "Euronext Amsterdam"),
    "XBOM": ("BSE LTD", "BSE (Bombay Stock Exchange)"),
    "XBRU": ("Euronext - Euronext Brussels", "Euronext Bruxelles"),
    "XCBO": ("Cboe Global Markets", "Cboe BZX (actions américaines)"),
    "XCME": ("CME Group", "CME Globex (NYMEX, COMEX)"),
    "XETR": ("Deutsche Börse AG", "Xetra (Francfort)"),
    "XHEL": ("Nasdaq Helsinki LTD", "Nasdaq Helsinki"),
    "XHKG": ("Hong Kong Exchanges and Clearing", "Bourse de Hong Kong"),
    "XKRX": ("Korea Exchange", "Bourse de Corée"),
    "XMAD": ("Bolsa DE Madrid", "Bolsa de Madrid (BME)"),
    "XMIL": ("Borsa Italiana S.p.a.", "Euronext Milan (Borsa Italiana)"),
    "XNSE": ("National Stock Exchange of India Limited", "National Stock Exchange of India"),
    "XNYS": ("Intercontinental Exchange, Inc.", "New York Stock Exchange"),
    "XPAR": ("Euronext - Euronext Paris", "Euronext Paris"),
    "XSWX": ("SIX Group", "SIX Swiss Exchange (Zurich)"),
    "XTAI": ("Taiwan Stock Exchange", "Bourse de Taïwan"),
    "XTKS": ("Japan Exchange Group, Inc.", "Bourse de Tokyo"),
    "XTUN": ("Tunis Stock Exchange", "Bourse de Tunis (BVMT)"),
    # Places venues du registre (lot 9) : leur nom officiel, sans la forme juridique ni la casse ISO
    "MISX": ("Moscow Exchange - ALL Markets", "Bourse de Moscou (MOEX)"),
    "XBOG": ("nuam exchange", "Bourse de Bogota (nuam)"),
    "XLIM": ("nuam exchange", "Bourse de Lima (nuam)"),
    "XSGO": ("nuam exchange", "Bourse de Santiago (nuam)"),
    "XCSE": ("Nasdaq Copenhagen A/s", "Nasdaq Copenhague"),
    "XDUB": ("Irish Stock Exchange - ALL Market", "Euronext Dublin"),
    "XICE": ("Nasdaq Iceland Hf.", "Nasdaq Islande"),
    "XKAR": ("Pakistan Stock Exchange Ltd.", "Pakistan Stock Exchange"),
    "XLIS": ("Euronext - Euronext Lisbon", "Euronext Lisbonne"),
    "XLIT": ("AB Nasdaq Vilnius", "Nasdaq Vilnius"),
    "XLJU": ("Ljubljana Stock Exchange (official Market)", "Ljubljana Stock Exchange"),
    "XMEM": ("MEMX, LLC", "MEMX"),
    "XNZE": ("NZX Limited", "NZX (Nouvelle-Zélande)"),
    "XOSL": ("Oslo Bors", "Oslo Børs"),
    "XRIS": ("Nasdaq Riga AS", "Nasdaq Riga"),
    "XSAU": ("Saudi Tadawul Group (STG)", "Saudi Exchange (Tadawul)"),
    "XSTO": ("Nasdaq Stockholm AB", "Nasdaq Stockholm"),
    "XSTU": ("Boerse Stuttgart Group", "Börse Stuttgart"),
    "XTAL": ("Nasdaq Tallinn AS", "Nasdaq Tallinn"),
    "XTSE": ("TMX Group Limited", "Toronto Stock Exchange"),
    "XWBO": ("Wiener Boerse AG", "Wiener Börse"),
    # Places sans données (administration seulement) : la casse de la liste ISO corrigée
    "BCSE": ("Belarus Currency AND Stock Exchange", "Belarusian Currency and Stock Exchange"),
    "BIVA": ("BIVA-Bolsa Institucional de Valores", "BIVA (Bolsa Institucional de Valores)"),
    "GSXL": ("The Gibraltar Stock Exchange", "Gibraltar Stock Exchange"),
    "PFTS": ("Pfts Stock Exchange", "PFTS Stock Exchange"),
    "SVXI": (
        "Saint Vincent AND The Grenadines Securities Exchange",
        "Saint Vincent and the Grenadines Securities Exchange",
    ),
    "TRPX": ("MERJ Exchange Limited", "MERJ Exchange"),
    "XABX": ("Abaxx Exchange Pte. Ltd", "Abaxx Exchange"),
    "XBCV": ("Bolsa Centroamericana DE Valores", "Bolsa Centroamericana de Valores"),
    "XBEY": ("Bourse DE Beyrouth - Beirut Stock Exchange", "Bourse de Beyrouth"),
    "XBNV": ("Bolsa Nacional DE Valores, S.a.", "Bolsa Nacional de Valores"),
    "XBOL": ("Bolsa Boliviana DE Valores S.a.", "Bolsa Boliviana de Valores"),
    "XBRV": (
        "Bourse Régionale des Valeurs Mobilières S.A",
        "Bourse régionale des valeurs mobilières (BRVM)",
    ),
    "XBSE": ("Spot Regulated Market - BVB", "Bourse de Bucarest (BVB)"),
    "XBVR": (
        "Bolsa DE Valores DE LA Republica Dominicana Sa.",
        "Bolsa de Valores de la República Dominicana",
    ),
    "XCHG": ("Chittagong Stock Exchange PLC", "Chittagong Stock Exchange"),
    "XDAR": ("Dar es Salaam Stock Exchange PLC", "Dar es Salaam Stock Exchange"),
    "XDHA": ("Dhaka Stock Exchange PLC.", "Dhaka Stock Exchange"),
    "XGTG": ("Bolsa DE Valores Nacional SA", "Bolsa de Valores Nacional (Guatemala)"),
    "XLAO": ("LAO Securities Exchange", "Lao Securities Exchange"),
    "XMAN": ("Bolsa DE Valores DE Nicaragua", "Bolsa de Valores de Nicaragua"),
    "XMNT": ("Bolsa DE Valores DE Montevideo", "Bolsa de Valores de Montevideo"),
    "XNEP": ("Nepal Stock Exchange Limited", "Nepal Stock Exchange"),
    "XQUI": ("Bolsa DE Valores DE Quito", "Bolsa de Valores de Quito"),
    "XSVA": ("EL Salvador Stock Exchange", "El Salvador Stock Exchange"),
    "XTRN": ("Trinidad AND Tobago Stock Exchange", "Trinidad and Tobago Stock Exchange"),
    "XVPA": (
        "Bolsa DE Valores Y Productos DE Asuncion SA",
        "Bolsa de Valores y Productos de Asunción",
    ),
}


# Code MIC : (indice nommé par la liste, indice suivi par Floorlight). La fiche de New York disait
# « NYSE Composite · 503 composants » : les 503 sont ceux du S&P 500, l'indice suivi (SPX, V-29)
INDEX_NAMES: dict[str, tuple[str, str]] = {"XNYS": ("NYSE Composite", "S&P 500")}


def _apply(is_upgrade: bool) -> None:
    connection = op.get_bind()
    for mic, (listed, followed) in INDEX_NAMES.items():
        current, wanted = (listed, followed) if is_upgrade else (followed, listed)
        connection.execute(
            sa.text(
                "UPDATE place_registry SET index_name = :wanted"
                " WHERE mic = :mic AND index_name = :current"
            ),
            {"wanted": wanted, "mic": mic, "current": current},
        )
    for english, french in FRENCH_CITIES.items():
        current, wanted = (english, french) if is_upgrade else (french, english)
        connection.execute(
            sa.text("UPDATE place_registry SET city = :wanted WHERE city = :current"),
            {"wanted": wanted, "current": current},
        )
        # Seules les places venues du registre (code de marché = code MIC) avaient la ville en
        # anglais ; celles du catalogue d'origine sont déjà en français (« Londres », « Bombay »)
        connection.execute(
            sa.text(
                "UPDATE markets SET city = :wanted WHERE city = :current"
                " AND code IN (SELECT mic FROM place_registry)"
            ),
            {"wanted": wanted, "current": current},
        )
    for mic, (iso_style, place_name) in PLACE_NAMES.items():
        current, wanted = (iso_style, place_name) if is_upgrade else (place_name, iso_style)
        connection.execute(
            sa.text(
                "UPDATE place_registry SET name = :wanted WHERE mic = :mic AND name = :current"
            ),
            {"wanted": wanted, "mic": mic, "current": current},
        )
        # Une place venue du registre a pour code de marché son code MIC (lot 9)
        connection.execute(
            sa.text("UPDATE markets SET name = :wanted WHERE code = :mic AND name = :current"),
            {"wanted": wanted, "mic": mic, "current": current},
        )


def upgrade() -> None:
    _apply(is_upgrade=True)


def downgrade() -> None:
    _apply(is_upgrade=False)
