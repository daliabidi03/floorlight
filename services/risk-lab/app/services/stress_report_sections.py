"""Les parties du rapport de stress test (EXT-72) : chacune répond à une question d'EXT-69.

Toutes lisent le résultat enregistré (ses vraies années, ses banques, ses sensibilités) et les
textes du guide (`domain/stress_guide.py`) : le rapport dit la même chose que l'écran.
"""

from collections.abc import Mapping, Sequence
from datetime import datetime
from typing import Any

from reportlab.lib.units import mm
from reportlab.platypus import CondPageBreak, Flowable, KeepTogether, PageBreak, Paragraph, Spacer

from app.domain.bank_panel import BankType, IndicatorCode, indicator_label
from app.domain.stress_assumptions import TEAM_VALUE_NOTE, AssumptionUnit, stress_assumptions
from app.domain.stress_guide import (
    BANK_CHOICES,
    CHAIN_STEPS,
    CHANNEL_LABELS,
    DATA_ANSWERS,
    DATA_SOURCES,
    INDICATOR_GUIDES,
    LIMITS,
    MODEL_ANSWERS,
    PURPOSE_ANSWERS,
    SYNTHETIC_CHOICE,
    VARIABLE_GUIDES,
    GuideAnswer,
    ThresholdBasis,
    rationale_of_run,
)
from app.domain.stress_outcome import Threshold
from app.domain.stress_scenarios import SHOCK_UNITS, ShockVariable
from app.services.bank_catalogue import load_catalogue
from app.services.stress_report_charts import chain_diagram, series_color, trajectories_chart
from app.services.stress_report_layout import (
    ACCENT,
    ZONE_LABELS,
    amount,
    paragraph,
    rate,
    signed,
    table,
    xml,
)

Styles = Mapping[str, Any]
SOLVENCY = IndicatorCode.SOLVENCY_RATIO.value
ORIGIN_LABELS = {
    "REPORTED": "Publié par la BCT",
    "COMPUTED": "Calculé d'après la BCT",
    "SYNTHETIC": "Banque fictive",
}
DISCLAIMER = (
    "Simulation éducative : une projection à bilan statique, pas une prévision ni un jugement "
    "sur une banque réelle."
)
CONTENTS = (
    "1. Synthèse",
    "2. Pourquoi un stress test, et le calcul",
    "3. Le scénario",
    "4. Les résultats, banque par banque",
    "5. Ce qu'un superviseur regarde",
    "7. Les indicateurs et leurs seuils",
    "8. Les données, les sources et les banques",
    "10. Les modèles et les hypothèses",
    "11. Les limites",
)


def _answers(answers: Sequence[GuideAnswer], st: Styles) -> list[Flowable]:
    flowables: list[Flowable] = []
    for item in answers:
        flowables.append(paragraph(item.question, st["question"]))
        flowables.append(paragraph(item.answer, st["body"]))
    return flowables


def _solvency_line(bank: Mapping[str, Any]) -> Mapping[str, Any] | None:
    return next((line for line in bank["indicators"] if line["code"] == SOLVENCY), None)


def cover(
    run: Mapping[str, Any], generated_at: datetime, years: Sequence[int], st: Styles
) -> list[Flowable]:
    banks = ", ".join(bank["bank_name"] for bank in run["banks"])
    return [
        Spacer(1, 30 * mm),
        paragraph("Rapport de stress test", st["muted"]),
        paragraph(run["scenario_name"], st["cover"]),
        paragraph(run["scenario_description"], st["body"]),
        Spacer(1, 6 * mm),
        paragraph(
            f"Années du scénario : {years[0]} à {years[-1]}, à partir des bilans de fin "
            f"{years[0] - 1}.",
            st["body"],
        ),
        paragraph(f"Banques testées : {banks}.", st["body"]),
        paragraph(
            f"Calculé le {datetime.fromisoformat(run['computed_at']):%d/%m/%Y à %H:%M} UTC ; "
            f"rapport généré le {generated_at:%d/%m/%Y à %H:%M} UTC, par Floorlight.",
            st["muted"],
        ),
        Spacer(1, 6 * mm),
        Paragraph(f"<b>{xml(DISCLAIMER)}</b>", st["body"]),
        Spacer(1, 10 * mm),
        paragraph("Sommaire", st["heading"]),
        *(paragraph(item, st["body"]) for item in CONTENTS),
        PageBreak(),
    ]


def summary(
    run: Mapping[str, Any],
    base_year: int,
    years: Sequence[int],
    minimum: float,
    st: Styles,
    width: float,
) -> list[Flowable]:
    headers = [
        "Banque",
        f"Solvabilité fin {base_year}",
        "Au plus bas",
        "Passe sous le minimum en",
        "Capital à lever",
        "Pire zone",
    ]
    rows: list[list[object]] = [[Paragraph(xml(header), st["header"]) for header in headers]]
    series: list[tuple[str, Sequence[float]]] = []
    legend: list[list[object]] = [["", "Banque"]]
    for index, bank in enumerate(run["banks"]):
        line = _solvency_line(bank)
        start = line["start"] if line else 0.0
        values = line["values"] if line else []
        breach = bank["years_before_breach"]
        rows.append(
            [
                Paragraph(xml(bank["bank_name"]), st["cell"]),
                rate(start),
                rate(min([start, *values])),
                "non" if breach is None else str(base_year + breach),
                amount(bank["capital_need"], bank.get("currency", "TND")),
                ZONE_LABELS[bank["worst_zone"]],
            ]
        )
        series.append((bank["bank_name"], [start, *values]))
        legend.append(
            [
                Paragraph(f'<font color="{series_color(index)}"><b>——</b></font>', st["cell"]),
                Paragraph(xml(bank["bank_name"]), st["cell"]),
            ]
        )
    red_banks = [bank["bank_name"] for bank in run["banks"] if bank["worst_zone"] == "RED"]
    alert = (
        f"Zone rouge atteinte : {', '.join(red_banks)}."
        if red_banks
        else "Aucune banque n'atteint la zone rouge."
    )
    first = width * 0.34
    return [
        paragraph("1. Synthèse", st["title"]),
        paragraph(alert, st["body"]),
        Spacer(1, 3 * mm),
        table(rows, [first, *([(width - first) / 5] * 5)]),
        Spacer(1, 4 * mm),
        paragraph(
            f"La solvabilité de chaque banque, de fin {base_year} à fin {years[-1]}", st["heading"]
        ),
        trajectories_chart([base_year, *years], series, minimum, width),
        table(legend, [12 * mm, width - 12 * mm], numeric_columns=()),
        PageBreak(),
    ]


def purpose_and_chain(st: Styles, width: float) -> list[Flowable]:
    return [
        paragraph("2. Pourquoi un stress test, et le calcul", st["title"]),
        *_answers(PURPOSE_ANSWERS, st),
        Spacer(1, 4 * mm),
        paragraph("Le calcul, en quatre étapes", st["heading"]),
        chain_diagram([(step.title, step.text) for step in CHAIN_STEPS], width),
        Spacer(1, 2 * mm),
        paragraph(
            "Bilan statique, comme le test européen de l'EBA : le résultat normal est distribué, "
            "et seul l'écart à ce résultat touche les fonds propres. Sans choc, chaque indicateur "
            "garde "
            "sa valeur de départ.",
            st["muted"],
        ),
    ]


def scenario_section(
    run: Mapping[str, Any], years: Sequence[int], st: Styles, width: float
) -> list[Flowable]:
    rows: list[list[object]] = [
        ["Variable", "Unité", *[str(year) for year in years], "Ce qu'elle touche"]
    ]
    for shock in run["shocks"]:
        guide = VARIABLE_GUIDES.get(ShockVariable(shock["variable"]))
        unit = SHOCK_UNITS[ShockVariable(shock["variable"])]
        channels = ", ".join(CHANNEL_LABELS[channel] for channel in guide.channels) if guide else ""
        rows.append(
            [
                Paragraph(xml(shock["label"]), st["cell"]),
                unit,
                *[signed(value) for value in shock["values"]],
                Paragraph(xml(channels), st["cell"]),
            ]
        )
    first = width * 0.24
    last = width * 0.30
    middle = (width - first - last) / (len(years) + 1)
    explained = [
        Paragraph(
            f"<b>{xml(shock['label'])}</b> : "
            f"{xml(VARIABLE_GUIDES[ShockVariable(shock['variable'])].why)}",
            st["body"],
        )
        for shock in run["shocks"]
    ]
    return [
        CondPageBreak(80 * mm),
        paragraph("3. Le scénario", st["title"]),
        paragraph(run["scenario_description"], st["body"]),
        Paragraph(
            f"<b>D'où viennent ces valeurs :</b> {xml(rationale_of_run(run['scenario_code']))}",
            st["body"],
        ),
        Spacer(1, 3 * mm),
        paragraph(
            "L'écart de chaque variable à sa trajectoire normale, année par année", st["heading"]
        ),
        table(
            rows,
            [first, middle, *([middle] * len(years)), last],
            numeric_columns=range(2, len(years) + 2),
        ),
        Spacer(1, 2 * mm),
        *explained,
        PageBreak(),
    ]


def bank_sections(
    run: Mapping[str, Any], base_year: int, years: Sequence[int], st: Styles, width: float
) -> list[Flowable]:
    flowables: list[Flowable] = [paragraph("4. Les résultats, banque par banque", st["title"])]
    for bank in run["banks"]:
        breach = bank["years_before_breach"]
        verdict = (
            f"La solvabilité passe sous le minimum en {base_year + breach} : il faudrait "
            f"{amount(bank['capital_need'], bank.get('currency', 'TND'))} de fonds propres."
            if breach is not None
            else "La solvabilité reste au-dessus du minimum."
        )
        rows: list[list[object]] = [
            ["Indicateur", str(base_year), *[str(year) for year in years], "Zone finale"]
        ]
        zones: dict[tuple[int, int], str] = {}
        for row_index, line in enumerate(bank["indicators"], start=1):
            rows.append(
                [
                    Paragraph(xml(line["label"]), st["cell"]),
                    rate(line["start"]),
                    *[rate(value) for value in line["values"]],
                    ZONE_LABELS[line["zones"][-1]],
                ]
            )
            for column_index, zone in enumerate(line["zones"], start=2):
                zones[(column_index, row_index)] = zone
        losses = [
            ["Canal de perte", "Montant"],
            ["Pertes de crédit", amount(bank["credit_losses"], bank.get("currency", "TND"))],
            ["Pertes de marché", amount(bank["market_losses"], bank.get("currency", "TND"))],
            ["Baisse de revenus", amount(bank["revenue_losses"], bank.get("currency", "TND"))],
            [
                "Impact sur les fonds propres",
                amount(bank["equity_impact"], bank.get("currency", "TND")),
            ],
        ]
        if bank["absorbed_by_depositors"] > 0:
            losses.append(
                [
                    "Absorbé par les dépôts participatifs",
                    amount(bank["absorbed_by_depositors"], bank.get("currency", "TND")),
                ]
            )
        first = width * 0.34
        flowables.append(
            KeepTogether(
                [
                    paragraph(bank["bank_name"], st["heading"]),
                    paragraph(
                        f"{ORIGIN_LABELS[bank['origin']]} · résilience de "
                        f"{bank['resilience_score']:.0f} sur 100",
                        st["muted"],
                    ),
                    paragraph(verdict, st["body"]),
                    Spacer(1, 2 * mm),
                    table(
                        rows,
                        [first, *([(width - first) / (len(years) + 2)] * (len(years) + 2))],
                        zones,
                    ),
                    Spacer(1, 2 * mm),
                    table(losses, [width * 0.6, width * 0.4]),
                ]
            )
        )
    flowables.append(PageBreak())
    return flowables


def indicators_section(
    thresholds: Mapping[IndicatorCode, Threshold], st: Styles, width: float
) -> list[Flowable]:
    flowables: list[Flowable] = [
        paragraph("7. Les indicateurs et leurs seuils", st["title"]),
        paragraph(
            "Seuils en vigueur à la date du rapport. Seule la solvabilité suit une règle de la "
            "BCT ; les autres seuils aident à lire le résultat.",
            st["muted"],
        ),
    ]
    for code, guide in INDICATOR_GUIDES.items():
        threshold = thresholds[code]
        side = "sous" if threshold.is_low_bad else "au-dessus de"
        conventional = indicator_label(code, BankType.CONVENTIONAL)
        islamic = indicator_label(code, BankType.ISLAMIC)
        name = (
            conventional
            if conventional == islamic
            else f"{conventional} (banque islamique : {islamic})"
        )
        basis = (
            "Règle de la BCT" if guide.basis is ThresholdBasis.REGULATORY else "Repère de lecture"
        )
        flowables.append(
            KeepTogether(
                [
                    paragraph(name, st["question"]),
                    paragraph(f"{guide.definition} {guide.why}", st["body"]),
                    Paragraph(
                        f"<b>Seuils :</b> orange {side} {xml(rate(threshold.orange))}, "
                        f"rouge {side} {xml(rate(threshold.red))}. "
                        f"<b>{basis} :</b> {xml(guide.basis_text)}",
                        st["muted"],
                    ),
                ]
            )
        )
    return flowables


def data_section(st: Styles, width: float) -> list[Flowable]:
    sources: list[list[object]] = [["Source", "Pris tel quel ; calculé ici", "Licence, date"]]
    for source in DATA_SOURCES:
        taken = source.taken or source.note
        computed = f"<br/><i>Calculé : {xml(source.computed)}</i>" if source.computed else ""
        retrieved = f"<br/>récupéré le {xml(source.retrieved_on)}" if source.retrieved_on else ""
        sources.append(
            [
                Paragraph(
                    f'<link href="{xml(source.url)}" color="{ACCENT}">{xml(source.name)}</link>'
                    f'<br/><font size="7">{xml(source.url)}</font>',
                    st["cell"],
                ),
                Paragraph(f"{xml(taken)}{computed}", st["cell"]),
                Paragraph(f"{xml(source.licence)}{retrieved}", st["cell"]),
            ]
        )
    banks: list[list[object]] = [["Banque", "Pourquoi", "Sites officiels"]]
    catalogue = load_catalogue()
    for choice in BANK_CHOICES.values():
        members = "<br/>".join(
            f'<link href="{xml(member.url)}" color="{ACCENT}">{xml(member.name)}</link>'
            for member in choice.members
        )
        name = catalogue.find(choice.code)
        banks.append(
            [
                Paragraph(xml(choice.code if name is None else name.name), st["cell"]),
                Paragraph(xml(choice.why), st["cell"]),
                Paragraph(members, st["cell"]),
            ]
        )
    banks.append(
        [
            "Banques fictives (anciens tests et démonstration)",
            Paragraph(xml(SYNTHETIC_CHOICE), st["cell"]),
            "Aucun",
        ]
    )
    return [
        PageBreak(),
        paragraph("8. Les données, les sources et les banques", st["title"]),
        *_answers(DATA_ANSWERS, st),
        Spacer(1, 3 * mm),
        paragraph("Les sources, chacune vers son site officiel", st["heading"]),
        table(sources, [width * 0.36, width * 0.42, width * 0.22], numeric_columns=()),
        Spacer(1, 3 * mm),
        paragraph("Le choix des banques", st["heading"]),
        table(banks, [width * 0.22, width * 0.53, width * 0.25], numeric_columns=()),
    ]


def models_section(run: Mapping[str, Any], st: Styles, width: float) -> list[Flowable]:
    sensitivities = [
        ["Ce que le modèle a appris (variation relative des créances classées)", "Valeur"],
        ["Par point de chômage en plus", rate(run["unemployment_sensitivity"])],
        ["Par point de croissance en plus", rate(run["gdp_sensitivity"])],
        [
            "Par point de taux en plus (fixé à zéro : son signe est faux dans l'historique)",
            rate(run["rate_sensitivity"]),
        ],
    ]
    assumptions: list[list[object]] = [["Hypothèse", "Valeur", "D'où vient le mécanisme"]]
    for item in stress_assumptions():
        value = (
            f"{item.value:.1f} ans".replace(".", ",")
            if item.unit is AssumptionUnit.YEARS
            else rate(item.value)
        )
        assumptions.append(
            [Paragraph(xml(item.label), st["cell"]), value, Paragraph(xml(item.source), st["cell"])]
        )
    return [
        PageBreak(),
        paragraph("10. Les modèles et les hypothèses", st["title"]),
        *_answers(MODEL_ANSWERS, st),
        Spacer(1, 3 * mm),
        table(sensitivities, [width * 0.75, width * 0.25]),
        Spacer(1, 4 * mm),
        paragraph("Les hypothèses du calcul", st["heading"]),
        paragraph(TEAM_VALUE_NOTE, st["muted"]),
        table(assumptions, [width * 0.42, width * 0.14, width * 0.44], numeric_columns=(1,)),
    ]


def limits_section(st: Styles) -> list[Flowable]:
    return [
        Spacer(1, 4 * mm),
        paragraph("11. Les limites", st["title"]),
        *(paragraph(limit, st["body"]) for limit in LIMITS),
    ]
