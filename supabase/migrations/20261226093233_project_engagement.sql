-- Only fixed project IDs and hourly totals. No visitor or session identifier.
create table public.project_activity (
  hour_at timestamptz not null,
  project text not null check (project in ('instagram','calculator','matte')),
  action text not null check (action in ('view','demo','open','github','time')),
  hits bigint not null default 1 check (hits>0),
  seconds bigint not null default 0 check (seconds>=0),
  primary key(hour_at,project,action)
);
alter table public.project_activity enable row level security;
revoke all on public.project_activity from public,anon,authenticated;
grant select,insert,update on public.project_activity to service_role;
create policy project_service on public.project_activity for all to service_role using (true) with check (true);

create function public.record_project_action(p_project text,p_action text,p_seconds integer)
returns void language sql security invoker set search_path='' as $$
  insert into public.project_activity(hour_at,project,action,seconds)
  values(date_trunc('hour',now()),p_project,p_action,
    case when p_action='time' then least(3600,greatest(0,p_seconds)) else 0 end)
  on conflict(hour_at,project,action) do update
    set hits=public.project_activity.hits+1, seconds=public.project_activity.seconds+excluded.seconds;
$$;
revoke all on function public.record_project_action(text,text,integer) from public,anon,authenticated;
grant execute on function public.record_project_action(text,text,integer) to service_role;

create or replace function public.site_traffic(p_range text)
returns jsonb language sql stable security invoker set search_path='' as $$
  with chart as (select public.home_traffic(p_range) as value),
  stats as (
    select platform,action,sum(hits) as total,
      coalesce(sum(hits) filter(where hour_at >= (chart.value #>> '{points,0,time}')::timestamptz),0) as period
    from public.social_activity cross join chart group by platform,action
  ), projects as (
    select project,action,sum(hits) as count,sum(seconds) as seconds
    from public.project_activity cross join chart
    where hour_at >= (chart.value #>> '{points,0,time}')::timestamptz
    group by project,action
  )
  select value || jsonb_build_object('social',coalesce((select jsonb_agg(stats) from stats),'[]'::jsonb),
    'projects',coalesce((select jsonb_agg(projects) from projects),'[]'::jsonb))
  from chart
$$;
revoke all on function public.site_traffic(text) from public,anon,authenticated;
grant execute on function public.site_traffic(text) to service_role;
