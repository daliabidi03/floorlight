package tn.esprit.floorlight.reporting.domain;

/** Rédige le PDF d'un rapport (port ; réalisé par market-engine, ADR-040 D5). */
public interface ReportRenderer {

    byte[] render(String content);

    /** La rédaction est indisponible : le rapport reste enregistré, à télécharger plus tard. */
    final class ReportRendererUnavailable extends RuntimeException {

        private static final long serialVersionUID = 1L;

        public ReportRendererUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
