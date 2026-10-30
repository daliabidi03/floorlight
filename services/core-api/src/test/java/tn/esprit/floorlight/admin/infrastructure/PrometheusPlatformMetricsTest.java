package tn.esprit.floorlight.admin.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.ExpectedCount.manyTimes;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import tn.esprit.floorlight.admin.domain.PlatformMetrics;
import tn.esprit.floorlight.admin.domain.ServiceMetrics;

/** Lecture des mesures dans l'API de Prometheus (ADM-12), sur un faux Prometheus. */
class PrometheusPlatformMetricsTest {

    private static String vector(String... jobsAndValues) {
        StringBuilder result = new StringBuilder();
        for (int index = 0; index < jobsAndValues.length; index += 2) {
            if (!result.isEmpty()) {
                result.append(',');
            }
            result.append("{\"metric\":{\"job\":\"%s\"},\"value\":[1761858000.0,\"%s\"]}"
                    .formatted(jobsAndValues[index], jobsAndValues[index + 1]));
        }
        return "{\"status\":\"success\",\"data\":{\"resultType\":\"vector\",\"result\":[" + result + "]}}";
    }

    /** Une réponse par requête PromQL, reconnue dans l'adresse décodée. */
    private static final Map<String, String> ANSWERS = Map.of(
            PrometheusPlatformMetrics.UP, vector("core-api", "1", "gateway", "1", "risk-lab", "0"),
            PrometheusPlatformMetrics.AVAILABILITY_24H, vector("core-api", "0.9993", "gateway", "1", "risk-lab", "0.5"),
            PrometheusPlatformMetrics.REQUESTS_PER_SECOND, vector("core-api", "12.5", "gateway", "15"),
            PrometheusPlatformMetrics.ERROR_RATIO, vector("core-api", "NaN", "gateway", "0.01"),
            PrometheusPlatformMetrics.P95_LATENCY, vector("core-api", "0.042", "gateway", "0.065"),
            PrometheusPlatformMetrics.API_P95_LATENCY, vector("", "0.085"));

    @Test
    void eachServiceGetsItsMeasuresAndANotANumberIsAbsent() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://prometheus:9090");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(manyTimes(), requestTo(Matchers.startsWith("http://prometheus:9090/api/v1/query")))
                .andRespond(request -> {
                    String query = URLDecoder.decode(
                            request.getURI().getRawQuery().substring("query=".length()), StandardCharsets.UTF_8);
                    return withSuccess(ANSWERS.get(query), MediaType.APPLICATION_JSON)
                            .createResponse(request);
                });

        PlatformMetrics metrics =
                new PrometheusPlatformMetrics(builder.build()).read().orElseThrow();

        assertThat(metrics.services())
                .extracting(ServiceMetrics::job)
                .containsExactly("core-api", "gateway", "risk-lab");
        ServiceMetrics coreApi = metrics.services().getFirst();
        assertThat(coreApi).isEqualTo(new ServiceMetrics("core-api", true, 0.9993, 12.5, null, 0.042));
        assertThat(metrics.services().getLast().isUp()).isFalse();
        assertThat(metrics.services().getLast().requestsPerSecond()).isNull();
        assertThat(metrics.apiP95LatencySeconds()).isEqualTo(0.085);
    }

    @Test
    void anAbsentPrometheusMeansNoMeasureRatherThanAnError() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://prometheus:9090");
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(manyTimes(), requestTo(Matchers.startsWith("http://prometheus:9090/api/v1/query")))
                .andRespond(withServerError());

        assertThat(new PrometheusPlatformMetrics(builder.build()).read()).isEmpty();
    }
}
