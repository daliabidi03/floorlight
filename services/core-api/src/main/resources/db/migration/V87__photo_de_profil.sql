-- Photo de profil (EXT-102, ADR-073) : une image téléversée, recadrée au carré, réduite à 256 px et
-- ré-encodée en PNG par core-api (les métadonnées EXIF ne survivent pas), ou un avatar de la
-- galerie. Gardée en base, jamais servie depuis un dossier : seul son titulaire la lit.
CREATE TABLE user_avatars
(
    user_id      UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    kind         TEXT        NOT NULL CHECK (kind IN ('UPLOAD', 'GALLERY')),
    gallery_key  TEXT,
    image        BYTEA,
    content_type TEXT,
    updated_at   TIMESTAMPTZ NOT NULL,
    CHECK (kind <> 'GALLERY' OR (gallery_key IS NOT NULL AND image IS NULL)),
    CHECK (kind <> 'UPLOAD' OR (image IS NOT NULL AND content_type = 'image/png' AND gallery_key IS NULL)),
    CHECK (image IS NULL OR octet_length(image) <= 524288)
);
