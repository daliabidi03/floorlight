package tn.esprit.salledemarche.shared.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.slf4j.MDC;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class CorrelationIdFilterTest {

    private final CorrelationIdFilter filter = new CorrelationIdFilter();

    @Test
    void keepsASafeIdentifierReceivedFromTheGateway() {
        assertThat(CorrelationIdFilter.resolve("gateway-42")).isEqualTo("gateway-42");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "avec espace", "ligne\nfalsifiée", "{\"level\":\"ERROR\"}"})
    void replacesAnUnsafeIdentifierWithANewUuid(String unsafe) {
        String resolved = CorrelationIdFilter.resolve(unsafe);

        assertThat(resolved).isNotEqualTo(unsafe);
        assertThat(UUID.fromString(resolved)).isNotNull();
    }

    @Test
    void createsAnIdentifierWhenNoneIsReceived() {
        assertThat(UUID.fromString(CorrelationIdFilter.resolve(null))).isNotNull();
    }

    @Test
    void identifierIsInTheLogsDuringTheRequestAndInTheResponse() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/platform/info");
        request.addHeader(CorrelationIdFilter.HEADER, "trace-7");
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicReference<String> seenDuringRequest = new AtomicReference<>();

        filter.doFilter(request, response, new MockFilterChain() {
            @Override
            public void doFilter(
                    jakarta.servlet.ServletRequest servletRequest, jakarta.servlet.ServletResponse servletResponse) {
                seenDuringRequest.set(MDC.get(CorrelationIdFilter.MDC_KEY));
            }
        });

        assertThat(seenDuringRequest.get()).isEqualTo("trace-7");
        assertThat(response.getHeader(CorrelationIdFilter.HEADER)).isEqualTo("trace-7");
        assertThat(MDC.get(CorrelationIdFilter.MDC_KEY)).isNull();
    }
}
