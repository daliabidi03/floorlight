package tn.esprit.floorlight.support;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;
import tn.esprit.floorlight.reporting.domain.ReportRenderer;

/** Rédaction des tests : market-engine ne tourne pas. Garde le dernier contenu reçu. */
public class ScriptedReportRenderer implements ReportRenderer {

    private final AtomicReference<String> lastContent = new AtomicReference<>();
    private volatile boolean isUnavailable;

    @Override
    public byte[] render(String content) {
        lastContent.set(content);
        if (isUnavailable) {
            throw new ReportRendererUnavailable("panne simulée", null);
        }
        return "%PDF-rapport".getBytes(StandardCharsets.US_ASCII);
    }

    public String lastContent() {
        return lastContent.get();
    }

    public void setUnavailable(boolean isUnavailable) {
        this.isUnavailable = isUnavailable;
    }
}
