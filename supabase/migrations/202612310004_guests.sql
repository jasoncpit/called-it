alter table public.cards add column guest_id uuid unique;
alter table public.cards drop constraint cards_check,
 add constraint cards_check check (num_nonnulls(owner_id,model,guest_id)=1);
revoke execute on function public.submit_card(text,jsonb) from authenticated;

-- A scoped server credential permits immutable, validated guest submissions.
-- The guest identifier never appears in public.read_season().
create function public.guest_card(gate text, guest uuid, player text default null, picks jsonb default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare card_id uuid;
begin
 if guest is null or not exists (select 1 from vault.decrypted_secrets
   where name='called_guest_gate' and decrypted_secret=gate and length(gate)>=32)
 then raise exception 'Invalid guest configuration'; end if;
 select id into card_id from public.cards where guest_id=guest;
 if card_id is not null or picks is null then return card_id; end if;
 if now()>=timestamptz '2027-01-08 00:00:00Z' then raise exception 'Submissions closed';end if;
 if player is null or length(trim(player)) not between 1 and 24 or jsonb_array_length(picks)<>24 or
 (select count(distinct lower(regexp_replace(trim(x->>'text'),'[[:space:]]+',' ','g'))) from jsonb_array_elements(picks) x
 where jsonb_typeof(x->'text')='string' and jsonb_typeof(x->'icon')='string' and length(trim(x->>'text')) between 4 and 120 and length(x->>'icon') between 1 and 8)<>24 then raise exception 'Invalid picks';end if;
 insert into public.cards(guest_id,name,items) values(guest,trim(player),(select jsonb_agg(jsonb_build_object('text',trim(x->>'text'),'icon',x->>'icon') order by i) from jsonb_array_elements(picks) with ordinality t(x,i))) on conflict(guest_id) do nothing;
 select id into card_id from public.cards where guest_id=guest;
 return card_id;
end $$;
revoke all on function public.guest_card(text,uuid,text,jsonb) from public,authenticated;
grant execute on function public.guest_card(text,uuid,text,jsonb) to anon;
