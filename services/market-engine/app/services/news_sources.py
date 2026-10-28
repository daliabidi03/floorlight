"""Lecture d'un flux RSS 2.0 (ADR-007 D16) : titre, lien et date de chaque article.

Le XML vient d'Internet : il est lu avec `defusedxml`, qui refuse les entités (« billion
laughs », entités externes). Le résumé (`description`) et le contenu ne sont jamais lus.
Date de l'article, dans cet ordre : `pubDate` (RFC 822), `dc:date`, puis la date d'événement des
banques centrales (`cb:occurrenceDate`, norme RSS-CB). Un article sans titre, sans lien web ou
sans date est ignoré.
"""

from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from xml.etree.ElementTree import Element, ParseError

from defusedxml import DefusedXmlException
from defusedxml.ElementTree import fromstring

from app.domain.news import FeedItem, clean_title, is_safe_link

DUBLIN_CORE = "{http://purl.org/dc/elements/1.1/}"
CENTRAL_BANK_RSS = "{http://www.cbwiki.net/wiki/index.php/Specification_1.2/}"


class NewsFormatError(ValueError):
    """Le document reçu n'est pas un flux RSS 2.0 lisible."""


def parse_rss(content: bytes) -> list[FeedItem]:
    try:
        root = fromstring(content)
    except (ParseError, DefusedXmlException) as error:
        raise NewsFormatError(f"flux illisible : {error}") from error
    if root.tag != "rss":
        raise NewsFormatError(f"format non pris en charge : <{root.tag}> au lieu de <rss>")
    items = []
    for element in root.iter("item"):
        item = _item(element)
        if item is not None:
            items.append(item)
    return items


def _item(element: Element) -> FeedItem | None:
    title = clean_title(element.findtext("title") or "")
    link = (element.findtext("link") or "").strip()
    published_at = _published_at(element)
    if not title or not is_safe_link(link) or published_at is None:
        return None
    return FeedItem(title, link, published_at)


def _published_at(element: Element) -> datetime | None:
    rfc822 = element.findtext("pubDate")
    if rfc822:
        try:
            return _utc(parsedate_to_datetime(rfc822.strip()))
        except TypeError, ValueError:
            return None
    iso = element.findtext(f"{DUBLIN_CORE}date") or element.findtext(
        f".//{CENTRAL_BANK_RSS}occurrenceDate"
    )
    if not iso:
        return None
    try:
        return _utc(datetime.fromisoformat(iso.strip()))
    except ValueError:
        return None


def _utc(moment: datetime) -> datetime | None:
    """Heure UTC ; une date sans fuseau est refusée plutôt que devinée."""
    if moment.tzinfo is None:
        return None
    return moment.astimezone(UTC)
