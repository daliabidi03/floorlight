package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;

/**
 * Une tranche de rendement et le nombre de clients qui y tombent (ADM-11).
 *
 * @param from borne basse comprise, nulle pour la première tranche
 * @param to borne haute exclue, nulle pour la dernière tranche
 */
public record PerformanceBucket(BigDecimal from, BigDecimal to, long clients) {}
