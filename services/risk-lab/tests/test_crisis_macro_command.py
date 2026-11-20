"""La lecture du tableau de l'EIA (ADR-095) : un prix par année, sans prendre l'étiquette d'une
décennie pour un prix, la première décennie commençant en cours de route."""

from pathlib import Path

from app.commands.build_crisis_macro import _brent

# Extrait du tableau publié par l'EIA (prix annuels du Brent, dollars le baril)
EIA_TABLE = """<table><tr><td>1980's</td><td>18.53</td><td>14.91</td><td>18.23</td></tr>
<tr><td>1990's</td><td>23.76</td><td>20.04</td><td>19.32</td><td>17.01</td><td>15.86</td>
<td>17.02</td><td>20.64</td><td>19.11</td><td>12.76</td><td>17.90</td></tr>
<tr><td>2020's</td><td>41.96</td><td>70.86</td><td>100.93</td></tr></table>"""


def test_each_year_gets_its_price_and_the_first_decade_starts_late(tmp_path: Path) -> None:
    (tmp_path / "eia-RBRTE-annual.html").write_text(EIA_TABLE)

    prices = _brent(tmp_path)

    # 1987 à 1989 sont avant 1990, la première année gardée
    assert 1989 not in prices
    assert prices[1990] == 23.76
    assert prices[1999] == 17.90
    # La dernière décennie s'arrête en cours de route : 2020, 2021, 2022
    assert prices[2020] == 41.96
    assert prices[2022] == 100.93
    assert 2023 not in prices
