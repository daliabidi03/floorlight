package tn.esprit.floorlight.shared;

import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Fichier CSV des exports de l'administration (refonte 2, ADR-022 D11), aux mêmes règles que
 * l'export de l'interface ({@code shared/lib/csv.ts}) : séparateur « ; » et marque BOM UTF-8, ce
 * qu'attend Excel en français, fins de ligne CRLF. Une cellule qui commencerait une formule
 * ({@code =}, {@code +}, {@code -}, {@code @}) est précédée d'une apostrophe : un tableur l'affiche
 * sans l'exécuter (injection de formule, CWE-1236). Un nombre négatif reste un nombre.
 */
public final class CsvDocument {

    public static final String MEDIA_TYPE = "text/csv;charset=UTF-8";

    private static final String SEPARATOR = ";";
    private static final String LINE_END = "\r\n";
    private static final String BYTE_ORDER_MARK = "﻿";
    private static final Pattern FORMULA_START = Pattern.compile("^[=+\\-@\\t\\r]");
    private static final Pattern NUMBER = Pattern.compile("^-?\\d+([.,]\\d+)?$");
    private static final Pattern MUST_BE_QUOTED = Pattern.compile("[\";\\n\\r]");

    private final StringBuilder content = new StringBuilder(BYTE_ORDER_MARK);

    public CsvDocument(List<String> headers) {
        append(headers);
    }

    /** Ajoute une ligne ; une cellule absente ({@code null}) reste vide. */
    public CsvDocument line(List<String> cells) {
        content.append(LINE_END);
        append(cells);
        return this;
    }

    public String text() {
        return content.toString();
    }

    private void append(List<String> cells) {
        content.append(cells.stream().map(CsvDocument::escape).collect(Collectors.joining(SEPARATOR)));
    }

    static String escape(String cell) {
        if (cell == null) {
            return "";
        }
        String safe =
                FORMULA_START.matcher(cell).find() && !NUMBER.matcher(cell).matches() ? "'" + cell : cell;
        return MUST_BE_QUOTED.matcher(safe).find() ? "\"" + safe.replace("\"", "\"\"") + "\"" : safe;
    }
}
