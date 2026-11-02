-- Académie (Phase 6, tranche 6a ; ADR-023) : parcours et leçons, chargés une fois depuis
-- resources/academy/*.json par la migration Java V40 (AcademyContentMigration), puis modifiés par
-- l'éditeur de contenus (ADM-03). Le contenu d'une leçon est fait de blocs typés, jamais de HTML.

CREATE TABLE courses
(
    level      TEXT PRIMARY KEY CHECK (level IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')),
    position   SMALLINT    NOT NULL UNIQUE CHECK (position > 0),
    title      TEXT        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 60),
    summary    TEXT        NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 300),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE lessons
(
    slug             TEXT PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    course_level     TEXT        NOT NULL REFERENCES courses (level),
    position         SMALLINT    NOT NULL CHECK (position > 0),
    title            TEXT        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 90),
    summary          TEXT        NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 240),
    duration_minutes SMALLINT    NOT NULL CHECK (duration_minutes BETWEEN 1 AND 15),
    -- Une fiche par classe d'actifs (FOR-02) : les autres leçons n'en ont pas
    asset_class      TEXT UNIQUE CHECK (asset_class IN ('EQUITY', 'BOND', 'COMMODITY', 'FOREX')),
    -- Compétences, mots du glossaire, sections, schéma interactif, lien vers le simulateur
    content          JSONB       NOT NULL,
    version          INTEGER     NOT NULL DEFAULT 1 CHECK (version > 0),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (course_level, position)
);

-- Lien inverse (CTX-03, ADR-023 D5) : la leçon qui explique chaque terme du glossaire
ALTER TABLE glossary_terms
    ADD COLUMN lesson_slug TEXT REFERENCES lessons (slug) ON DELETE SET NULL;

-- Rubrique « Produits dérivés » pour les leçons sur les options (FOR-04)
ALTER TABLE glossary_terms DROP CONSTRAINT glossary_terms_category_check;
ALTER TABLE glossary_terms
    ADD CONSTRAINT glossary_terms_category_check
        CHECK (category IN ('MARKETS', 'TRADING', 'RISK', 'TECHNICAL_ANALYSIS', 'FUNDAMENTAL_ANALYSIS',
                            'BONDS', 'MACROECONOMICS', 'COMMODITIES', 'DERIVATIVES', 'SIMULATION', 'DATA'));

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('call-option', 'DERIVATIVES', $$Option d'achat (call)$$,
 $$Droit, sans obligation, d'acheter un actif à un prix fixé (le prix d'exercice) jusqu'à une date donnée, en échange d'une prime.$$,
 $$Call de prix d'exercice 100 payé 4 : si l'actif finit à 110, il rapporte 110 − 100 − 4 = 6 par action.$$),
('put-option', 'DERIVATIVES', $$Option de vente (put)$$,
 $$Droit, sans obligation, de vendre un actif à un prix fixé (le prix d'exercice) jusqu'à une date donnée, en échange d'une prime.$$,
 $$Put de prix d'exercice 100 payé 3 : si l'actif finit à 90, il rapporte 100 − 90 − 3 = 7 par action.$$),
('strike-price', 'DERIVATIVES', $$Prix d'exercice$$,
 $$Prix auquel une option permet d'acheter (call) ou de vendre (put) l'actif sous-jacent.$$,
 $$Un call de prix d'exercice 100 permet d'acheter à 100 une action qui en vaut 110.$$),
('option-premium', 'DERIVATIVES', $$Prime d'une option$$,
 $$Prix payé par l'acheteur d'une option à son vendeur ; c'est tout ce que l'acheteur peut perdre.$$,
 $$Prime de 4 par action sur 100 actions : 400 payés, la perte maximale de l'acheteur.$$),
('black-scholes', 'DERIVATIVES', $$Modèle de Black et Scholes$$,
 $$Formule qui donne le prix théorique d'une option à partir du prix de l'actif, du prix d'exercice, du temps restant, de la volatilité et du taux sans risque.$$,
 $$Action à 100, prix d'exercice 100, échéance 1 an, volatilité 20 %, taux 0 % : un call vaut environ 7,97.$$),
('covered-call', 'DERIVATIVES', $$Call couvert$$,
 $$Détenir une action et vendre un call sur elle : la prime amortit une baisse, en échange d'un gain plafonné au prix d'exercice.$$,
 $$Action achetée 100, call 110 vendu 1,50 : si l'action finit à 120, le gain est plafonné à 10 + 1,50 = 11,50.$$),
('straddle', 'DERIVATIVES', $$Straddle$$,
 $$Achat d'un call et d'un put au même prix d'exercice : gagne si le prix bouge beaucoup, dans un sens ou dans l'autre.$$,
 $$Call 100 payé 4 et put 100 payé 3,50 : gain si l'actif finit au-dessus de 107,50 ou au-dessous de 92,50.$$),
('vertical-spread', 'DERIVATIVES', $$Spread d'options$$,
 $$Achat d'une option et vente d'une autre de même type et même échéance à un autre prix d'exercice : le coût baisse, le gain est plafonné.$$,
 $$Achat du call 100 à 4, vente du call 110 à 1,50 : coût 2,50, gain maximal 7,50.$$),
('hedging', 'DERIVATIVES', $$Couverture$$,
 $$Position prise pour compenser une perte possible sur une autre : elle réduit le risque, et aussi le gain possible.$$,
 $$Créance de 34 000 TND en euros couverte à 80 % : si l'euro baisse de 3 %, la perte passe de 1 020 à 204 TND.$$),
('pairs-trading', 'DERIVATIVES', $$Trading de paires$$,
 $$Acheter un actif et vendre un actif proche quand l'écart entre eux s'éloigne de sa moyenne, en pariant sur son retour.$$,
 $$Rapport habituel de 1,50 entre deux banques, aujourd'hui 1,62 : on vend la plus chère et on achète l'autre.$$);
