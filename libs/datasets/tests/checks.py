"""Lecture des rapports dans les tests : le contrôle d'un nom donné, et son résultat."""

from floorlight_datasets.quality import Check, QualityReport


def check_named(report: QualityReport, name: str) -> Check:
    matches = [check for check in report.checks if check.name == name]
    assert len(matches) == 1, f"contrôle « {name} » absent ou répété : {report.checks}"
    return matches[0]


def failed_names(report: QualityReport) -> list[str]:
    return [check.name for check in report.checks if not check.is_passed]
