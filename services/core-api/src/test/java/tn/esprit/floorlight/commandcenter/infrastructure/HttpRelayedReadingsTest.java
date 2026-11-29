package tn.esprit.floorlight.commandcenter.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.AgentPreview;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.BacktestPreview;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.StressPreview;
import tn.esprit.floorlight.commandcenter.domain.MarketPulse;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Les réponses des services, lues champ par champ (EXT-243, B.7) : sur des extraits de leurs formats
 * réels, un champ de plus ne gêne pas et un champ absent reste vide.
 */
class HttpRelayedReadingsTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private static JsonNode json(String text) {
        return JSON.readTree(text);
    }

    @Test
    void readsTheMarketPulseOfMarketEngine() {
        MarketPulse pulse = HttpRelayedReadings.pulseOf(json("""
                {"measuredAt": "2026-11-27T21:15:00Z", "marketMode": "SIMULATED",
                 "regime": {"direction": "RISING", "strength": "MODERATE", "volatilityLevel": "LOW", "score": 1,
                            "advancingShare": 0.58, "indexTrend": 0.021, "volatility": 0.149,
                            "trendSymbols": ["SPX", "SX5E", "CAC40"], "sessions": 20, "unknownField": 1},
                 "breadth": {"advancing": 612, "declining": 441, "unchanged": 3, "advancingShare": 0.581},
                 "benchmarkVolatility": {"symbol": "SPX", "name": "S&P 500", "value": 0.149,
                                         "lastDay": "2026-11-27", "sessions": 20, "hasSyntheticHistory": true},
                 "instrumentsFollowed": 998,
                 "indices": [{"item": {"symbol": "TUNINDEX", "name": "TUNINDEX", "unit": "TND", "provider": null,
                                       "lastValue": 18703.05, "lastDay": "2026-11-27", "changeRatio": 0.0008,
                                       "relativeVolume": null, "hasSyntheticHistory": true, "sources": []},
                              "closes": [{"day": "2026-11-26", "close": 18688.1}, {"day": "2026-11-27", "close": 18703.05}]}],
                 "movers": [],
                 "agenda": [{"source": "ECB_CALENDAR", "zone": "EA", "category": "CENTRAL_BANK",
                             "title": "Monetary policy meeting", "day": "2026-12-10", "startsAt": null, "isTentative": false}],
                 "agendaSources": [{"code": "ECB_CALENDAR", "name": "BCE", "url": "https://www.ecb.europa.eu",
                                    "licence": "Citée", "retrievedAt": "2026-11-28T16:41:50.569723Z"}]}
                """));

        assertThat(pulse.regime()).hasValueSatisfying(regime -> {
            assertThat(regime.direction()).isEqualTo("RISING");
            assertThat(regime.strength()).contains("MODERATE");
            assertThat(regime.trendSymbols()).containsExactly("SPX", "SX5E", "CAC40");
        });
        assertThat(pulse.breadth().advancing()).isEqualTo(612);
        // Relecture n° 2 : le mode du moteur et la nature des clôtures de la volatilité suivent
        assertThat(pulse.marketMode()).isEqualTo("SIMULATED");
        assertThat(pulse.benchmarkVolatility())
                .hasValueSatisfying(volatility ->
                        assertThat(volatility.hasSyntheticHistory()).isTrue());
        MarketPulse.Mover index = pulse.indices().getFirst().item();
        // Un cours simulé n'a pas de fournisseur ; une activité relative absente reste vide
        assertThat(index.provider()).isEmpty();
        assertThat(index.relativeVolume()).isEmpty();
        assertThat(index.hasSyntheticHistory()).isTrue();
        assertThat(pulse.indices().getFirst().closes()).hasSize(2);
        assertThat(pulse.agenda().getFirst().day()).isEqualTo(LocalDate.of(2026, 12, 10));
        assertThat(pulse.agendaSources().getFirst().retrievedAt()).isPresent();
    }

    @Test
    void aPulseWithoutVolatilityNorRegimeKeepsThemEmpty() {
        MarketPulse pulse = HttpRelayedReadings.pulseOf(json("""
                {"measuredAt": null, "marketMode": "REAL_DELAYED", "regime": null,
                 "breadth": {"advancing": 0, "declining": 0, "unchanged": 0, "advancingShare": null},
                 "benchmarkVolatility": null, "instrumentsFollowed": 0,
                 "indices": [], "movers": [], "agenda": [], "agendaSources": []}
                """));

        assertThat(pulse.benchmarkVolatility()).isEmpty();
        assertThat(pulse.regime()).isEmpty();
        assertThat(pulse.measuredAt()).isEmpty();
        assertThat(pulse.marketMode()).isEqualTo("REAL_DELAYED");
    }

    @Test
    void aBacktestKeepsEachStrategyInBaseHundredAndMarksTheBuyAndHold() {
        BacktestPreview backtest = HttpRelayedReadings.backtestOf(json("""
                {"id": "d89c", "name": "KO du 03/11/2021 au 03/11/2026", "symbol": "KO", "currency": "USD",
                 "firstDay": "2021-11-03", "lastDay": "2026-11-03", "isSynthetic": false,
                 "strategies": [
                   {"name": "Achat-conservation", "templateId": "buy-and-hold", "metrics": {"totalReturn": "0.683465499"},
                    "equity": [{"day": "2021-11-03", "value": "10000.00"}, {"day": "2026-11-03", "value": "16834.65"}]},
                   {"name": "Croisement de moyennes", "templateId": "moving-average-crossover", "metrics": {"totalReturn": "0.12"},
                    "equity": [{"day": "2021-11-03", "value": "10000.00"}, {"day": "2026-11-03", "value": "11200.00"}]}]}
                """));

        assertThat(backtest.strategies())
                .extracting(line -> line.isBuyAndHold())
                .containsExactly(true, false);
        List<Double> buyAndHold = backtest.strategies().getFirst().points();
        assertThat(buyAndHold.getFirst()).isEqualTo(100.0);
        assertThat(buyAndHold.getLast()).isCloseTo(168.3465, within(1e-9));
        assertThat(backtest.strategies().getFirst().totalReturn()).isCloseTo(0.683465499, within(1e-9));
    }

    @Test
    void aLongCurveIsReducedToFortyEvenlySpacedPointsStartingAtOneHundred() {
        List<Double> values =
                IntStream.range(0, 1255).mapToObj(index -> 1000.0 + index).toList();

        List<Double> points = HttpRelayedReadings.baseHundred(values);

        assertThat(points).hasSize(HttpRelayedReadings.PREVIEW_POINTS);
        assertThat(points.getFirst()).isEqualTo(100.0);
        // La dernière valeur, 2 254, sur 1 000 au départ
        assertThat(points.getLast()).isCloseTo(225.4, within(1e-9));
        assertThat(HttpRelayedReadings.baseHundred(List.of())).isEmpty();
    }

    @Test
    void theAgentIsComparedToTheBuyAndHoldOfItsTestPeriod() {
        AgentPreview agent = HttpRelayedReadings.agentOf(json("""
                {"id": "1edd", "symbol": "KO", "algorithm": "PPO", "computedAt": "2026-11-08T20:20:00.967858Z",
                 "isSynthetic": false,
                 "comparison": [{"code": "AGENT", "totalReturn": 0.229}, {"code": "BUY_AND_HOLD", "totalReturn": 0.18}]}
                """));

        assertThat(agent.agentReturn()).contains(0.229);
        assertThat(agent.buyAndHoldReturn()).contains(0.18);
    }

    @Test
    void aStressTestKeepsTheLowestSolvencyOfEachBankAndTheBctMinimum() {
        StressPreview stress = HttpRelayedReadings.stressOf(json("""
                        {"id": "4327", "scenarioName": "Chocs simultanés", "computedAt": "2026-11-26T18:45:57.234266Z",
                         "banks": [{"bankCode": "TN-BIAT", "bankName": "BIAT",
                                    "indicators": [{"code": "NPL_RATIO", "start": 0.07},
                                                   {"code": "SOLVENCY_RATIO", "start": 0.1538,
                                                    "values": [0.0878, 0.0726, 0.0709], "zones": ["RED", "RED", "RED"]}]},
                                   {"bankCode": "TN-X", "bankName": "Sans solvabilité", "indicators": []}]}
                        """), "Chocs simultanés", false);

        assertThat(stress.minimumSolvency()).isEqualTo(0.10);
        assertThat(stress.banks()).singleElement().satisfies(bank -> {
            assertThat(bank.startSolvency()).isEqualTo(0.1538);
            assertThat(bank.worstSolvency()).isEqualTo(0.0709);
        });
    }
}
