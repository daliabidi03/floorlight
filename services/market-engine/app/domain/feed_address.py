"""Adresses des flux d'actualités (ADM-02, ADR-007 D19) : publiques, en HTTPS, jamais internes.

Un flux est saisi par l'administrateur, puis lu par le processus `news-feed`, à l'intérieur du
réseau Docker. Sans ces règles, une adresse saisie (ou une redirection) pourrait faire lire au
serveur un service interne (core-api, PostgreSQL, Redis) : une falsification de requête côté
serveur (SSRF).
"""

import ipaddress
import re
from urllib.parse import urlsplit

FEED_CODE_PATTERN = re.compile(r"^[A-Z][A-Z0-9_]{1,39}$")
MAX_FEED_ADDRESS_LENGTH = 500
# Noms réservés aux réseaux privés (RFC 6761, RFC 6762, usages courants)
PRIVATE_NAME_SUFFIXES = (".localhost", ".local", ".internal", ".lan", ".home.arpa")


def feed_address_problem(url: str) -> str | None:
    """Pourquoi l'adresse saisie est refusée, ou None si elle est acceptable."""
    if len(url) > MAX_FEED_ADDRESS_LENGTH:
        return f"L'adresse dépasse {MAX_FEED_ADDRESS_LENGTH} caractères."
    parts = urlsplit(url)
    if parts.scheme != "https":
        return "L'adresse doit commencer par https:// (connexion chiffrée)."
    host = (parts.hostname or "").lower()
    if not host:
        return "L'adresse doit nommer un site, ex. https://www.ecb.europa.eu/rss/press.html."
    if parts.username is not None or parts.password is not None:
        return "L'adresse ne doit pas contenir d'identifiant ni de mot de passe."
    if parts.port is not None:
        return "L'adresse ne doit pas préciser de port : un flux public se lit sur le port 443."
    if _is_ip_literal(host):
        return "L'adresse doit nommer un site, pas une adresse IP."
    if "." not in host or host == "localhost" or host.endswith(PRIVATE_NAME_SUFFIXES):
        return "L'adresse doit désigner un site public, pas un service du réseau interne."
    return None


def is_public_ip(address: str) -> bool:
    """Vrai pour une adresse joignable sur Internet ; faux pour une adresse privée, locale,
    réservée ou de lien local (169.254.x.x, dont les métadonnées des hébergeurs)."""
    try:
        return ipaddress.ip_address(address).is_global
    except ValueError:
        return False


def _is_ip_literal(host: str) -> bool:
    try:
        ipaddress.ip_address(host.strip("[]"))
    except ValueError:
        return False
    return True
