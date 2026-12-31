-- Separate outcomes from immutable pre-season estimates. One decision per distinct call.
create function called.normalise(t text) returns text language sql immutable set search_path='' as $$
 select lower(regexp_replace(trim(t),'[[:space:]]+',' ','g'))
$$;
create table called.ratings(
 prediction text primary key, original text not null,
 rating jsonb, decided_at timestamptz, attempts integer not null default 0,
 available timestamptz not null default now()
);
create function called.queue_ratings() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into called.ratings(prediction,original)
 select called.normalise(x->>'text'),x->>'text' from jsonb_array_elements(new.items) x on conflict do nothing;
 return new;
end $$;
create trigger rate_card after insert on public.cards for each row execute function called.queue_ratings();
insert into called.ratings(prediction,original)
 select called.normalise(x->>'text'),x->>'text' from public.cards, lateral jsonb_array_elements(items) x on conflict do nothing;

create function public.rate_card_batch(gate text,op text,payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare outbox jsonb; k text; r jsonb;
begin
 if not exists(select from vault.decrypted_secrets where name='called_worker_secret' and length(gate)>=32 and decrypted_secret=gate) then raise exception 'Unavailable';end if;
 if now()>=timestamptz '2027-01-08 00:00Z' then return '[]'; end if;
 if op='claim' then
  with batch as (select prediction from called.ratings where rating is null and attempts<5 and available<=now()
    order by attempts,prediction limit 32 for update skip locked),
  tasks as (update called.ratings t set attempts=t.attempts+1,available=now()+interval '3 minutes'
    from batch b where t.prediction=b.prediction returning t.original)
  select coalesce(jsonb_agg(original),'[]') into outbox from tasks;
  return outbox;
 elsif op='tier' then
   select rating into r from called.estimates where id=payload->>'id';
   if r->>'model' is not null then return jsonb_build_object('cached',r);end if;
 elsif op='save' then
   k:=called.normalise(payload->>'text');r:=payload->'rating';
   if r->>'tier' in ('Safe','Bold','Wild') and length(r->>'reason') between 4 and 200 and length(r->>'model')>0 then
     update called.ratings set rating=r,decided_at=now() where prediction=k and rating is null;
     if found then
       insert into called.estimates as e values(payload->>'id',r) on conflict(id) do update set rating=excluded.rating where e.rating->>'model' is null;
     end if;
     return '{"ok":true}';
   end if;
   raise exception 'Invalid rating';
 elsif op<>'retry' then raise exception 'Unknown operation';end if;
 if not called.spend('day:'||now()::date,1,1000) or not called.spend('month:'||to_char(now(),'YYYY-MM'),500,10000000) then return '{"error":"limit"}';end if;
 return '{"ok":true}';
end $$;
revoke all on function public.rate_card_batch(text,text,jsonb) from public,authenticated;
grant execute on function public.rate_card_batch(text,text,jsonb) to anon;

create function called.dispatch_ratings() returns void language plpgsql set search_path='' as $$
begin
 if now()>=timestamptz '2027-01-08 00:00Z' or not exists(select from called.ratings where rating is null and attempts<5 and available<=now()) then return; end if;
 if not exists(select from vault.decrypted_secrets where name='called_worker_url' and decrypted_secret='https://called-it-2027.vercel.app/api/review') then return;end if;
 perform net.http_post(url:='https://called-it-2027.vercel.app/api/ratings',
 headers:=jsonb_build_object('Authorization','Bearer '||decrypted_secret,'Content-Type','application/json'),
 body:='{}',timeout_milliseconds:=90000) from vault.decrypted_secrets where name='called_worker_secret';
end $$;
revoke all on function called.dispatch_ratings() from public,anon,authenticated;
select cron.schedule('called-rate','* * * * *', $$select called.dispatch_ratings()$$);
create or replace function public.read_season() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'cards',coalesce((select jsonb_agg(jsonb_build_object('name',name,'id',id,'model',model,'items',(select jsonb_agg(x||jsonb_build_object('rating',r.rating) order by i) from jsonb_array_elements(items) with ordinality p(x,i) left join called.ratings r on r.prediction=called.normalise(x->>'text')),'locked',true,'mine',coalesce(owner_id=auth.uid(),false)) order by created_at) from public.cards),'[]'::jsonb),
 'results',coalesce((select jsonb_object_agg(prediction,to_jsonb(t)) from
 (select distinct on(prediction) * from public.reviews order by prediction,period desc) t),'{}'::jsonb),
 'ended',now()>=timestamptz '2028-01-01 00:00:00Z');
$$;
