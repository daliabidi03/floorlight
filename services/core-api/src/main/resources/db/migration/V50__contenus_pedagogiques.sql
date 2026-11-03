-- Contenus pédagogiques gérés par le formateur (ADM-03, ADR-027)

-- Une leçon : brouillon, publiée (vue des élèves) ou archivée (D2). Le contenu livré est publié.
ALTER TABLE lessons
    ADD COLUMN status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED'));

-- « Monter », « Descendre » : deux rangs échangés dans la même transaction (vérifié à la fin)
ALTER TABLE lessons DROP CONSTRAINT lessons_course_level_position_key;
ALTER TABLE lessons
    ADD CONSTRAINT lessons_course_level_position_key UNIQUE (course_level, position) DEFERRABLE INITIALLY DEFERRED;

-- Une question modifiée est archivée et remplacée (D3) ; un exercice archivé quitte sa leçon (D4).
-- Les tentatives passées y renvoient toujours : rien n'est supprimé.
ALTER TABLE quiz_questions ADD COLUMN archived_at TIMESTAMPTZ;
ALTER TABLE exercises ADD COLUMN archived_at TIMESTAMPTZ;
