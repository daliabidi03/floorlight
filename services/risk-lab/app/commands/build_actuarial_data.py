"""Prépare l'échantillon versionné de freMTPL2 (ADR-038 D2), sur le poste.

Lit les tables préparées par `task data:ml` et écrit un fichier léger dans `app/data/`. Les modèles
tournent ensuite sans `data/`, ni en conteneur ni en CI :

    uv run --project ../../libs/datasets python -m app.commands.build_actuarial_data ../../data
"""

import gzip
import sys
from pathlib import Path

import pandas as pd

SAMPLE_SIZE = 100_000
SEED = 20261106
MAX_EXPOSURE_YEARS = 1.0
MAX_CLAIMS_PER_POLICY = 4
MAX_AMOUNT_PER_POLICY = 200_000.0
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "fremtpl2-sample.csv.gz"
COLUMNS = {
    "ClaimNb": "claim_count",
    "Exposure": "exposure",
    "ClaimAmount": "claim_amount",
    "Area": "area",
    "VehPower": "vehicle_power",
    "VehAge": "vehicle_age",
    "VehBrand": "vehicle_brand",
    "VehGas": "fuel",
    "DrivAge": "driver_age",
    "BonusMalus": "bonus_malus",
    "Density": "density",
    "Region": "region",
}


def treated_policies(policies: pd.DataFrame, claims: pd.DataFrame) -> pd.DataFrame:
    """Le traitement d'ADR-038 D2 : ce que la fréquence et le coût moyen peuvent partager.

    Un sinistre sans contrat est écarté par la jointure. Un contrat qui déclare un sinistre sans
    aucun montant repasse à zéro sinistre : la fréquence et le coût restent cohérents.
    """
    amounts = claims.groupby("IDpol")["ClaimAmount"].sum().rename("ClaimAmount")
    table = policies.join(amounts, on="IDpol")
    table["ClaimAmount"] = table["ClaimAmount"].fillna(0.0).clip(upper=MAX_AMOUNT_PER_POLICY)
    table["Exposure"] = table["Exposure"].clip(upper=MAX_EXPOSURE_YEARS)
    table["ClaimNb"] = table["ClaimNb"].clip(upper=MAX_CLAIMS_PER_POLICY)
    table.loc[table["ClaimAmount"] <= 0, "ClaimNb"] = 0
    return table


def sample_of(table: pd.DataFrame) -> pd.DataFrame:
    """Un tirage uniforme, à graine fixe : la fréquence de l'échantillon reste celle du jeu."""
    chosen = table.sample(SAMPLE_SIZE, random_state=SEED)
    return chosen[list(COLUMNS)].rename(columns=COLUMNS).round({"exposure": 4, "claim_amount": 2})


def main(data_folder: Path) -> None:
    folder = data_folder / "processed/risk-lab/actuarial/fremtpl2"
    policies = pd.read_parquet(folder / "policies.parquet")
    claims = pd.read_parquet(folder / "claims.parquet")
    sample = sample_of(treated_policies(policies, claims))
    # `mtime=0` : le même fichier octet pour octet à chaque préparation
    with OUTPUT.open("wb") as file, gzip.GzipFile(fileobj=file, mode="wb", mtime=0) as archive:
        archive.write(sample.to_csv(index=False).encode())
    sys.stdout.write(f"{OUTPUT.name} : {len(sample)} contrats, {OUTPUT.stat().st_size} octets\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
