create table called.passes(
 digest text primary key, label text unique not null, revoked boolean not null default false,
 guest uuid unique, used_at timestamptz, expires timestamptz not null default '2027-01-08 00:00:00+00'
);
create table called.quota(bucket text primary key, used int not null);
create table called.estimates(id text primary key, rating jsonb not null);
create unique index cards_name_unique on public.cards(lower(regexp_replace(trim(name),'[[:space:]]+',' ','g')));
revoke execute on function public.guest_card(text,uuid,text,jsonb) from anon;
revoke execute on function public.read_season() from anon,authenticated;
create function called.spend(b text,amount int,lim int) returns boolean language plpgsql set search_path='' as $$
begin
 insert into called.quota as q values(b,amount)
 on conflict(bucket) do update set used=q.used+amount where q.used+amount<=lim;
 return found;
end $$;

-- No raw invite codes or IP addresses are persisted. Only a locked card consumes an invitation.
create function public.play_bingo(gate text,op text,guest uuid,pass_hash text,args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 inv called.passes; who uuid; nick text; cached jsonb; stamp timestamptz:=now(); units int;
begin
 if not exists (select 1 from vault.decrypted_secrets where name='called_guest_gate' and decrypted_secret=gate and length(gate)>=32)
 then raise exception 'Unavailable';end if;
 if op='public' then return public.read_season();end if;
 if guest is null then return '{"error":"invite"}';end if;
 select * into inv from called.passes where digest=pass_hash and not revoked for update;
 if not found or (inv.guest is not null and inv.guest<>guest) or (inv.guest is null and stamp>=inv.expires) then return '{"error":"invite"}'; end if;
 if op='session' then
  select id into who from public.cards where guest_id=$3;
  return jsonb_build_object('id',who);
 end if;
 if inv.guest is not null then
  if op='submit' then return jsonb_build_object('id',(select id from public.cards where guest_id=$3));end if;
  return '{"error":"locked"}';
 end if;
 if stamp>=timestamptz '2027-01-08 00:00:00Z' then return '{"error":"closed"}';end if;
 if op='submit' then
  lock table public.cards in share row exclusive mode;
  if exists(select from public.cards where guest_id=$3) then return '{"error":"locked"}';end if;
  if (select count(*) from public.cards where model is null)>=50 then return '{"error":"full"}';end if;
  nick:=trim(regexp_replace(args->>'name','[[:space:]]+',' ','g'));
  if lower(nick) in ('gpt','claude','gemini','qwen') or exists(select from public.cards where lower(name)=lower(nick)) then return '{"error":"name"}';end if;
  who:=public.guest_card(gate,guest,nick,args->'items');
  if who is null then raise exception 'Invalid card';end if;
  update called.passes set guest=$3,used_at=stamp where digest=pass_hash;
  return jsonb_build_object('id',who);
 end if;
 if op='cache' then
  insert into called.estimates values(args->>'id',args->'rating') on conflict do nothing;
  return '{"ok":true}';
 end if;
 if op='tier' then
  select rating into cached from called.estimates where id=args->>'id';
  if found then return jsonb_build_object('cached',cached);end if;
  if not called.spend('minute:'||date_trunc('minute',stamp)::text||':'||(args->>'ip'),1,30) then return '{"error":"limit"}'; end if;
  if not called.spend('invite:'||inv.label||':'||stamp::date,1,100) then return '{"error":"limit"}'; end if;
 elsif op<>'retry' then raise exception 'Invalid operation';end if;
 if not called.spend('day:'||stamp::date,1,1000) or not called.spend('month:'||to_char(stamp,'YYYY-MM'),500,10000000) then return '{"error":"limit"}';end if;
 return '{"ok":true}';
end $$;
revoke all on function public.play_bingo(text,text,uuid,text,jsonb) from public,authenticated;
grant execute on function public.play_bingo(text,text,uuid,text,jsonb) to anon;

create function public.worker_allowance(gate text,kind text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from vault.decrypted_secrets where name='called_worker_secret' and length(gate)>=32 and decrypted_secret=gate) then raise exception 'Unavailable';end if;
 return called.spend('month:'||to_char(now(),'YYYY-MM'),case when kind='review' then 15000 else 150000 end,10000000);
end $$;
revoke all on function public.worker_allowance(text,text) from public,authenticated;
grant execute on function public.worker_allowance(text,text) to anon;
create or replace function called.dispatch() returns void language plpgsql set search_path='' as $$
declare endpoint text; token text;
begin
 if not exists(select 1 from pgmq.q_called_reviews where vt<=now()) and not exists(select 1 from public.completed_rounds()) then return; end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='called_worker_url';
 select decrypted_secret into token from vault.decrypted_secrets where name='called_worker_secret';
 if endpoint = 'https://called-it-dev.vercel.app/api/review' and length(token)>=32 then
 perform net.http_post(url:=endpoint,headers:=jsonb_strip_nulls(jsonb_build_object('Authorization','Bearer '||token,'Content-Type','application/json')),body:='{}'::jsonb,timeout_milliseconds:=60000);
 end if;
end $$;
revoke all on function called.dispatch() from public,anon,authenticated;
