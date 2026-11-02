package tn.esprit.floorlight.shared;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Exports CSV de l'administration (ADR-022 D11) : pour Excel en français, sans formule exécutable. */
class CsvDocumentTest {

    @Test
    void aDocumentStartsWithTheByteOrderMarkAndSeparatesWithSemicolonsAndCrlf() {
        String text = new CsvDocument(List.of("Pseudonyme", "Statut"))
                .line(List.of("Inès", "Actif"))
                .line(Arrays.asList("Nour", null))
                .text();

        assertThat(text).isEqualTo("﻿Pseudonyme;Statut\r\nInès;Actif\r\nNour;");
    }

    @Test
    void aCellWithASeparatorAQuoteOrALineBreakIsQuoted() {
        assertThat(CsvDocument.escape("a;b")).isEqualTo("\"a;b\"");
        assertThat(CsvDocument.escape("le \"vrai\" nom")).isEqualTo("\"le \"\"vrai\"\" nom\"");
        assertThat(CsvDocument.escape("deux\nlignes")).isEqualTo("\"deux\nlignes\"");
    }

    @Test
    void aCellThatWouldStartAFormulaIsNeutralizedButANegativeNumberStaysANumber() {
        assertThat(CsvDocument.escape("=HYPERLINK(\"http://x\")")).isEqualTo("\"'=HYPERLINK(\"\"http://x\"\")\"");
        assertThat(CsvDocument.escape("+33 6 00")).isEqualTo("'+33 6 00");
        assertThat(CsvDocument.escape("@SUM(A1)")).isEqualTo("'@SUM(A1)");
        assertThat(CsvDocument.escape("-cmd")).isEqualTo("'-cmd");
        assertThat(CsvDocument.escape("-1,5")).isEqualTo("-1,5");
        assertThat(CsvDocument.escape("-12")).isEqualTo("-12");
    }
}
