package tn.esprit.floorlight.admin.domain;

import java.time.Instant;

/**
 * Une source de données et son état (ADM-12) : le fil des prix, chaque fournisseur de cotations
 * réelles, les flux d'actualités.
 *
 * @param lastSuccessAt dernière réponse réussie, nulle si inconnue
 * @param detail ce qui ne va pas, en français ; nul quand tout va bien
 */
public record SourceStatus(String code, String name, SourceState state, Instant lastSuccessAt, String detail) {}
