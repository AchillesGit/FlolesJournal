begin;
alter table public.floles_entry_images add column is_cover boolean not null default false;
alter table public.floles_entry_images add column thumbnail_ready boolean not null default false;
create unique index floles_one_cover on public.floles_entry_images(entry_id) where is_cover;
create index floles_cover_lookup on public.floles_entry_images(entry_id,is_cover desc,position,id);
create function public.floles_set_cover(target_entry uuid,photo_id uuid default null) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if not floles_private.is_member() then raise exception 'Nicht freigeschaltet.'; end if;
 -- Serialize concurrent cover changes on the parent, including resetting to first.
 perform 1 from public.floles_entries where id=target_entry for update;
 if not found then raise exception 'Eintrag nicht mehr verfügbar.'; end if;
 if photo_id is not null and not exists(select 1 from public.floles_entry_images where id=photo_id and entry_id=target_entry)
 then raise exception 'Das Bild gehört nicht zu diesem Eintrag.'; end if;
 if photo_id is not distinct from (select id from public.floles_entry_images where entry_id=target_entry and is_cover) then return; end if;
 update public.floles_entry_images set is_cover=false where entry_id=target_entry and is_cover;
 if photo_id is not null then update public.floles_entry_images set is_cover=true where id=photo_id; end if;
end $$;
revoke all on function public.floles_set_cover(uuid,uuid) from public,anon;
grant execute on function public.floles_set_cover(uuid,uuid) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('floles-thumbnails','floles-thumbnails',false,32768,array['image/webp']);
create policy floles_thumbs_read on storage.objects for select to authenticated
 using(bucket_id='floles-thumbnails' and (select floles_private.is_member()));
create policy floles_thumbs_insert on storage.objects for insert to authenticated
 with check(bucket_id='floles-thumbnails' and (select floles_private.is_member())
 and exists(select 1 from public.floles_entries e where e.id::text=split_part(name,'/',1))
 and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$');
create policy floles_thumbs_delete on storage.objects for delete to authenticated
 using(bucket_id='floles-thumbnails' and (select floles_private.is_member()));
commit;
