-- Garde de provenance d'une série de parcours (EXT-240, ADR-107 D5, AUD-01) : compte les exécutions,
-- depuis le début de la série, dont le prix n'est pas du mode de leur ordre. C'est la règle de
-- l'ADR-107 D2 : un ordre ne s'exécute qu'avec un prix du mode de son passage (Réel différé pour un
-- ordre plus ancien, sans mode enregistré). Les parcours changent le mode du moteur : un ordre en
-- attente, de quelque compte que ce soit, ne doit jamais s'exécuter au prix d'un autre mode.
-- Un prix calculé sur la courbe officielle (obligation) est du Réel différé.
--
-- Lancé par `task test:e2e:stack` avec -v since=<instant UTC> ; la tâche échoue si le nombre n'est
-- pas 0. Lecture seule.

SELECT count(*)
FROM core.executions e
JOIN core.orders o ON o.id = e.order_id
WHERE e.executed_at >= :'since'::timestamptz
  AND e.price_source IS NOT NULL
  AND CASE e.price_source WHEN 'COMPUTED_FROM_CURVE' THEN 'REAL_DELAYED' ELSE e.price_source END
      <> coalesce(o.price_mode, 'REAL_DELAYED');
