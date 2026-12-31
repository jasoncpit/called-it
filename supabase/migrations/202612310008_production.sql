create or replace function called.dispatch() returns void language plpgsql set search_path='' as $$
declare endpoint text; token text;
begin
 if not exists(select 1 from pgmq.q_called_reviews where vt<=now()) and not exists(select 1 from public.completed_rounds()) then return; end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='called_worker_url';
 select decrypted_secret into token from vault.decrypted_secrets where name='called_worker_secret';
 if endpoint = 'https://called-it-2027.vercel.app/api/review' and length(token)>=32 then
 perform net.http_post(url:=endpoint,headers:=jsonb_strip_nulls(jsonb_build_object('Authorization','Bearer '||token,'Content-Type','application/json')),body:='{}'::jsonb,timeout_milliseconds:=60000);
 end if;
end $$;
revoke all on function called.dispatch() from public,anon,authenticated;
