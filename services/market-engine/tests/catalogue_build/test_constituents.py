"""Constituants des indices : chaque liste lue dans son format (extraits des vraies pages)."""

import pytest

from app.domain.sector_taxonomy import Sector, UnknownSectorError
from app.services.catalogue_build import constituents
from app.services.catalogue_build.constituents import ConstituentListError, floorlight_ticker

SP500 = """{| class="wikitable sortable sticky-header" id="constituents"
! Symbol !! Security !! GICS Sector !! GICS Sub-Industry !! HQ !! Date added !! CIK !! Founded
|-
|| {{NyseSymbol|BRK.B}}
|| [[Berkshire Hathaway]]
|| Financials
|| Multi-Sector Holdings
|| [[Omaha, Nebraska]]
|| 2010-02-16
|| 1067983
|| 1839
|-
|| {{BZX link|CBOE}}
|| [[Cboe Global Markets]]
|| Financials
|| Financial Exchanges & Data
|| [[Chicago, Illinois]]
|| 2017-03-01
|| 0001374310
|| 1973
|}"""

EURO_STOXX = """{| class="wikitable sortable" id="constituents"
! Ticker !! Main listing !! Name !! Corporate form !! Registered office !! Sector !! Founded
|-
|AI.PA || {{Flagicon|France}} {{EuronextParis|AI|FR0000120073|XPAR}} || [[Air Liquide]] || \
''[[Société Anonyme]]'' || {{FRA}} || Materials || 1902
|}"""

FTSE = """{| class="wikitable sortable" id="constituents"
|-
!|Company|| Ticker || ISIN || FTSE industry classification benchmark sector
|-
|[[BT Group]]||BT.A|| {{ISIN|sl=n|GB0030913577}} || Telecommunications Service Providers
|-
|[[BAE Systems]]||BA.|| {{ISIN|sl=n|GB0002634946}} || Aerospace and Defense
|}"""

HANG_SENG = """{| class="wikitable sortable" border="1" id="constituents"
!Ticker
!Name
!Sub-index
|-
|{{SEHK|5}}
|[[HSBC Holdings plc]]
|Finance
|-
|{{SEHK|700}}
|[[Tencent|Tencent Holdings Limited]]
|Commerce & Industry
|}"""

TOPIX = """== 銘柄一覧 ==
* 7203 [[トヨタ自動車]]
* 9984 [[ソフトバンクグループ|ソフトバンクG]]
"""

TUNINDEX = """{| class="wikitable sortable"
|-
! Symbole !! Société !! Nombre de titres admis dans l'indice !! Secteur
|-
| BIAT || [[Banque internationale arabe de Tunisie]] || 35 700 000 || Banques
|-
| SPDIT || SPDIT - SICAF || 28 000 000 || Services financiers
|}"""


def test_sp500_reads_the_market_from_the_symbol_template_and_keeps_the_cik() -> None:
    berkshire, cboe = constituents.sp500(SP500)

    assert berkshire.local_ticker == "BRK.B"
    assert berkshire.yahoo_symbol == "BRK-B"
    assert berkshire.market_code == "NYSE"
    assert berkshire.sector is Sector.FINANCIALS
    assert berkshire.sector_source == "GICS : Financials"
    assert berkshire.cik == "0001067983"
    assert (cboe.market_code, cboe.yahoo_symbol) == ("CBOE_BZX", "CBOE")


def test_euro_stoxx_takes_the_place_from_the_yahoo_suffix_and_the_isin_from_the_listing() -> None:
    (air_liquide,) = constituents.euro_stoxx_50(EURO_STOXX)

    assert air_liquide.market_code == "EURONEXT_PARIS"
    assert air_liquide.local_ticker == "AI"
    assert air_liquide.isin == "FR0000120073"
    assert air_liquide.sector is Sector.MATERIALS
    assert air_liquide.wiki_title == "Air Liquide"


def test_ftse_writes_dotted_tickers_the_yahoo_way() -> None:
    bt, bae = constituents.ftse_100(FTSE)

    assert bt.yahoo_symbol == "BT-A.L"
    assert (bae.local_ticker, bae.yahoo_symbol) == ("BA", "BA.L")
    assert bt.market_code == "LSE"
    assert bt.isin == "GB0030913577"
    assert bt.sector is Sector.COMMUNICATION_SERVICES


def test_hang_seng_pads_codes_and_classifies_commerce_and_industry_company_by_company() -> None:
    hsbc, tencent = constituents.hang_seng(HANG_SENG)

    assert hsbc.yahoo_symbol == "0005.HK"
    assert hsbc.sector is Sector.FINANCIALS
    assert tencent.yahoo_symbol == "0700.HK"
    assert tencent.name == "Tencent Holdings Limited"
    assert tencent.sector is Sector.COMMUNICATION_SERVICES
    assert "classement Floorlight" in tencent.sector_source


def test_topix_core30_reads_the_bullet_list_of_the_japanese_page() -> None:
    toyota, softbank = constituents.topix_core30(TOPIX)

    assert (toyota.yahoo_symbol, toyota.wiki_language) == ("7203.T", "ja")
    assert toyota.sector is Sector.CONSUMER_DISCRETIONARY
    assert softbank.wiki_title == "ソフトバンクグループ"


def test_tunindex_values_have_no_yahoo_symbol() -> None:
    biat, spdit = constituents.tunindex(TUNINDEX)

    assert biat.yahoo_symbol is None
    assert biat.market_code == "BVMT"
    assert biat.sector is Sector.FINANCIALS
    assert spdit.wiki_title is None
    assert spdit.name == "SPDIT - SICAF"


def test_an_unknown_template_or_sector_stops_the_build() -> None:
    with pytest.raises(ConstituentListError, match="illisible"):
        constituents.sp500(SP500.replace("NyseSymbol", "OtcSymbol"))
    with pytest.raises(UnknownSectorError, match="Gadgets"):
        constituents.euro_stoxx_50(EURO_STOXX.replace("Materials", "Gadgets"))


def test_floorlight_tickers_keep_only_letters_digits_and_dashes() -> None:
    assert floorlight_ticker("BRK.B") == "BRK-B"
    assert floorlight_ticker("M&M") == "M-M"
    assert floorlight_ticker(" biat ") == "BIAT"
    assert floorlight_ticker("BA.") == "BA"
