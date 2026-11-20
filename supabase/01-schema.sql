-- JDO Academy. Run once per project, then 02-seed.sql. Safe to re-run on this schema version.
begin;
create schema if not exists jdo;
revoke all on schema jdo from public, anon, authenticated;
create table if not exists jdo.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check(role in ('agent','beheerder')), display_name text not null check(length(trim(display_name)) between 1 and 80)
);
create table if not exists jdo.config (
  singleton boolean primary key default true check(singleton), version bigint not null default 1,
  settings jsonb not null check(jsonb_typeof(settings)='object')
);
create table if not exists jdo.categories (name text primary key check(length(trim(name)) between 1 and 70));
create table if not exists jdo.knowledge (
  id text primary key, category text not null references jdo.categories(name) deferrable initially deferred,
  status text not null check(status in ('Concept','Afgewezen','Verouderd','Goedgekeurd')),
  item jsonb not null, revision_of text references jdo.knowledge(id) deferrable initially deferred,
  updated_at timestamptz not null default now(),
  check(id=item->>'id' and status=item->>'status' and category=item->>'category')
);
create index if not exists kb_lookup on jdo.knowledge(status,category);
create table if not exists jdo.conversations (
  id uuid primary key, visitor_hash text, revision integer not null default 1,
  profile jsonb not null, channel text not null check(channel in ('website','whatsapp')),
  stage text not null check(stage in ('Nieuw','In gesprek','Opvolgen','Advies gepland')),
  handoff text not null check(handoff in ('none','waiting','human')),
  owner_name text not null, booking text not null, pending jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists chat_visitor on jdo.conversations(visitor_hash);
create index if not exists chat_queue on jdo.conversations(stage,updated_at desc);
create table if not exists jdo.messages (
  conversation_id uuid not null references jdo.conversations on delete cascade, id text not null,
  seq bigint generated always as identity, role text not null check(role in ('assistant','human','system','user')),
  item jsonb not null, created_at timestamptz not null default now(), primary key(conversation_id,id),
  check(id=item->>'id' and role=item->>'role')
);
create index if not exists message_transcript on jdo.messages(conversation_id,seq);
create index if not exists question_stats on jdo.messages(conversation_id) where role='user';
create table if not exists jdo.notes (conversation_id uuid primary key references jdo.conversations on delete cascade, body text not null);
create table if not exists jdo.tasks (conversation_id uuid primary key references jdo.conversations on delete cascade, done boolean not null, followed_up boolean not null);
create table if not exists jdo.operations (conversation_id uuid not null references jdo.conversations on delete cascade, request_id text not null, primary key(conversation_id,request_id));
create table if not exists jdo.usage (bucket text not null, period bigint not null, amount integer not null, expires_at timestamptz not null, primary key(bucket,period));
create index if not exists usage_expiry on jdo.usage(expires_at);

-- No client role has a row policy or an EXECUTE grant. Only the authenticated Next backend calls these functions.
do $$ declare tab text; begin
  foreach tab in array array['staff','config','categories','knowledge','conversations','messages','notes','tasks','operations','usage'] loop
    execute format('alter table jdo.%I enable row level security',tab);
    execute format('revoke all on jdo.%I from public, anon, authenticated',tab);
  end loop;
end $$;

create or replace function public.jdo_staff(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('role',role,'name',display_name,'id',user_id) from jdo.staff where user_id=p_id
$$;
create or replace function public.jdo_settings() returns jsonb language sql stable security definer set search_path='' as $$
 select settings from jdo.config where singleton
$$;
create or replace function public.jdo_catalog(p_approved boolean) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('version',version,'settings',settings,
   'categories',coalesce((select jsonb_agg(name order by name) from jdo.categories),'[]'),
   'kb',coalesce((select jsonb_agg(item order by id) from jdo.knowledge where not p_approved or status='Goedgekeurd'),'[]'))
 from jdo.config where singleton
$$;
create or replace function public.jdo_save_catalog(p_version bigint,p_catalog jsonb) returns boolean language plpgsql security definer set search_path='' as $$
begin
  update jdo.config set settings=p_catalog->'settings',version=version+1 where singleton and version=p_version;
  if not found then return false; end if;
  insert into jdo.categories select jsonb_array_elements_text(p_catalog->'categories') on conflict do nothing;
  insert into jdo.knowledge(id,category,status,item,revision_of)
   select k->>'id',k->>'category',k->>'status',k,k->>'revisionOf' from jsonb_array_elements(p_catalog->'kb') k
   on conflict(id) do update set category=excluded.category,status=excluded.status,item=excluded.item,revision_of=excluded.revision_of,updated_at=now()
   where jdo.knowledge.item is distinct from excluded.item;
  delete from jdo.knowledge where id not in (select k->>'id' from jsonb_array_elements(p_catalog->'kb') k);
  delete from jdo.categories where name not in (select jsonb_array_elements_text(p_catalog->'categories'));
  return true;
end $$;
create or replace function public.jdo_chats(p_owner text,p_id uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'revision',c.revision,'simulated',c.visitor_hash is null,'pending',c.pending,'profile',c.profile,
   'channel',c.channel,'stage',c.stage,'handoff',c.handoff,'owner',c.owner_name,'booking',c.booking,
   'note',coalesce(n.body,''),'taskDone',t.done,'followedUp',t.followed_up,
   'messages',coalesce((select jsonb_agg(m.item order by m.seq) from jdo.messages m where m.conversation_id=c.id),'[]'))
   order by c.created_at,c.id),'[]')
 from jdo.conversations c left join jdo.notes n on n.conversation_id=c.id join jdo.tasks t on t.conversation_id=c.id
 where (p_owner is null or c.visitor_hash=p_owner) and (p_id is null or c.id=p_id)
$$;
-- Compare-and-swap keeps handoff, messages, notes and tasks in one transaction. Only new messages and feedback are written.
create or replace function public.jdo_write_chat(p_owner text,p_expected integer,p_chat jsonb,p_messages jsonb,p_request text,p_feedback jsonb default null)
returns text language plpgsql security definer set search_path='' as $$
declare cid uuid:=(p_chat->>'id')::uuid; current_rev int; owner_hash text;
begin
 perform pg_advisory_xact_lock(hashtextextended(cid::text,0));
 select revision,visitor_hash into current_rev,owner_hash from jdo.conversations where id=cid for update;
 if found and p_owner is not null and p_owner is distinct from owner_hash then return 'missing'; end if;
 if exists(select 1 from jdo.operations where conversation_id=cid and request_id=p_request) then return 'done'; end if;
 if coalesce(current_rev,0)<>p_expected then return 'conflict'; end if;
 if current_rev is null then
   insert into jdo.conversations(id,visitor_hash,profile,channel,stage,handoff,owner_name,booking,pending,created_at)
   values(cid,p_owner,p_chat->'profile',p_chat->>'channel',p_chat->>'stage',p_chat->>'handoff',p_chat->>'owner',p_chat->>'booking',nullif(p_chat->'pending','null'),clock_timestamp());
 else
   update jdo.conversations set profile=p_chat->'profile',channel=p_chat->>'channel',stage=p_chat->>'stage',handoff=p_chat->>'handoff',
   owner_name=p_chat->>'owner',booking=p_chat->>'booking',pending=nullif(p_chat->'pending','null'),revision=revision+1,updated_at=now() where id=cid;
 end if;
 insert into jdo.notes values(cid,p_chat->>'note') on conflict(conversation_id) do update set body=excluded.body;
 insert into jdo.tasks values(cid,(p_chat->>'taskDone')::boolean,(p_chat->>'followedUp')::boolean) on conflict(conversation_id) do update set done=excluded.done,followed_up=excluded.followed_up;
 insert into jdo.messages(conversation_id,id,role,item) select cid,m->>'id',m->>'role',m from jsonb_array_elements(p_messages) with ordinality as a(m,ord) order by ord;
 if p_feedback is not null then
   update jdo.messages set item=item||jsonb_build_object('feedback',p_feedback->>'value') where conversation_id=cid and id=p_feedback->>'id' and role='assistant';
 end if;
 insert into jdo.operations values(cid,p_request); return 'saved';
end $$;
create or replace function public.jdo_limit(p_bucket text,p_seconds integer,p_max integer) returns boolean language plpgsql security definer set search_path='' as $$
declare slot bigint:=floor(extract(epoch from now())/p_seconds); n integer;
begin
 if p_max<=0 then return false; end if;
 delete from jdo.usage where expires_at<now();
 insert into jdo.usage values(p_bucket,slot,1,to_timestamp((slot+1)*p_seconds))
 on conflict(bucket,period) do update set amount=jdo.usage.amount+1 where jdo.usage.amount<p_max returning amount into n;
 return n is not null;
end $$;
create or replace function public.jdo_erase(p_id uuid,p_revision integer) returns boolean language plpgsql security definer set search_path='' as $$
begin delete from jdo.conversations where id=p_id and revision=p_revision;return found;end $$;
create or replace function public.jdo_retention(p_days integer) returns integer language plpgsql security definer set search_path='' as $$
declare n int; begin if p_days<1 then return 0; end if;
delete from jdo.conversations where updated_at<now()-make_interval(days=>p_days);get diagnostics n=row_count;return n;end $$;
do $$ declare fn regprocedure; begin
 for fn in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('jdo_staff','jdo_settings','jdo_catalog','jdo_save_catalog','jdo_chats','jdo_write_chat','jdo_limit','jdo_erase','jdo_retention') loop
 execute format('revoke all on function %s from public, anon, authenticated',fn);
 execute format('grant execute on function %s to service_role',fn);
 end loop;
end $$;
create or replace function public.jdo_import(p_version bigint,p_catalog jsonb,p_chats jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare v bigint; c jsonb; outcome text;
begin
 select version into v from jdo.config where singleton for update;
 if v is distinct from p_version then return false;end if;
 for c in select value from jsonb_array_elements(p_chats) order by value->>'id' loop
  perform pg_advisory_xact_lock(hashtextextended(c->>'id',0));
  if exists(select 1 from jdo.conversations where id=(c->>'id')::uuid) then return false;end if;
 end loop;
 if p_catalog is not null then perform public.jdo_save_catalog(p_version,p_catalog);end if;
 for c in select value from jsonb_array_elements(p_chats) loop
  outcome:=public.jdo_write_chat(null,0,c,c->'messages','import',null);
  if outcome<>'saved' then raise exception 'Import interrupted';end if;
 end loop;return true;
end $$;
revoke all on function public.jdo_import(bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.jdo_import(bigint,jsonb,jsonb) to service_role;


notify pgrst,'reload schema';
commit;

