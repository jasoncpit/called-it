create or replace function called.enqueue(p date) returns int language plpgsql set search_path='' as $$
declare n int;
begin
 if p < date '2027-02-01' or p > date '2028-01-01' then return 0; end if;
 with picks as (
 select distinct lower(regexp_replace(trim(x->>'text'),'[[:space:]]+',' ','g')) prediction
 from public.cards cross join lateral jsonb_array_elements(items) x
 ), added as (
 insert into called.enqueued select prediction,p from picks a where not exists (
 select 1 from public.reviews b where b.prediction=a.prediction and b.status in ('confirmed','busted'))
 on conflict do nothing returning *
 )
 select count(*) into n from added cross join lateral pgmq.send('called_reviews',to_jsonb(added));
 return n;
end $$;
create table public.snapshots(period date primary key, standings jsonb not null, sent_at timestamptz,created_at timestamptz not null default now());
alter table public.snapshots enable row level security;
revoke all on public.snapshots from anon,authenticated;
grant select,insert,update on public.snapshots to service_role;
create function public.completed_rounds() returns table(period date)
language sql security definer set search_path='' as $$
 select a.period from called.enqueued a
 left join public.reviews r using(prediction,period)
 left join public.snapshots s using(period)
 where s.sent_at is null group by a.period having count(*)=count(r.status);
$$;
revoke all on function public.completed_rounds() from public,anon,authenticated;
grant execute on function public.completed_rounds() to service_role;
create or replace function called.dispatch() returns void language plpgsql set search_path='' as $$
declare endpoint text; token text;
begin
 if not exists(select 1 from pgmq.q_called_reviews where vt<=now()) and not exists(select 1 from public.completed_rounds()) then return; end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='called_worker_url';
 select decrypted_secret into token from vault.decrypted_secrets where name='called_worker_secret';
 if endpoint like 'https://%' and length(token)>=32 then
 perform net.http_post(url:=endpoint,headers:=jsonb_build_object('Authorization','Bearer '||token,'Content-Type','application/json'),body:='{}'::jsonb,timeout_milliseconds:=60000);
 end if;
end $$;
