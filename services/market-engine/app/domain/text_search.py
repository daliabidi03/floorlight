"""Recherche d'un texte dans une colonne de la base, sans casse ni accents (refonte 2, ADR-022
D10, D11) : titres des actualités, instruments de l'administration.

Sans extension PostgreSQL : la même table de lettres accentuées sert au texte cherché (ici) et à la
colonne (`translate(lower(colonne), :accented, :plain)` dans la requête).
"""

# Lettres accentuées (français, anglais, langues européennes) et leur lettre simple
ACCENTED = "àâäáãåçéèêëíìîïñóòôöõúùûüýÿ"
PLAIN = "aaaaaaceeeeiiiinooooouuuuyy"
_FOLD = str.maketrans(ACCENTED, PLAIN)
_LIKE_SPECIALS = str.maketrans({"\\": "\\\\", "%": "\\%", "_": "\\_"})


def like_pattern(searched: str) -> str | None:
    """Motif `LIKE` d'une recherche : sans casse ni accents, espaces réduits, les caractères
    spéciaux de `LIKE` échappés (le texte saisi est cherché tel quel) ; rien si la saisie est
    vide."""
    folded = " ".join(searched.casefold().translate(_FOLD).split())
    if not folded:
        return None
    return f"%{folded.translate(_LIKE_SPECIALS)}%"
