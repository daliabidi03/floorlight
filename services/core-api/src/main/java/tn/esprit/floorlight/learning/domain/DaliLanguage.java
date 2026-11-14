package tn.esprit.floorlight.learning.domain;

/**
 * La langue d'une question à Dali (EXT-103) : français, anglais, ou derja tunisienne écrite en
 * lettres latines (« chnowa el VaR », « kifech n3adi ordre »). Dali répond dans la même langue.
 */
public enum DaliLanguage {
    FR("fr"),
    EN("en"),
    DERJA("derja");

    private final String code;

    DaliLanguage(String code) {
        this.code = code;
    }

    /** Le code échangé avec l'interface : « fr », « en », « derja ». */
    public String code() {
        return code;
    }
}
