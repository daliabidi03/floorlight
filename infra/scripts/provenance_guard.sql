-- Garde de provenance d'une série de parcours (EXT-240, ADR-107 D5, AUD-01) : compte les exécutions
-- faites hors du mode réel pour un compte qui n'est pas un compte de parcours (« Parcours … »), depuis
-- le début de la série. Les parcours changent le mode du moteur : un ordre en attente d'un compte de
-- démonstration ne doit jamais s'exécuter au prix d'un rejeu ou d'une simulation.
--
-- Lancé par `task test:e2e:stack` avant le nettoyage des comptes de parcours, avec -v since=<instant
-- UTC> ; la tâche échoue si le nombre n'est pas 0. Lecture seule. Relancée après le nettoyage, elle
-- ignore aussi les comptes que le nettoyage a anonymisés (statut DELETED) : ce sont ceux des parcours.

SELECT count(*)
FROM core.executions e
JOIN core.orders o ON o.id = e.order_id
JOIN core.users u ON u.id = o.owner_id
WHERE e.executed_at >= :'since'::timestamptz
  AND e.price_source IN ('SIMULATED', 'HISTORICAL_REPLAY')
  AND u.display_name NOT LIKE 'Parcours %'
  AND u.status <> 'DELETED';
