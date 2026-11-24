"""Le volume d'une séance réelle, relevé par lectures successives chez le fournisseur (F-MKT-11,
EXT-240, AUD-03). Fonctions pures, sans base ni réseau.

Yahoo publie le volume **cumulé** de la séance dans sa réponse détaillée (« chart ») ; sa réponse
groupée (« spark ») n'en publie pas (0). Une bougie reçoit l'écart du volume cumulé depuis la
lecture précédente de la même séance : une lecture sans volume n'est jamais prise pour « zéro
depuis l'ouverture », sinon la lecture suivante recompterait tout le volume du jour.
"""


def known_session_volume(previous_volume: int | None, received_volume: int) -> int:
    """Le volume cumulé de la séance après cette lecture : celui reçu, ou le dernier connu de la
    même séance quand la lecture n'en publie pas (0). Il ne redescend jamais dans une séance."""
    if previous_volume is None:
        return received_volume
    return max(received_volume, previous_volume)


def traded_since(previous_volume: int | None, session_volume: int) -> int:
    """Le volume échangé depuis la lecture précédente de la même séance ; à la première lecture
    d'une séance, tout le volume cumulé : la bougie du jour vaut le volume publié de la séance."""
    if previous_volume is None:
        return session_volume
    return max(session_volume - previous_volume, 0)
