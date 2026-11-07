package tn.esprit.floorlight.reporting.infrastructure;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.reporting.domain.ReportRenderer;

/** La rédaction du PDF chez market-engine, qui rédige déjà ceux des backtests (ADR-040 D5). */
@Component
class MarketEngineReportRenderer implements ReportRenderer {

    static final String RENDER_PATH = "/internal/v1/reports/weekly-portfolio";

    private final RestClient client;

    MarketEngineReportRenderer(@Qualifier("marketEngineRestClient") RestClient client) {
        this.client = client;
    }

    @Override
    public byte[] render(String content) {
        try {
            return client.post()
                    .uri(RENDER_PATH)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(content)
                    .retrieve()
                    .body(byte[].class);
        } catch (RestClientException failure) {
            throw new ReportRendererUnavailable("la rédaction du rapport a échoué", failure);
        }
    }
}
