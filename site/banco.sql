-- EPM no Owlbear: cópia das fichas no Supabase (opcional).
-- Supabase > SQL Editor > New query > cole tudo > Run.
-- Ninguém lê a tabela direto: só pelas funções, e só com o código secreto da mesa.

create table if not exists public.epm_docs (
  mesa text not null,
  chave text not null,
  rev text collate "C" not null,
  dados jsonb,
  morto boolean not null default false,
  primary key (mesa, chave)
);
alter table public.epm_docs enable row level security;
revoke all on public.epm_docs from anon, authenticated;

create or replace function public.epm_indice(p_mesa text)
returns table (chave text, rev text)
language sql security definer set search_path = '' as $$
  select d.chave, d.rev from public.epm_docs d where d.mesa = p_mesa and length(p_mesa) >= 24;
$$;

create or replace function public.epm_ler(p_mesa text, p_chaves text[])
returns table (chave text, rev text, dados jsonb, morto boolean)
language sql security definer set search_path = '' as $$
  select d.chave, d.rev, d.dados, d.morto from public.epm_docs d
  where d.mesa = p_mesa and length(p_mesa) >= 24 and d.chave = any(p_chaves);
$$;

create or replace function public.epm_gravar(p_mesa text, p_docs jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(p_mesa) < 24 then raise exception 'codigo da mesa invalido'; end if;
  if pg_column_size(p_docs) > 8000000 then raise exception 'grande demais'; end if;
  insert into public.epm_docs as d (mesa, chave, rev, dados, morto)
  select p_mesa, x->>'chave', x->>'rev', case when (x->>'morto')::boolean then null else x->'dados' end, coalesce((x->>'morto')::boolean, false)
  from jsonb_array_elements(p_docs) x
  on conflict (mesa, chave) do update
    set rev = excluded.rev, dados = excluded.dados, morto = excluded.morto
    where excluded.rev > d.rev;
end $$;

revoke all on function public.epm_indice(text), public.epm_ler(text, text[]), public.epm_gravar(text, jsonb) from public;
grant execute on function public.epm_indice(text), public.epm_ler(text, text[]), public.epm_gravar(text, jsonb) to anon, authenticated;
