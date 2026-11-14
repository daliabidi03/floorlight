-- L'adresse publique d'où la connexion est partie (EXT-105, ADR-075) : le site local ou son tunnel.
-- L'échange du code reprend exactement la même adresse de retour ; nulle : l'adresse par défaut.
ALTER TABLE core.oidc_requests
    ADD COLUMN redirect_base TEXT,
    ADD CONSTRAINT oidc_requests_redirect_base_check
        CHECK (redirect_base IS NULL OR redirect_base ~ '^https://[^/?#]+$');
