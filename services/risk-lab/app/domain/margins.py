"""La marge d'un produit (ACT-02, ADR-038 D5, F-ACT-08) : primes, sinistres, rentabilité."""

from dataclasses import dataclass

import numpy as np

from app.domain.pricing import FloatArray


@dataclass(frozen=True)
class MarginLine:
    """Ce qu'un groupe de contrats rapporte et coûte, sur une année d'exposition."""

    exposure: float
    premiums: float
    expected_claims: float
    observed_claims: float

    @property
    def margin(self) -> float:
        """F-ACT-08 : les primes collectées moins les sinistres attendus."""
        return self.premiums - self.expected_claims

    @property
    def loss_ratio(self) -> float:
        """F-ACT-08 : les sinistres attendus rapportés aux primes."""
        return self.expected_claims / self.premiums if self.premiums > 0 else 0.0

    @property
    def observed_ratio(self) -> float:
        """Le même ratio avec les sinistres réellement observés sur ces contrats."""
        return self.observed_claims / self.premiums if self.premiums > 0 else 0.0


def paid_claims(
    amounts: FloatArray, counts: FloatArray, deductible: float, limit: float | None
) -> FloatArray:
    """Ce que l'assureur aurait payé : la franchise et le plafond jouent sinistre par sinistre.

    Le jeu ne donne que le coût moyen d'un contrat : chaque sinistre d'un contrat vaut ce coût.
    """
    mean_cost = np.divide(amounts, counts, out=np.zeros_like(amounts), where=counts > 0)
    capped = mean_cost if limit is None else np.minimum(mean_cost, limit)
    paid: FloatArray = np.maximum(capped - deductible, 0.0) * counts
    return paid
