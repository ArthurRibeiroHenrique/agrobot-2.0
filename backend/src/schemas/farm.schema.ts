import { z } from 'zod';

import { CADEIAS } from '../rules/cadeias';

const optionalText = z
  .string()
  .trim()
  .max(120)
  .nullable()
  .optional()
  .transform((value) => (value ? value : null));

export const createFarmSchema = z.object({
  name: z.string().trim().min(1, 'Nome da propriedade é obrigatório').max(120),
  city: optionalText,
  state: optionalText
});

export const createFieldSchema = z.object({
  farm_id: z.string().uuid('farm_id inválido'),
  name: z.string().trim().min(1, 'Nome do talhão é obrigatório').max(120),
  crop: optionalText,
  area_ha: z.coerce.number().positive().nullable().optional()
});

// Perfil da propriedade: as cadeias produtivas que o produtor trabalha (múltipla escolha).
export const updateFarmSchema = z.object({
  chains: z
    .array(z.enum(CADEIAS, { message: 'Cadeia produtiva desconhecida' }))
    .max(CADEIAS.length)
    .transform((chains) => CADEIAS.filter((chain) => chains.includes(chain)))
});

export type UpdateFarmInput = z.infer<typeof updateFarmSchema>;
export type CreateFarmInput = z.infer<typeof createFarmSchema>;
export type CreateFieldInput = z.infer<typeof createFieldSchema>;
