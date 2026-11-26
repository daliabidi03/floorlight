-- Retire ce que les parcours automatiques laissent dans la base locale (EXT-18).
--
-- Quatre règles, dans cet ordre :
-- 1. un compte de parcours s'appelle « Parcours … » : ses analyses partent avec lui ;
-- 2. s'il a une ligne en ajout seul (exécution, mouvement de liquidités, mesure de risque), il est
--    anonymisé comme une suppression (SEC-05, ADR-044 D1) et cette ligne reste : aucune exception
--    aux déclencheurs (ADR-017 D6, décision du 31/10/2026). Sinon il est supprimé ;
-- 3. un compte de `task seed` s'appelle « … (démo) » : il ne garde que ce que `seed_story.py` crée,
--    et ses notifications de calcul terminé partent avec les analyses des parcours ;
-- 4. un nom horodaté (« Tarif 1794… », « essai-1794… ») vient d'un parcours, quel que soit son auteur ;
-- 5. sur un compte de `task seed`, seul ce qui est né depuis `since` part (le début de la série, passé
--    par `task test:e2e:stack`) : les données de démonstration créées avant, par l'interface, restent
--    (EXT-240, ADR-107 D15, AUD-10). Sans `since` (`task db:clean-test` à la main), tout part.
--
-- Les clients de démonstration (ADR-017) ne sont pas touchés, ni le journal d'audit (SEC-07). Lancé
-- par `task db:clean-test`, en développement seulement, et rejouable sans erreur.

\set ON_ERROR_STOP on
\if :{?since}
\else
\set since '-infinity'
\endif

BEGIN;

CREATE TEMP TABLE test_accounts ON COMMIT DROP AS
    SELECT id FROM core.users WHERE NOT is_demo AND display_name LIKE 'Parcours %';

CREATE TEMP TABLE seed_accounts ON COMMIT DROP AS
    SELECT id FROM core.users WHERE NOT is_demo AND display_name LIKE '% (démo)';

CREATE TEMP TABLE test_competitions ON COMMIT DROP AS
    SELECT id FROM core.competitions WHERE title ~ '^Concours [0-9]{13}$';

-- Un portefeuille naît avec son capital : tout compte qui en a un possède une ligne en ajout seul
CREATE TEMP TABLE retired_accounts ON COMMIT DROP AS
    SELECT DISTINCT owner_id AS id FROM core.portfolios
    WHERE owner_id IN (SELECT id FROM test_accounts);

CREATE TEMP TABLE removed_accounts ON COMMIT DROP AS
    SELECT id FROM test_accounts EXCEPT SELECT id FROM retired_accounts;

-- Le cœur : les comptes retirés arrêtent tout, puis se désactivent
UPDATE core.orders
SET status = 'CANCELLED', status_detail = 'Compte de parcours retiré', updated_at = now(),
    version = version + 1
WHERE status IN ('PENDING', 'PARTIALLY_FILLED')
  AND owner_id IN (SELECT id FROM retired_accounts);
UPDATE core.protections
SET status = 'CANCELLED', status_detail = 'Compte de parcours retiré', updated_at = now(),
    version = version + 1
WHERE status IN ('WAITING_FOR_POSITION', 'ACTIVE')
  AND owner_id IN (SELECT id FROM retired_accounts);
UPDATE core.live_strategies
SET status = 'STOPPED', stopped_at = now()
WHERE status <> 'STOPPED' AND owner_id IN (SELECT id FROM retired_accounts);
-- Anonymisé comme par l'écran des comptes (ADR-044 D1) : rien ne permet plus de retrouver le compte,
-- qui sort des listes ; son historique en ajout seul garde son sens
DELETE FROM core.saved_views WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.watchlist_items WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.user_preferences WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.user_roles WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.verification_tokens WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.external_identities WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.known_devices WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.oidc_requests WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.notifications WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.notification_preferences WHERE user_id IN (SELECT id FROM retired_accounts);
DELETE FROM core.price_alerts WHERE user_id IN (SELECT id FROM retired_accounts);
UPDATE core.users
SET status = 'DELETED', email_lookup = NULL, email_encrypted = NULL,
    pending_email_encrypted = NULL, pending_email_lookup = NULL,
    display_name = 'Compte supprimé', password_hash = NULL, is_totp_enabled = false,
    totp_secret_encrypted = NULL, pending_totp_secret_encrypted = NULL, last_totp_time_step = NULL,
    updated_at = now(), version = version + 1
WHERE status <> 'DELETED' AND id IN (SELECT id FROM retired_accounts);

DELETE FROM core.competition_snapshots WHERE portfolio_id IN (
    SELECT portfolio_id FROM core.competition_entries
    WHERE competition_id IN (SELECT id FROM test_competitions));
DELETE FROM core.competition_entries WHERE competition_id IN (SELECT id FROM test_competitions);
DELETE FROM core.competitions WHERE id IN (SELECT id FROM test_competitions);
DELETE FROM core.lessons WHERE slug ~ '^la-fourchette-en-seance-[0-9]{6}$';
DELETE FROM core.saved_views WHERE name ~ '^Parcours [0-9]{13}$';
DELETE FROM core.weekly_reports WHERE owner_id IN (SELECT id FROM test_accounts);
DELETE FROM core.refresh_tokens WHERE user_id IN (SELECT id FROM test_accounts);
-- Les sessions qu'une série ouvre sur un compte de `task seed` (EXT-242, V-30 : 978 sessions ouvertes
-- sur l'administrateur de démonstration) : fermées comme une déconnexion, jamais supprimées. Seules
-- les familles nées pendant la série : une session ouverte avant par une personne a aussi des jetons
-- récents (rotation), et la fermer ferait écrire une fausse réutilisation au journal d'audit
UPDATE core.refresh_tokens SET revoked_at = now()
WHERE revoked_at IS NULL
  AND user_id IN (SELECT id FROM seed_accounts)
  AND family_id IN (SELECT family_id FROM core.refresh_tokens
                    GROUP BY family_id HAVING min(created_at) >= :'since');
-- Une demande de connexion chez un fournisseur vit 10 minutes : expirée, elle ne sert plus à rien
DELETE FROM core.oidc_requests WHERE expires_at < now();
-- Les annonces des parcours (« Parcours … », EXT-55) et leurs copies dans les cloches
DELETE FROM core.notifications WHERE type = 'ANNOUNCEMENT' AND title LIKE 'Parcours %';
-- « Calcul terminé » sur un compte de `task seed` (EXT-132) : la règle 3 retire plus bas les
-- analyses que les parcours y lancent, leur notification ne mène plus à rien. Le 17/11/2026,
-- l'administrateur de démonstration en avait 84 non lues sur 87, arrivées par paquets pendant les
-- séries de nuit. Les notifications de sécurité (connexions) restent : elles sont vraies
DELETE FROM core.notifications
WHERE type = 'JOB_FINISHED' AND user_id IN (SELECT id FROM seed_accounts);
-- « Ordre suspendu » sur un compte de `task seed` (ADR-107 D2) : les parcours changent le mode du
-- moteur, les ordres en attente des portefeuilles d'exemple sont suspendus puis reprennent ; l'avis
-- ne dit rien de vrai sur ce compte une fois la série finie
DELETE FROM core.notifications
WHERE type = 'ORDER_SUSPENDED' AND user_id IN (SELECT id FROM seed_accounts);
DELETE FROM core.announcements WHERE title LIKE 'Parcours %';
-- La structuration (EXT-145) : `seed_story.py` n'y crée rien. Ce qu'un parcours construit avec un
-- compte de démonstration part ; lignes et règles partent avec leur modèle ou leur politique
DELETE FROM core.model_portfolios
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');
DELETE FROM core.diversification_policies
WHERE author_id IN (SELECT id FROM test_accounts)
   OR (author_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');

DELETE FROM core.challenge_completions WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.dashboard_layouts WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.exercise_attempts WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.lesson_reads WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.quiz_attempts WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.saved_views WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.watchlist_items WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.user_preferences WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.user_roles WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.verification_tokens WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.external_identities WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.known_devices WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.oidc_requests WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.notifications WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.notification_preferences WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.price_alerts WHERE user_id IN (SELECT id FROM removed_accounts);
DELETE FROM core.users WHERE id IN (SELECT id FROM removed_accounts);

-- Le marché : `seed_story.py` y crée des pages d'exemple (EXT-28, ADR-045) qui restent : un
-- backtest « Exemple — … » et la première partie de scénario de chaque compte de `task seed` (il
-- n'en crée une que s'il n'y en a aucune). Une partie de la Salle des jeux pointe sa partie de
-- scénario : elle part avant elle (EXT-40)
CREATE TEMP TABLE seed_scenario_runs ON COMMIT DROP AS
    SELECT DISTINCT ON (owner_id) id FROM market.scenario_runs
    WHERE owner_id IN (SELECT id FROM seed_accounts)
    ORDER BY owner_id, started_at;
DELETE FROM market.game_runs
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND started_at >= :'since');
-- Les choix de l'administration pour ces joueurs (EXT-49) : niveaux ouverts ou fermés, remises à
-- zéro ; les réglages des niveaux eux-mêmes restent
DELETE FROM market.game_level_access
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND updated_at >= :'since');
DELETE FROM market.game_progress_resets
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND reset_at >= :'since');
DELETE FROM market.scenario_runs
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR scenario_code ~ '^essai-[0-9]{13}$'
   OR (owner_id IN (SELECT id FROM seed_accounts)
       AND id NOT IN (SELECT id FROM seed_scenario_runs)
       AND id NOT IN (SELECT scenario_run_id FROM market.game_runs WHERE scenario_run_id IS NOT NULL)
       AND started_at >= :'since');
DELETE FROM market.market_scenarios WHERE code ~ '^essai-[0-9]{13}$';
DELETE FROM market.backtests
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND name NOT LIKE 'Exemple — %'
       AND created_at >= :'since');
DELETE FROM market.pairs_backtests
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');
DELETE FROM market.strategy_studies
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');
DELETE FROM market.tuning_trials
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');
-- Un calcul dont le résultat reste (un backtest d'exemple) reste avec lui : sa clé étrangère le tient
DELETE FROM market.jobs
WHERE status IN ('SUCCEEDED', 'FAILED', 'CANCELLED')
  AND (owner_id IN (SELECT id FROM test_accounts)
       OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since'))
  AND id NOT IN (SELECT job_id FROM market.backtests WHERE job_id IS NOT NULL);

-- L'IA : les modèles de la plateforme restent, seules les analyses par personne partent ; le premier
-- entraînement de l'agent de chaque compte de `task seed` est son exemple (EXT-28)
CREATE TEMP TABLE seed_agent_runs ON COMMIT DROP AS
    SELECT DISTINCT ON (owner_id) id FROM ai.agent_runs
    WHERE owner_id IN (SELECT id FROM seed_accounts)
    ORDER BY owner_id, created_at;
DELETE FROM ai.agent_runs
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND id NOT IN (SELECT id FROM seed_agent_runs)
       AND created_at >= :'since');
DELETE FROM ai.asset_analyses
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');
DELETE FROM ai.prediction_analyses
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');
DELETE FROM ai.portfolio_recommendations
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');
DELETE FROM ai.jobs
WHERE status IN ('SUCCEEDED', 'FAILED', 'CANCELLED')
  AND (owner_id IN (SELECT id FROM test_accounts)
       OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since'));

-- Le Risk Lab : `seed_story.py` y crée un stress test, un tarif et un produit. Le stress test de
-- l'histoire est le premier « Hausse des taux » d'un compte de `task seed` ; les autres viennent de la
-- démo guidée que lancent les parcours (EXT-242 : 149 sur l'administrateur de démonstration). Un
-- stress test publié reste toujours (AUD-10 : ceux de l'analyste, publiés par l'interface)
CREATE TEMP TABLE seed_stress_runs ON COMMIT DROP AS
    SELECT DISTINCT ON (owner_id) id FROM risklab.stress_test_runs
    WHERE owner_id IN (SELECT id FROM seed_accounts) AND scenario = 'RATE_SHOCK'
    ORDER BY owner_id, created_at;
DELETE FROM risklab.stress_test_runs
WHERE id NOT IN (SELECT run_id FROM risklab.published_stress_tests)
  AND (owner_id IN (SELECT id FROM test_accounts)
       OR (owner_id IN (SELECT id FROM seed_accounts)
           AND id NOT IN (SELECT id FROM seed_stress_runs)
           AND created_at >= :'since'));
DELETE FROM risklab.stress_scenarios
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR name ~ '^(Partagé|Essai) [0-9]{13}$'
   OR name LIKE 'Inversé : %';
-- Un seuil réglé pendant une série (stress-admin.spec le règle puis le remet) : sans ligne, le seuil
-- est celui de la règle (BCT, rouge 10 %, orange 12 %) et l'écran ne montre plus « réglé par » un
-- parcours (EXT-242)
DELETE FROM risklab.stress_thresholds
WHERE updated_at >= :'since'
  AND (updated_by IN (SELECT id FROM seed_accounts)
       OR updated_by IN (SELECT id FROM test_accounts));
DELETE FROM risklab.pricing_models
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND name <> 'Tarif par arbres de décision'
       AND created_at >= :'since');
DELETE FROM risklab.insurance_products
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts)
       AND name <> 'Auto sans chargement' AND name NOT LIKE 'Exemple — %' AND created_at >= :'since');
DELETE FROM risklab.actuarial_studies
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');
DELETE FROM risklab.claim_models
WHERE owner_id IN (SELECT id FROM test_accounts)
   OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since');
DELETE FROM risklab.jobs
WHERE status IN ('SUCCEEDED', 'FAILED', 'CANCELLED')
  AND (owner_id IN (SELECT id FROM test_accounts)
       OR (owner_id IN (SELECT id FROM seed_accounts) AND created_at >= :'since'));

COMMIT;

ANALYZE core.users, core.competitions, core.lessons;
