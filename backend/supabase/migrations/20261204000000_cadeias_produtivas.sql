-- Sprint 1, item 11: cadeias produtivas da propriedade e campos extras por cadeia.
-- Só acrescenta colunas; nada existente muda. Para desfazer: supabase/rollback/20261204000000_cadeias_produtivas.sql.

-- Cadeias que o produtor trabalha nesta propriedade (múltipla escolha). Escolhem os termos do
-- glossário regional na transcrição e os modelos de extração (src/config/*.json).
alter table farms
  add column if not exists chains text[] not null default '{}'
  check (chains <@ array['fumo', 'milho', 'soja', 'leite', 'erva_mate', 'gado_corte']::text[]);

-- Campos extras do modelo da cadeia, como {"litros_ordenhados": 320, "estufa": "2"}.
-- Opcional: registros antigos e de quem não marcou cadeia ficam com null.
alter table activities
  add column if not exists details jsonb
  check (details is null or jsonb_typeof(details) = 'object');
