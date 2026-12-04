-- Desfaz a migração 20261204000000_cadeias_produtivas.sql.
-- ATENÇÃO: apaga as cadeias marcadas nas propriedades e os campos extras dos registros.
alter table activities drop column if exists details;
alter table farms drop column if exists chains;
