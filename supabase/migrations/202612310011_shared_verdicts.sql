-- Merge only reviewed equivalents. Distinct terms and thresholds remain separate.
create function called.event_text(t text) returns text language sql immutable set search_path='' as $$
 select coalesce(nullif(trim(regexp_replace(replace(called.normalise(t),'’',''''),'[.?!]+$','')),''),called.normalise(t))
$$;
create table called.event_aliases(variant text primary key,event text not null);
insert into called.event_aliases(variant,event)
select distinct called.event_text(v),called.event_text(g->>0)
from jsonb_array_elements($groups$
[
  [
    "a debut novel wins the 2027 booker prize",
    "a debut novel wins the booker"
  ],
  [
    "arctic sea ice minimum in 2027 falls below 4.5 million sq km",
    "arctic sea ice minimum stays below 4.5 million km2"
  ],
  [
    "avengers: secret wars grosses $1 billion worldwide",
    "avengers: secret wars grosses $1bn worldwide by 31 dec 2027",
    "avengers: secret wars grosses $1bn worldwide by 31 december"
  ],
  [
    "bitcoin price exceeds $150,000",
    "bitcoin price exceeds $150,000 by december 31, 2027",
    "bitcoin trades above $150,000 at some point in 2027"
  ],
  [
    "bitcoin trades above $150,000 on coinbase during 2027",
    "bitcoin trades above $150,000 on coinbase in 2027"
  ],
  [
    "brazil wins 2027 fifa women's world cup",
    "brazil wins the 2027 fifa women's world cup.",
    "brazil win the 2027 women’s world cup"
  ],
  [
    "carlos alcaraz wins at least two grand slam singles titles",
    "carlos alcaraz wins at least two men’s majors in 2027"
  ],
  [
    "carlos alcaraz wins the 2027 wimbledon men's singles title",
    "carlos alcaraz wins the 2027 wimbledon men's title."
  ],
  [
    "max verstappen wins the 2027 f1 drivers' title.",
    "max verstappen wins the 2027 formula 1 drivers' championship",
    "max verstappen wins the 2027 formula 1 drivers’ title"
  ],
  [
    "nasa artemis iii lands astronauts on moon in 2027",
    "nasa's artemis iii lands astronauts on the moon."
  ],
  [
    "neuralink implants chips in over 100 human patients.",
    "neuralink implants its brain chip in over 100 patients"
  ],
  [
    "openai publicly releases a model branded gpt-6",
    "openai publicly releases a model named gpt-6",
    "openai releases gpt-6 to the public."
  ],
  [
    "south africa win the 2027 rugby world cup final in australia",
    "south africa wins the 2027 rugby world cup."
  ],
  [
    "spain win the 2027 fifa women's world cup in brazil",
    "spain wins the 2027 fifa women’s world cup in brazil",
    "spain win the 2027 women’s world cup"
  ],
  [
    "taylor swift releases a new studio album",
    "taylor swift releases a new studio album during 2027"
  ],
  [
    "taylor swift wins album of the year at the 2027 grammys",
    "taylor swift wins album of the year grammy"
  ],
  [
    "victor wembanyama is named 2026-27 nba mvp",
    "victor wembanyama wins 2027 nba mvp award",
    "victor wembanyama wins the 2027 nba mvp award",
    "victor wembanyama wins the 2027 nba mvp award."
  ]
]
$groups$::jsonb) g cross join lateral jsonb_array_elements_text(g) v;

-- Cards are locked before the first round. Choose a submitted claim for each group.
create view called.event_members as
with picks as (
 select distinct called.normalise(x->>'text') prediction from public.cards cross join lateral jsonb_array_elements(items) x
)
select prediction,min(prediction) over(partition by coalesce(a.event,called.event_text(prediction))) representative
from picks left join called.event_aliases a on a.variant=called.event_text(prediction);

create or replace function called.enqueue(p date) returns int language plpgsql set search_path='' as $$
declare n int;
begin
 if p<date '2027-02-01' or p>date '2028-01-01' or extract(day from p)<>1 then return 0;end if;
 with added as (
 insert into called.enqueued(prediction,period)
 select distinct representative,p from called.event_members m
 where not exists(select from public.reviews r where r.prediction=m.representative and r.status in ('confirmed','busted'))
 on conflict do nothing returning *
 )
 select count(*) into n from added cross join lateral pgmq.send('called_reviews',to_jsonb(added));
 return n;
end $$;
-- Keep one evidence record. Expand back to each original wording for both scoring paths.
create view called.card_reviews as
select m.prediction,r.period,r.status,r.reason,r.sources,r.model,r.created_at
from public.reviews r join called.event_members m on m.representative=r.prediction;
revoke all on called.card_reviews,called.event_members,called.event_aliases from public,anon,authenticated;

create or replace function public.read_season() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'cards',coalesce((select jsonb_agg(jsonb_build_object('name',name,'id',id,'model',model,'items',(select jsonb_agg(x||jsonb_build_object('rating',r.rating) order by i) from jsonb_array_elements(items) with ordinality p(x,i) left join called.ratings r on r.prediction=called.normalise(x->>'text')),'locked',true,'mine',coalesce(owner_id=auth.uid(),false)) order by created_at) from public.cards),'[]'::jsonb),
 'results',coalesce((select jsonb_object_agg(prediction,to_jsonb(t)) from
 (select distinct on(prediction) * from called.card_reviews order by prediction,period desc) t),'{}'::jsonb),
 'ended',now()>=timestamptz '2028-01-01 00:00:00Z');
$$;
create or replace function public.called_worker(gate text, op text, payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; job jsonb; mid bigint;
begin
 if not exists(select 1 from vault.decrypted_secrets where name='called_worker_secret' and length(gate)>=32 and decrypted_secret=gate)
 then raise exception 'Worker unavailable'; end if;
 case op
 when 'claim' then
   select coalesce(jsonb_agg(to_jsonb(q)),'[]') into result from public.claim_reviews() q;
 when 'finish' then
   mid:=(payload->>'id')::bigint;
   select message into job from pgmq.q_called_reviews where msg_id=mid for update;
   if job is null then return 'false'; end if;
   insert into public.reviews(prediction,period,model,status,reason,sources)
   values(job->>'prediction',(job->>'period')::date,payload->>'model',payload->>'status',payload->>'reason',payload->'sources')
   on conflict(prediction,period) do nothing;
   result:=to_jsonb(public.finish_review(mid));
 when 'rounds' then
   select coalesce(jsonb_agg(period),'[]') into result from public.completed_rounds();
 when 'standings' then
   select jsonb_build_object('cards',public.read_season()->'cards','reviews',
    coalesce((select jsonb_agg(jsonb_build_object('prediction',prediction,'period',period,'status',status) order by period) from called.card_reviews),'[]')) into result;
 when 'snapshot' then
   insert into public.snapshots(period,standings)
    select period,payload->'standings' from public.completed_rounds() where period=(payload->>'period')::date
    on conflict(period) do nothing;
   result:='true';
 when 'models' then
   select coalesce(jsonb_agg(model),'[]') into result from public.cards where model is not null;
 when 'rival' then
   if now()>=timestamptz '2027-01-08 00:00:00Z' then raise exception 'Submissions closed'; end if;
   insert into public.cards(name,model,prompt,items)
    values(payload->>'name',payload->>'model',payload->>'prompt',payload->'items')
    on conflict(model) do nothing;
   result:='true';
 else raise exception 'Unknown operation';
 end case;
 return result;
end $$;
