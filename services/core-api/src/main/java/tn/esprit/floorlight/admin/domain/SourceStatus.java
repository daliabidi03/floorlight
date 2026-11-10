package tn.esprit.floorlight.admin.domain;

import java.time.Instant;

/**
 * Une source de données et son état (ADM-12) : le fil des prix, chaque fournisseur de cotations
 * réelles, les flux d'actualités.
 *
 * @param lastSuccessAt dernière réponse réussie, nulle si inconnue
 * @param detail ce qui ne va pas, en français ; nul quand tout va bien
 * @param instruments instruments couverts par un fournisseur de cotations (EXT-57) ; nul sinon
 * @param realPrices parmi eux, ceux qui ont un vrai cours publié ; nul sinon
 */
public record SourceStatus(
        String code,
        String name,
        SourceState state,
        Instant lastSuccessAt,
        String detail,
        Integer instruments,
        Integer realPrices) {

    /** Une source qui ne sert pas d'instruments (fil des prix, actualités). */
    public SourceStatus(String code, String name, SourceState state, Instant lastSuccessAt, String detail) {
        this(code, name, state, lastSuccessAt, detail, null, null);
    }
}
