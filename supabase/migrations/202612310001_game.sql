create table public.cards (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid unique references auth.users(id),
 name text not null,
 items jsonb not null check(jsonb_array_length(items)=24),
 model text unique,
 prompt text,
 created_at timestamptz not null default now(),
 check ((owner_id is null) = (model is not null))
);
create table public.reviews (
 prediction text not null,
 period date not null,
 status text not null check(status in ('confirmed','pending','busted','review')),
 reason text not null,
 sources jsonb not null,
 model text not null,
 created_at timestamptz not null default now(),
 primary key(prediction,period)
);
alter table public.cards enable row level security;
alter table public.reviews enable row level security;
revoke all on public.cards,public.reviews from anon,authenticated;
grant select,insert on public.cards,public.reviews to service_role;
create extension if not exists pgmq;
create extension if not exists pg_cron;
create extension if not exists pg_net;
select pgmq.create('called_reviews');
create schema if not exists called;
create table called.enqueued(prediction text,period date,primary key(prediction,period));
create function called.enqueue(p date) returns int language plpgsql set search_path='' as $$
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
 select count(pgmq.send('called_reviews',to_jsonb(added))) into n from added;
 return n;
end $$;
create function public.claim_reviews() returns table(msg_id bigint, read_ct int, message jsonb)
language sql security definer set search_path='' as $$
 select q.msg_id,q.read_ct,q.message from pgmq.read('called_reviews',180,4) q;
$$;
create function public.finish_review(message_id bigint) returns boolean
language sql security definer set search_path='' as $$
 select pgmq.archive('called_reviews',message_id);
$$;
revoke all on function public.claim_reviews(),public.finish_review(bigint) from public,anon,authenticated;
grant execute on function public.claim_reviews(),public.finish_review(bigint) to service_role;
select cron.schedule('called-monthly','5 0 1 * *', $$select called.enqueue((now() at time zone 'UTC')::date)$$);
create function called.dispatch() returns void language plpgsql set search_path='' as $$
declare endpoint text; token text;
begin
 if not exists(select 1 from pgmq.q_called_reviews where vt<=now()) then return; end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='called_worker_url';
 select decrypted_secret into token from vault.decrypted_secrets where name='called_worker_secret';
 if endpoint like 'https://%' and length(token)>=32 then
 perform net.http_post(url:=endpoint,headers:=jsonb_build_object('Authorization','Bearer '||token,'Content-Type','application/json'),body:='{}'::jsonb,timeout_milliseconds:=60000);
 end if;
end $$;
select cron.schedule('called-drain','* * * * *', $$select called.dispatch()$$);
