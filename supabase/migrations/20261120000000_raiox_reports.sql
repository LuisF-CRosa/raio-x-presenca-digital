-- Histórico de relatórios do raio-x. Uma linha por rodada.
create table if not exists public.raiox_reports (
  id uuid primary key default gen_random_uuid(),
  place_id text not null,
  created_at timestamptz not null default now(),
  overall int not null,
  summary jsonb not null,
  report jsonb not null
);

create index if not exists raiox_reports_place_created on public.raiox_reports (place_id, created_at desc);

-- RLS ligado e sem políticas: só a chave de serviço (usada no servidor) lê e escreve.
-- A chave pública (anon) não acessa nada desta tabela.
alter table public.raiox_reports enable row level security;
