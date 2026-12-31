-- Keep elevated access bounded to game operations. Never return the guest or owner ID.
create function public.called_worker(gate text, op text, payload jsonb default '{}'::jsonb)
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
    coalesce((select jsonb_agg(jsonb_build_object('prediction',prediction,'period',period,'status',status) order by period) from public.reviews),'[]')) into result;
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
revoke all on function public.called_worker(text,text,jsonb) from public,authenticated;
grant execute on function public.called_worker(text,text,jsonb) to anon;

-- Only the scheduler can call this function. Keep both credentials out of URLs.
create or replace function called.dispatch() returns void language plpgsql set search_path='' as $$
declare endpoint text; token text; preview_token text;
begin
 if not exists(select 1 from pgmq.q_called_reviews where vt<=now()) and not exists(select 1 from public.completed_rounds()) then return; end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='called_worker_url';
 select decrypted_secret into token from vault.decrypted_secrets where name='called_worker_secret';
 select decrypted_secret into preview_token from vault.decrypted_secrets where name='called_preview_access';
 if endpoint like 'https://%' and length(token)>=32 then
 perform net.http_post(url:=endpoint,headers:=jsonb_strip_nulls(jsonb_build_object('Authorization','Bearer '||token,'Content-Type','application/json','x-vercel-protection-bypass',preview_token)),body:='{}'::jsonb,timeout_milliseconds:=60000);
 end if;
end $$;
revoke all on function called.dispatch() from public,anon,authenticated;
