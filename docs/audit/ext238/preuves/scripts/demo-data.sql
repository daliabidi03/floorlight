with demo as (
  select id, display_name from core.users where display_name in ('Trader (démo)','Analyse (démo)','Formation (démo)','Admin (démo)','Débutant (démo)')
)
select d.display_name,
 (select count(*) from core.portfolios p where p.owner_id=d.id) as portfolios,
 (select count(*) from core.orders o where o.owner_id=d.id) as orders,
 (select count(*) from market.pairs_backtests b where b.owner_id=d.id) as pairs_backtests,
 (select count(*) from market.scenario_runs s where s.owner_id=d.id) as scenario_runs,
 (select count(*) from market.backtests b where b.owner_id=d.id) as backtests,
 (select count(*) from ai.agent_runs a where a.owner_id=d.id) as agent_runs,
 (select count(*) from ai.prediction_analyses a where a.owner_id=d.id) as predictions,
 (select count(*) from ai.asset_analyses a where a.owner_id=d.id) as asset_analyses,
 (select count(*) from ai.sentiment_runs a where a.started_by=d.id) as sentiment,
 (select count(*) from risklab.stress_test_runs r where r.owner_id=d.id) as stress_runs,
 (select count(*) from core.model_portfolios m where m.owner_id=d.id) as model_portfolios,
 (select count(*) from market.game_runs g where g.owner_id=d.id) as game_runs,
 (select count(*) from core.competition_entries c where c.user_id=d.id) as competition_entries
from demo d order by 1;
