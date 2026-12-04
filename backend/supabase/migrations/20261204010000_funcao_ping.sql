-- Função mínima para o workflow ping-supabase.yml manter o projeto gratuito ativo.
-- Desde a migração 20261125010000_permissoes_minimas, o papel anon não lê nenhuma tabela e o
-- ping antigo (select em activities) recebia 401. Esta função só devolve 1: não lê dado nenhum,
-- mas a chamada chega ao Postgres e conta como uso.
-- Para desfazer: supabase/rollback/20261204010000_funcao_ping.sql.

create or replace function public.ping()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$ select 1 $$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon;
