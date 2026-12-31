create function public.read_season() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'cards',coalesce((select jsonb_agg(jsonb_build_object('name',name,'id',id,'model',model,'items',items,'locked',true,'mine',coalesce(owner_id=auth.uid(),false)) order by created_at) from public.cards),'[]'::jsonb),
 'results',coalesce((select jsonb_object_agg(prediction,to_jsonb(t)) from
 (select distinct on(prediction) * from public.reviews order by prediction,period desc) t),'{}'::jsonb),
 'ended',now()>=timestamptz '2028-01-01 00:00:00Z');
$$;
create function public.submit_card(player text,picks jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or now()>=timestamptz '2027-01-08 00:00:00Z' then raise exception 'Submission unavailable';end if;
 if length(trim(player)) not between 1 and 24 or jsonb_array_length(picks)<>24 or
 (select count(distinct lower(regexp_replace(trim(x->>'text'),'[[:space:]]+',' ','g'))) from jsonb_array_elements(picks) x
 where jsonb_typeof(x->'text')='string' and jsonb_typeof(x->'icon')='string' and length(trim(x->>'text')) between 4 and 120 and length(x->>'icon') between 1 and 8)<>24 then raise exception 'Invalid picks';end if;
 insert into public.cards(owner_id,name,items) values(auth.uid(),trim(player),(select jsonb_agg(jsonb_build_object('text',trim(x->>'text'),'icon',x->>'icon') order by i) from jsonb_array_elements(picks) with ordinality t(x,i))) on conflict(owner_id) do nothing;
end $$;
revoke all on function public.submit_card(text,jsonb),public.read_season() from public,anon,authenticated;
grant execute on function public.submit_card(text,jsonb) to authenticated;
grant execute on function public.read_season() to anon,authenticated;
