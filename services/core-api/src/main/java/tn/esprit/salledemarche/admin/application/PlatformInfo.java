package tn.esprit.salledemarche.admin.application;

/** Nom, version et environnement de la plateforme, affichés dans l'interface (en-tête, page « À propos »). */
public record PlatformInfo(String name, String version, String environment) {}
