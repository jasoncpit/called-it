-- Expose one month of public decisions without guest or invite metadata.
create function public.monthly_evidence(gate text,cutoff date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select from vault.decrypted_secrets where name='called_guest_gate' and length(gate)>=32 and decrypted_secret=gate) then raise exception 'Unavailable';end if;
 if cutoff not between date '2027-02-01' and date '2028-01-01' or extract(day from cutoff)<>1 then raise exception 'Invalid period';end if;
 return jsonb_build_object('complete',exists(select from public.snapshots where period=cutoff),
 'scheduled',(select count(*) from called.enqueued where period=cutoff),
 'reviews',coalesce((select jsonb_agg(jsonb_build_object('prediction',prediction,'status',status,'model',model,'reason',reason,'sources',sources,'checked',created_at) order by prediction) from public.reviews where period=cutoff),'[]'::jsonb));
end $$;
revoke all on function public.monthly_evidence(text,date) from public,authenticated;
grant execute on function public.monthly_evidence(text,date) to anon;
