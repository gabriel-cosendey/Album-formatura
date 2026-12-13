-- ============================================================
-- Álbum da Formatura — rode tudo isto no SQL Editor do Supabase
-- ============================================================

-- 1) Tabela das fotos
create table if not exists public.fotos (
  id          uuid primary key default gen_random_uuid(),
  autor       text not null check (char_length(autor) between 1 and 40),
  dispositivo text,
  caminho     text not null,
  miniatura   text,
  largura     int,
  altura      int,
  criado_em   timestamptz not null default now()
);
create index if not exists fotos_criado_em_idx on public.fotos (criado_em desc);

alter table public.fotos enable row level security;

-- Permissões da API (o projeto não libera tabelas novas automaticamente)
grant usage on schema public to anon, authenticated;
grant insert on public.fotos to anon, authenticated;
grant select, delete on public.fotos to authenticated;

-- Convidados (sem login) só podem ADICIONAR fotos
drop policy if exists "convidados enviam" on public.fotos;
create policy "convidados enviam" on public.fotos
  for insert to anon, authenticated with check (true);

-- Só o admin logado vê e exclui
drop policy if exists "admin ve" on public.fotos;
create policy "admin ve" on public.fotos
  for select to authenticated using (true);

drop policy if exists "admin exclui" on public.fotos;
create policy "admin exclui" on public.fotos
  for delete to authenticated using (true);

-- 2) Bucket privado para os arquivos (até 15 MB por foto, só imagens)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 15728640, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "convidados sobem fotos" on storage.objects;
create policy "convidados sobem fotos" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'fotos');

drop policy if exists "admin le fotos" on storage.objects;
create policy "admin le fotos" on storage.objects
  for select to authenticated using (bucket_id = 'fotos');

drop policy if exists "admin apaga fotos" on storage.objects;
create policy "admin apaga fotos" on storage.objects
  for delete to authenticated using (bucket_id = 'fotos');

-- 3) Álbum dos convidados: qualquer pessoa pode VER as fotos (não pode editar nem excluir)
grant select on public.fotos to anon;
drop policy if exists "convidados veem o album" on public.fotos;
create policy "convidados veem o album" on public.fotos for select to anon using (true);
drop policy if exists "convidados veem as fotos" on storage.objects;
create policy "convidados veem as fotos" on storage.objects for select to anon using (bucket_id = 'fotos');
