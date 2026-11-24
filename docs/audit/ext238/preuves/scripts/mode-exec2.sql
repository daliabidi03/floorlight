with changes as (
  select (details->>'occurredAt')::timestamptz as at, split_part(details->>'mode', ' → ', 2) as mode_after
  from core.audit_logs where action='SIMULATION_SETTINGS_CHANGED' and details ? 'mode'
), intervals as (
  select at as starts, lead(at) over (order by at) as ends, mode_after from changes
)
select r.mode_after as mode_moteur, coalesce(e.price_source,'(vide)') as price_source_enregistree,
       (u.is_demo or u.display_name like '%(démo)%') as compte_demo, count(*)
from core.executions e
join core.orders o on o.id = e.order_id
join core.users u on u.id = o.owner_id
join intervals r on e.executed_at >= r.starts and (r.ends is null or e.executed_at < r.ends)
group by 1,2,3 order by 1,2,3;
