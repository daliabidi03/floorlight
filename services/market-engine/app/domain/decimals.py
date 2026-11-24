"""Un montant sans ses zéros inutiles, toujours en notation fixe (EXT-240, AUD-16).

`Decimal("240.0000").normalize()` vaut `2.4E+2` : lu par l'interface, il reste juste, mais un export
CSV ou un traitement de texte le lit mal. Ici, 240.0000 devient 240 et 0.12500 devient 0.125.
"""

from decimal import Decimal


def without_trailing_zeros(value: Decimal) -> Decimal:
    normalized = value.normalize()
    if normalized.as_tuple().exponent > 0:  # type: ignore[operator]
        return normalized.quantize(Decimal(1))
    return normalized
