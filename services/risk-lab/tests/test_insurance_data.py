"""Les contrats de référence : la fréquence et le coût moyen (F-ACT-01)."""

import pandas as pd
import pytest

from app.commands.build_actuarial_data import treated_policies
from app.services.insurance_data import load_policies, summary_of


def test_the_summary_by_hand() -> None:
    """2 sinistres pour 4 ans d'exposition : 0,5 par an ; 900 / 2 = 450 ; 900 / 4 = 225."""
    policies = pd.DataFrame(
        {"exposure": [1.0, 3.0], "claim_count": [2, 0], "claim_amount": [900.0, 0.0]}
    )

    summary = summary_of(policies)

    assert summary.claim_frequency == pytest.approx(0.5)
    assert summary.mean_claim_cost == pytest.approx(450.0)
    assert summary.pure_premium == pytest.approx(225.0)


def test_a_claim_without_amount_does_not_count() -> None:
    policies = pd.DataFrame({"IDpol": [1, 2], "ClaimNb": [1, 1], "Exposure": [1.0, 1.0]})
    claims = pd.DataFrame({"IDpol": [2], "ClaimAmount": [500.0]})

    treated = treated_policies(policies, claims)

    assert treated["ClaimNb"].tolist() == [0, 1]


def test_the_treatment_caps_what_the_models_cannot_use() -> None:
    policies = pd.DataFrame({"IDpol": [1], "ClaimNb": [16], "Exposure": [2.01]})
    claims = pd.DataFrame({"IDpol": [1, 1], "ClaimAmount": [150_000.0, 150_000.0]})

    treated = treated_policies(policies, claims)

    assert treated["ClaimNb"].tolist() == [4]
    assert treated["Exposure"].tolist() == [1.0]
    assert treated["ClaimAmount"].tolist() == [200_000.0]


def test_a_claim_of_an_unknown_policy_is_set_aside() -> None:
    policies = pd.DataFrame({"IDpol": [1], "ClaimNb": [1], "Exposure": [1.0]})
    claims = pd.DataFrame({"IDpol": [1, 99], "ClaimAmount": [100.0, 7_000.0]})

    treated = treated_policies(policies, claims)

    assert treated["ClaimAmount"].tolist() == [100.0]


def test_the_sample_keeps_every_policy_valid() -> None:
    policies = load_policies()

    assert len(policies) == 100_000
    assert policies["exposure"].between(0, 1, inclusive="right").all()
    assert policies["claim_count"].between(0, 4).all()
    assert (policies.loc[policies["claim_count"] > 0, "claim_amount"] > 0).all()
    assert (policies.loc[policies["claim_count"] == 0, "claim_amount"] == 0).all()
