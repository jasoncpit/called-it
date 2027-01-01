-- Run on a seeded development database before the season. No changes persist.
do $test$
declare n int; unique_events int; w text; jobs jsonb; job jsonb; linked int; t date:='2027-02-01';
begin
 select decrypted_secret into w from vault.decrypted_secrets where name='called_worker_secret';
 if exists(select from public.reviews) or exists(select from pgmq.q_called_reviews) or w is null then raise exception 'Use a clean development season';end if;
 begin
 select count(*),count(distinct representative) into n,unique_events from called.event_members;
 if n<=unique_events then raise exception 'Missing equivalent test predictions';end if;
 if called.enqueue(t)<>unique_events then raise exception 'Wrong job count';end if;
 if called.enqueue(t)<>0 then raise exception 'Duplicate enqueue';end if;
 loop
  jobs:=public.called_worker(w,'claim');
  exit when jsonb_array_length(jobs)=0;
  for job in select * from jsonb_array_elements(jobs) loop
   perform public.called_worker(w,'finish',jsonb_build_object('id',job->>'msg_id','model','QA','status','confirmed','reason','Test result','sources','["https://example.org/test"]'::jsonb));
  end loop;
 end loop;
 select count(*) into linked from jsonb_object_keys(public.read_season()->'results');
 if linked<>n or jsonb_array_length(public.called_worker(w,'standings')->'reviews')<>n then raise exception 'Incomplete verdict propagation';end if;
 if public.called_worker(w,'rounds')->>0 is distinct from '2027-02-01' then raise exception 'Missing completed round';end if;
 if called.enqueue('2027-03-01')<>0 then raise exception 'Resolved event requeued';end if;
 update public.reviews set status='pending' where prediction=(select min(prediction) from public.reviews);
 if called.enqueue('2027-03-01')<>1 then raise exception 'Unresolved retry incorrect';end if;
 raise exception sqlstate 'Z9999';
 exception when sqlstate 'Z9999' then null;
 end;
end $test$;
select count(*) as wordings,count(distinct representative) as jobs,(select count(*) from public.reviews) as persisted from called.event_members;
