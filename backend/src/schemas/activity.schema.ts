import { z } from 'zod';

export const ACTIVITY_TYPES = [
  'plantio',
  'aplicacao',
  'adubacao',
  'irrigacao',
  'colheita',
  'manejo',
  'custo',
  'outro'
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

// O que o produtor quis com a fala: anotar no diário, perguntar, os dois,
// ou não dá para saber (o app pergunta).
export const INTENTS = ['registro', 'pergunta', 'ambos', 'incerto'] as const;

export type Intent = (typeof INTENTS)[number];

const numericOrNull = z.preprocess((value) => {
  if (value === null || value === undefined || value === '') return null;

  const normalized = String(value).replace(',', '.');
  const parsed = Number(normalized);

  return Number.isNaN(parsed) ? null : parsed;
}, z.number().nullable());

// Dias de carência da bula: inteiro de 0 a 365, ou null quando o produtor não informou.
const withholdingDaysOrNull = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  z.coerce
    .number()
    .int('A carência deve ser um número inteiro de dias')
    .min(0, 'A carência não pode ser negativa')
    .max(365, 'Confira a carência: a bula indica no máximo 365 dias')
    .nullable()
);

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const dateOrNull = z
  .string()
  .refine(isValidDateString, 'Data deve estar no formato AAAA-MM-DD')
  .nullable();

// Campos extras por cadeia já limpos: chave curta e valor número ou texto curto.
export const activityDetailsSchema = z
  .record(
    z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, 'Campo extra inválido'),
    z.union([z.number(), z.string().trim().max(100)])
  )
  .refine((value) => Object.keys(value).length <= 12, 'Campos extras demais')
  .nullable();

// Formato pedido ao LLM. A saída estruturada exige todos os campos presentes,
// por isso o que não foi dito vem como null em vez de ausente.
export const extractedActivitySchema = z.object({
  activity_type: z.enum(ACTIVITY_TYPES),
  product: z.string().nullable(),
  quantity: z.number().nullable(),
  unit: z.string().nullable(),
  field_name: z.string().nullable(),
  occurred_at: z.string().nullable(),
  cost: z.number().nullable(),
  currency: z.string().nullable(),
  // Preço por unidade dito na fala ("100 reais o litro"); o custo é calculado no backend.
  unit_price: z.number().nullable(),
  price_unit: z.string().nullable(),
  // Cultura ou criação a que o serviço se refere (milho, soja, feijão, gado).
  crop: z.string().nullable(),
  // Campos extras dos modelos das cadeias do produtor (ex.: litros_ordenhados). Lista de pares
  // porque a saída estruturada não aceita objeto com chaves livres. Vazia quando não há.
  details: z.array(z.object({ key: z.string(), value: z.string() }))
});

export type ExtractedActivity = z.infer<typeof extractedActivitySchema>;

// Uma fala pode relatar o trabalho em vários talhões: vem um item por talhão.
export const extractionSchema = z.object({
  intent: z.enum(INTENTS),
  question: z.string().nullable(),
  activities: z.array(extractedActivitySchema),
  confidence: z.number()
});

export type Extraction = z.infer<typeof extractionSchema>;

// Limite de registros confirmados de uma só gravação.
export const MAX_ACTIVITIES_PER_VOICE_JOB = 20;

export const activityDraftSchema = z
  .object({
    activity_type: z.string().default('outro'),
    product: z.string().nullable().optional(),
    quantity: numericOrNull.optional(),
    unit: z.string().nullable().optional(),
    field_id: z.string().uuid().nullable().optional(),
    field_name: z.string().nullable().optional(),
    occurred_at: dateOrNull.optional(),
    cost: numericOrNull.optional(),
    currency: z.string().nullable().optional(),
    crop: z.string().trim().max(100).nullable().optional(),
    withholding_days: withholdingDaysOrNull.optional(),
    details: activityDetailsSchema.optional(),
    confidence: z.coerce.number().min(0).max(1).optional(),
    missing_fields: z.array(z.string()).optional(),
    raw_transcript: z.string().optional()
  })
  .passthrough();

export type ActivityDraft = z.infer<typeof activityDraftSchema>;

const textOrNull = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? null : value),
  z.string().trim().max(200).nullable()
);

// Edição de um registro já salvo no diário. Só os campos enviados mudam;
// campos fora da lista (dono, transcrição, gravação) são ignorados.
export const activityUpdateSchema = z.object({
  activity_type: z.enum(ACTIVITY_TYPES).optional(),
  product: textOrNull.optional(),
  quantity: numericOrNull.optional(),
  unit: textOrNull.optional(),
  field_id: z.string().uuid().nullable().optional(),
  field_name: textOrNull.optional(),
  occurred_at: dateOrNull.optional(),
  cost: numericOrNull.optional(),
  crop: textOrNull.optional(),
  withholding_days: withholdingDaysOrNull.optional(),
  details: activityDetailsSchema.optional()
});

export type ActivityUpdate = z.infer<typeof activityUpdateSchema>;
