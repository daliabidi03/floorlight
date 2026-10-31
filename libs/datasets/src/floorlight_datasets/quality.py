"""Contrôles de qualité d'un jeu de données (étape 4, ADR-020, CLAUDE.md §10).

Chaque contrôle rend un résultat : son nom, s'il bloque (le jeu ne doit pas servir tel quel) ou
s'il signale seulement (écart connu et documenté), s'il est passé, et le détail chiffré.
"""

import json
from collections.abc import Iterable
from dataclasses import dataclass, field
from enum import StrEnum
from pathlib import Path

import pandas as pd


class Severity(StrEnum):
    BLOCKING = "BLOCKING"
    WARNING = "WARNING"


@dataclass(frozen=True, slots=True)
class Check:
    name: str
    severity: Severity
    is_passed: bool
    detail: str


@dataclass(slots=True)
class QualityReport:
    """Les contrôles d'un fichier ou d'une table, dans l'ordre où ils ont été faits."""

    dataset: str
    rows: int
    checks: list[Check] = field(default_factory=list)

    @property
    def has_blocking_failure(self) -> bool:
        return any(
            not check.is_passed and check.severity is Severity.BLOCKING for check in self.checks
        )

    def add(self, check: Check) -> None:
        self.checks.append(check)

    def to_dict(self) -> dict[str, object]:
        return {
            "dataset": self.dataset,
            "rows": self.rows,
            "hasBlockingFailure": self.has_blocking_failure,
            "checks": [
                {
                    "name": check.name,
                    "severity": check.severity.value,
                    "isPassed": check.is_passed,
                    "detail": check.detail,
                }
                for check in self.checks
            ],
        }


def write_reports(reports: Iterable[QualityReport], path: Path) -> None:
    content = [report.to_dict() for report in reports]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(content, indent=2, ensure_ascii=False) + "\n")


def missing_values(
    frame: pd.DataFrame,
    columns: Iterable[str],
    *,
    allowed_share: float = 0.0,
    severity: Severity = Severity.BLOCKING,
    name: str = "valeurs manquantes",
) -> Check:
    """Part de valeurs manquantes de chaque colonne, au plus `allowed_share` (0,05 = 5 %)."""
    shares = {column: float(frame[column].isna().mean()) for column in columns}
    worst = max(shares.items(), key=lambda item: item[1], default=("", 0.0))
    detail = ", ".join(f"{column} {share:.2%}" for column, share in shares.items() if share > 0)
    return Check(
        name=name,
        severity=severity,
        is_passed=worst[1] <= allowed_share,
        detail=detail or "aucune",
    )


def duplicates(
    frame: pd.DataFrame,
    key: list[str],
    *,
    severity: Severity = Severity.BLOCKING,
    name: str | None = None,
) -> Check:
    """Aucune clé en double : une même journée d'une même série, un même contrat…"""
    count = int(frame.duplicated(subset=key).sum())
    return Check(
        name=name or f"doublons de ({', '.join(key)})",
        severity=severity,
        is_passed=count == 0,
        detail=f"{count} ligne(s) en double",
    )


def dates(
    frame: pd.DataFrame,
    column: str,
    *,
    first: str,
    last: str,
    group: list[str] | None = None,
    severity: Severity = Severity.BLOCKING,
) -> Check:
    """Dates lisibles, entre `first` et `last` (ISO), croissantes dans chaque série de `group`."""
    parsed = pd.to_datetime(frame[column], errors="coerce", utc=True)
    unreadable = int(parsed.isna().sum() - frame[column].isna().sum())
    lowest, highest = pd.Timestamp(first, tz="UTC"), pd.Timestamp(last, tz="UTC")
    outside = int(((parsed < lowest) | (parsed > highest)).sum())
    is_sorted = _is_increasing(parsed, frame[group] if group else None)
    span = (
        f"du {parsed.min():%d/%m/%Y} au {parsed.max():%d/%m/%Y}"
        if parsed.notna().any()
        else "aucune"
    )
    return Check(
        name=f"dates de {column}",
        severity=severity,
        is_passed=unreadable == 0 and outside == 0 and is_sorted,
        detail=f"{span} ; {unreadable} illisible(s), {outside} hors bornes, "
        + ("dans l'ordre" if is_sorted else "dans le désordre"),
    )


def value_range(
    frame: pd.DataFrame,
    column: str,
    *,
    minimum: float | None = None,
    maximum: float | None = None,
    severity: Severity = Severity.BLOCKING,
) -> Check:
    """Valeurs dans l'unité attendue : un taux en % entre -5 et 25, un nombre de sinistres ≥ 0…"""
    values = pd.to_numeric(frame[column], errors="coerce")
    too_low = int((values < minimum).sum()) if minimum is not None else 0
    too_high = int((values > maximum).sum()) if maximum is not None else 0
    observed = (
        f"de {values.min():.6g} à {values.max():.6g}" if values.notna().any() else "aucune valeur"
    )
    outside = [f"{too_low} sous {minimum:g}"] if minimum is not None else []
    outside += [f"{too_high} au-dessus de {maximum:g}"] if maximum is not None else []
    return Check(
        name=f"plage de {column}",
        severity=severity,
        is_passed=too_low == 0 and too_high == 0,
        detail=" ; ".join([observed, *outside]),
    )


def allowed_values(
    frame: pd.DataFrame,
    column: str,
    allowed: Iterable[object],
    *,
    severity: Severity = Severity.BLOCKING,
) -> Check:
    """Seulement les étiquettes prévues (positive, neutral, negative…)."""
    permitted = {str(value) for value in allowed}
    found = {str(value) for value in frame[column].dropna().unique()}
    unexpected = sorted(found - permitted)
    return Check(
        name=f"valeurs de {column}",
        severity=severity,
        is_passed=not unexpected,
        detail=f"inattendues : {', '.join(unexpected[:10])}" if unexpected else "toutes prévues",
    )


def row_count(
    frame: pd.DataFrame,
    *,
    expected: int,
    tolerance: int = 0,
    severity: Severity = Severity.WARNING,
) -> Check:
    """Le nombre de lignes annoncé par la source, à `tolerance` près."""
    difference = len(frame) - expected
    return Check(
        name="nombre de lignes",
        severity=severity,
        is_passed=abs(difference) <= tolerance,
        detail=f"{len(frame)} lignes, {expected} annoncées ({difference:+d})",
    )


def _is_increasing(parsed: pd.Series, groups: pd.Series | pd.DataFrame | None) -> bool:
    """Dates croissantes au sens large, dans chaque série s'il y en a plusieurs."""
    if groups is None:
        return bool(parsed.is_monotonic_increasing)
    keys = groups if isinstance(groups, pd.Series) else [groups[column] for column in groups]
    by_series = parsed.groupby(keys, sort=False)
    return bool(by_series.apply(lambda series: series.is_monotonic_increasing).all())


def units(
    found: Iterable[str],
    expected: str,
    *,
    severity: Severity = Severity.BLOCKING,
    name: str = "unité",
) -> Check:
    """Unité annoncée par la source (en-tête, métadonnées) : celle que le reste du code suppose."""
    different = sorted({value for value in found if value != expected})
    return Check(
        name=name,
        severity=severity,
        is_passed=not different,
        detail=f"{expected}"
        if not different
        else f"attendue {expected}, lue {', '.join(different)}",
    )


def rule(
    frame: pd.DataFrame,
    name: str,
    is_valid: pd.Series,
    *,
    severity: Severity = Severity.BLOCKING,
) -> Check:
    """Règle propre au jeu (une date de fin de trimestre, un sinistre relié à son contrat…)."""
    violations = int((~is_valid).sum())
    return Check(
        name=name,
        severity=severity,
        is_passed=violations == 0,
        detail=f"{violations} ligne(s) sur {len(frame)} ne la respectent pas",
    )


def magnitude(
    name: str,
    value: float,
    *,
    minimum: float,
    maximum: float,
    severity: Severity = Severity.BLOCKING,
) -> Check:
    """Ordre de grandeur connu, pour vérifier une unité que la source n'écrit pas dans le fichier.

    Exemple : le total du bilan de la plus grande banque américaine, en milliers de dollars.
    """
    return Check(
        name=name,
        severity=severity,
        is_passed=minimum <= value <= maximum,
        detail=f"{value:.6g}, attendu entre {minimum:.6g} et {maximum:.6g}",
    )
