-- ============================================================================
-- BilancioScuola App v1.0 — Schema Supabase (Privacy-by-Design)
-- Usa lo stesso schema GIA' ESPOSTO di ContaScuola: contascuola_app
-- Esegui una sola volta in Supabase -> SQL Editor (idempotente!)
-- ============================================================================

create schema if not exists contascuola_app;
grant usage on schema contascuola_app to anon, authenticated;

-- 1. PROGETTI BILANCIO CIVILISTICO, NOTA INTEGRATIVA & RELAZIONE INDICI
create table if not exists contascuola_app.bil_progetti (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  azienda_key text not null,
  ragione_sociale text not null,
  forma_giuridica text not null default 'S.r.l.',
  anno text not null default '2026',
  parametri jsonb not null default '{}'::jsonb,
  nota_integrativa jsonb not null default '{}'::jsonb,
  relazione_indici text not null default '',
  kpi_snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (codice_classe, codice_studente, azienda_key, anno)
);

create index if not exists idx_bil_progetti_classe
  on contascuola_app.bil_progetti (codice_classe, codice_studente);

-- 2. SIMULAZIONI CONTABILITA' ANALITICA (Co.An.: Direct/Full, BEP, Scostamenti, Make or Buy)
create table if not exists contascuola_app.bil_analitica (
  id bigint primary key,
  codice_classe text not null,
  codice_studente text not null,
  azienda_key text not null,
  dati_coan jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (codice_classe, codice_studente, azienda_key)
);

create index if not exists idx_bil_analitica_classe
  on contascuola_app.bil_analitica (codice_classe, codice_studente);

-- Permessi & RLS
do $$
declare
  tbl text;
  pol text;
begin
  foreach tbl in array array['bil_progetti', 'bil_analitica']
  loop
    execute format('grant select, insert, update, delete on contascuola_app.%I to anon, authenticated;', tbl);
    execute format('alter table contascuola_app.%I enable row level security;', tbl);
    pol := 'scuola_' || tbl || '_all';
    if not exists (
      select 1 from pg_policies
      where schemaname = 'contascuola_app'
        and tablename = tbl
        and policyname = pol
    ) then
      execute format('create policy %I on contascuola_app.%I for all using (true) with check (true);', pol, tbl);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
