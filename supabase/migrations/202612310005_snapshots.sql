-- A saved snapshot completes a round independently of message delivery.
create or replace function public.completed_rounds() returns table(period date)
language sql security definer set search_path='' as $$
 select a.period from called.enqueued a
 left join public.reviews r using(prediction,period)
 left join public.snapshots s using(period)
 where s.period is null group by a.period having count(*)=count(r.status);
$$;
