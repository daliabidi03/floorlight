package tn.esprit.floorlight.demo.domain;

import java.time.LocalDate;
import java.util.List;

/** Les séances réelles des instruments négociables bien couverts sur une période (market-engine). */
public interface RealHistory {

    List<InstrumentHistory> load(LocalDate firstDay, LocalDate lastDay);

    /** Un instrument et ses séances réelles, de la plus ancienne à la plus récente. */
    record InstrumentHistory(String symbol, String assetClass, String currency, List<ReplayedSession> sessions) {}
}
