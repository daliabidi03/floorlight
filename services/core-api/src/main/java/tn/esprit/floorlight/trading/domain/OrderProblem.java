package tn.esprit.floorlight.trading.domain;

/** Pourquoi un ordre est refusé, avec un code stable et une explication en français. */
public record OrderProblem(String code, String detail) {}
