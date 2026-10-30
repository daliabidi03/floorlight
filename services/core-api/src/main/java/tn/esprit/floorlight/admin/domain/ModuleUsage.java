package tn.esprit.floorlight.admin.domain;

/** Actions inscrites au journal d'audit sur la période, pour un module (ADM-11). */
public record ModuleUsage(PlatformModule module, long actions) {}
