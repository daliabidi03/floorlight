package tn.esprit.salledemarche.shared.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class AccessLogFilterTest {

    private final Logger accessLogger = (Logger) LoggerFactory.getLogger("floorlight.access");
    private final ListAppender<ILoggingEvent> appender = new ListAppender<>();

    @BeforeEach
    void captureAccessLog() {
        appender.start();
        accessLogger.addAppender(appender);
    }

    @AfterEach
    void releaseAccessLog() {
        accessLogger.detachAppender(appender);
    }

    @Test
    void writesOneLineWithMethodPathStatusDurationAndCorrelationId() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/platform/info");
        request.addHeader(CorrelationIdFilter.HEADER, "trace-7");
        MockHttpServletResponse response = new MockHttpServletResponse();

        new CorrelationIdFilter()
                .doFilter(
                        request,
                        response,
                        (req, res) -> new AccessLogFilter().doFilter(req, res, new MockFilterChain()));

        assertThat(appender.list).hasSize(1);
        ILoggingEvent line = appender.list.getFirst();
        Map<String, Object> fields =
                line.getKeyValuePairs().stream().collect(Collectors.toMap(pair -> pair.key, pair -> pair.value));
        assertThat(fields)
                .containsEntry("method", "GET")
                .containsEntry("path", "/api/v1/platform/info")
                .containsEntry("status", 200)
                .containsKey("durationMs");
        assertThat(line.getMDCPropertyMap()).containsEntry(CorrelationIdFilter.MDC_KEY, "trace-7");
    }

    @Test
    void healthChecksAreNotWrittenInTheAccessLog() throws Exception {
        new AccessLogFilter()
                .doFilter(
                        new MockHttpServletRequest("GET", "/api/v1/health"),
                        new MockHttpServletResponse(),
                        new MockFilterChain());

        assertThat(appender.list).isEmpty();
    }
}
