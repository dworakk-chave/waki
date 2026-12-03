-- Cria a tabela de agendamentos
create table if not exists agendamentos (
  id bigint primary key generated always as identity,
  nome text not null,
  telefone text not null,
  servico text not null,
  data date not null,
  hora time not null,
  criado_em timestamptz default now()
);

-- Ativa Row Level Security (obrigatório)
alter table agendamentos enable row level security;

-- Permite que qualquer visitante (anon) apenas INSIRA agendamentos
-- Ninguém consegue LER, ALTERAR ou DELETAR pelo site
create policy "Permitir inserção pública de agendamentos"
on agendamentos
for insert
to anon
with check (true);