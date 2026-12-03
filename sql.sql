-- Remove a política antiga se existir
drop policy if exists "Permitir inserção pública de agendamentos" on agendamentos;
drop policy if exists "Permitir leitura pública de horários ocupados" on agendamentos;

-- Permite INSERT público
create policy "Permitir inserção pública de agendamentos"
on agendamentos
for insert
to anon
with check (true);

-- Permite SELECT público (necessário para saber quais horários estão ocupados)
-- ⚠️ Isso expõe os dados para quem souber consultar a API.
-- Para não expor nome/telefone, criamos uma VIEW pública só com data/hora.
create or replace view horarios_ocupados as
select data, hora from agendamentos;

-- Libera SELECT na view para anon
grant select on horarios_ocupados to anon;

-- (Opcional) impede SELECT direto na tabela
-- Se você não criar política de SELECT em agendamentos, o anon não consegue ler a tabela crua.