-- Desfaz a migração 20261204010000_funcao_ping.sql (o ping do GitHub Actions volta a falhar).
drop function if exists public.ping();
