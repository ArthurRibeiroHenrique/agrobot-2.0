import { describe, expect, it } from 'vitest';

import { compareCase, summarize } from '../eval/compare';
import { ExtractedActivity, Extraction } from '../src/schemas/activity.schema';
import {
  normalizeCrop,
  buildDraft,
  buildDrafts,
  matchField,
  normalizeUnit,
  recordingDate,
  todayInTimezone
} from '../src/services/draft.service';

const FIELDS = [
  { id: 'f1', name: 'Talhão 1', crop: 'soja' },
  { id: 'f2', name: 'Talhão 2', crop: 'milho' },
  { id: 'f3', name: 'Baixada', crop: null }
];

const TODAY = '2026-10-07';

function activity(overrides: Partial<ExtractedActivity> = {}): ExtractedActivity {
  return {
    activity_type: 'aplicacao',
    product: 'glifosato',
    quantity: 20,
    unit: 'litros',
    field_name: 'talhão dois',
    occurred_at: '2026-10-06',
    cost: null,
    currency: null,
    unit_price: null,
    price_unit: null,
    crop: null,
    details: [],
    ...overrides
  };
}

function draftFor(overrides: Partial<ExtractedActivity> = {}, preselectedFieldId?: string) {
  return buildDraft(activity(overrides), {
    transcript: 'fala',
    fields: FIELDS,
    today: TODAY,
    confidence: 0.9,
    preselectedFieldId
  });
}

function draftsFor(activities: ExtractedActivity[], overrides: Partial<Extraction> = {}) {
  return buildDrafts(
    { intent: 'registro', question: null, activities, confidence: 0.9, ...overrides },
    { transcript: 'fala', fields: FIELDS, today: TODAY }
  );
}

describe('normalizeUnit', () => {
  it('converte nomes falados para a unidade padrão', () => {
    expect(normalizeUnit('litros')).toBe('L');
    expect(normalizeUnit('Quilos')).toBe('kg');
    expect(normalizeUnit('sacas')).toBe('sc');
    expect(normalizeUnit('ML')).toBe('mL');
  });

  it('mantém unidade desconhecida', () => {
    expect(normalizeUnit('carroça')).toBe('carroça');
    expect(normalizeUnit(null)).toBeNull();
  });
});

describe('matchField', () => {
  it('acha o talhão com acento, número por extenso ou só o número', () => {
    expect(matchField('talhao dois', FIELDS)?.id).toBe('f2');
    expect(matchField('Talhão 2', FIELDS)?.id).toBe('f2');
    expect(matchField('2', FIELDS)?.id).toBe('f2');
    expect(matchField('baixada', FIELDS)?.id).toBe('f3');
  });

  it('não adivinha quando não há correspondência ou há nomes repetidos', () => {
    expect(matchField('morro', FIELDS)).toBeNull();
    expect(
      matchField('baixada', [...FIELDS, { id: 'f4', name: 'baixada', crop: null }])
    ).toBeNull();
  });
});

describe('todayInTimezone', () => {
  it('usa o fuso do produtor, não o do servidor', () => {
    const now = new Date('2026-10-07T01:30:00Z');

    expect(todayInTimezone('America/Sao_Paulo', now)).toBe('2026-10-06');
    expect(todayInTimezone('UTC', now)).toBe('2026-10-07');
  });

  it('cai no fuso padrão quando o informado é inválido', () => {
    const now = new Date('2026-10-07T01:30:00Z');

    expect(todayInTimezone('Fuso/Inexistente', now)).toBe('2026-10-06');
    expect(todayInTimezone(null, now)).toBe('2026-10-06');
  });
});

describe('recordingDate', () => {
  const now = new Date('2026-10-07T12:00:00Z');

  it('usa o momento da gravação enviado pelo aplicativo', () => {
    expect(recordingDate('2026-10-05T18:00:00-03:00', now).toISOString()).toBe(
      '2026-10-05T21:00:00.000Z'
    );
  });

  it('cai no momento atual sem data, com data inválida ou no futuro', () => {
    expect(recordingDate(undefined, now)).toBe(now);
    expect(recordingDate('ontem', now)).toBe(now);
    expect(recordingDate('2026-10-09T10:00:00Z', now)).toBe(now);
  });
});

describe('buildDraft', () => {
  it('monta o rascunho completo sem campos faltando', () => {
    const draft = draftFor();

    expect(draft).toMatchObject({
      activity_type: 'aplicacao',
      product: 'glifosato',
      quantity: 20,
      unit: 'L',
      field_id: 'f2',
      field_name: 'Talhão 2',
      occurred_at: '2026-10-06',
      missing_fields: []
    });
  });

  it('lista o que falta para o tipo de atividade', () => {
    const draft = draftFor({ quantity: null, unit: null, field_name: null });

    expect(draft.missing_fields).toEqual(['quantity', 'unit', 'field_name']);
  });

  it('assume hoje quando a data não foi dita, é inválida ou está no futuro', () => {
    expect(draftFor({ occurred_at: null }).occurred_at).toBe(TODAY);
    expect(draftFor({ occurred_at: 'ontem' }).occurred_at).toBe(TODAY);
    expect(draftFor({ occurred_at: '2026-02-31' }).occurred_at).toBe(TODAY);
    expect(draftFor({ occurred_at: '2027-01-01' }).occurred_at).toBe(TODAY);
  });

  it('pede o vínculo quando o talhão falado não está cadastrado', () => {
    const draft = draftFor({ field_name: 'morro' });

    expect(draft.field_id).toBeNull();
    expect(draft.field_name).toBe('morro');
    expect(draft.missing_fields).toEqual(['field_id']);
  });

  it('usa o talhão escolhido no aplicativo quando a fala não cita local', () => {
    const draft = draftFor({ field_name: null }, 'f3');

    expect(draft.field_id).toBe('f3');
    expect(draft.field_name).toBe('Baixada');
    expect(draft.missing_fields).toEqual([]);
  });

  it('custo exige apenas o valor e assume reais', () => {
    const draft = draftFor({
      activity_type: 'custo',
      quantity: null,
      unit: null,
      field_name: null,
      cost: 450,
      currency: null
    });

    expect(draft.currency).toBe('BRL');
    expect(draft.missing_fields).toEqual([]);
  });

  it('trata quantidade 0 e talhão vazio como não ditos', () => {
    const draft = draftFor({ quantity: 0, field_name: '  ' });

    expect(draft.quantity).toBeNull();
    expect(draft.field_name).toBeNull();
    expect(draft.missing_fields).toEqual(['quantity', 'field_name']);
  });

  it('pede o produto quando a fala não disse qual foi', () => {
    for (const product of ['um produto', 'Produto', 'aquele negócio', 'uma coisa']) {
      const draft = draftFor({ product });

      expect(draft.product).toBeNull();
      expect(draft.missing_fields).toContain('product');
    }
  });

  it('mantém produto com nome, mesmo que tenha palavra genérica', () => {
    expect(draftFor({ product: 'produto biológico Trichoderma' }).product).toBe(
      'produto biológico Trichoderma'
    );
    expect(draftFor({ product: 'fungicida' }).product).toBe('fungicida');
  });
});

describe('buildDraft: custo pelo preço por unidade', () => {
  it('a 100 reais o litro, 1,2 L: custo de R$ 120 em reais', () => {
    const draft = draftFor({ quantity: 1.2, unit: 'litro', unit_price: 100, price_unit: 'litro' });

    expect(draft.cost).toBe(120);
    expect(draft.currency).toBe('BRL');
  });

  it('a 400 reais o litro, 250 mL: R$ 100', () => {
    expect(draftFor({ quantity: 250, unit: 'ml', unit_price: 400, price_unit: 'L' }).cost).toBe(100);
  });

  it('total dito na fala vale mais que a conta', () => {
    expect(draftFor({ cost: 300, unit_price: 100, price_unit: 'L' }).cost).toBe(300);
  });

  it('sem preço nem total, o custo fica vazio', () => {
    const draft = draftFor();

    expect(draft.cost).toBeNull();
    expect(draft.currency).toBeNull();
  });
});

describe('buildDraft: cultura e textos vazios', () => {
  it('cultura dita na fala vale mais que a do talhão', () => {
    expect(draftFor({ crop: 'Feijão' }).crop).toBe('feijão');
  });

  it('sem cultura na fala, usa a do talhão cadastrado', () => {
    expect(draftFor().crop).toBe('milho');
    expect(draftFor({ field_name: 'baixada' }).crop).toBeNull();
  });

  it('plantio sem produto usa a cultura dita; aplicação não', () => {
    expect(draftFor({ activity_type: 'plantio', product: null, crop: 'feijão' }).product).toBe('feijão');
    expect(draftFor({ activity_type: 'aplicacao', product: null, crop: 'feijão' }).product).toBeNull();
  });

  it('"/null" e "null" da IA viram vazio', () => {
    const draft = draftFor({ field_name: '/null', product: 'null', unit: 'null', crop: 'null' });

    expect(draft.field_name).toBeNull();
    expect(draft.product).toBeNull();
    expect(draft.unit).toBeNull();
    expect(draft.crop).toBeNull();
  });
});

describe('buildDrafts', () => {
  it('monta um rascunho por talhão citado na mesma fala', () => {
    const drafts = draftsFor([
      activity({ field_name: 'talhão um', quantity: 10 }),
      activity({ field_name: 'talhão dois', quantity: 15 })
    ]);

    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toMatchObject({ field_id: 'f1', field_name: 'Talhão 1', quantity: 10 });
    expect(drafts[1]).toMatchObject({ field_id: 'f2', field_name: 'Talhão 2', quantity: 15 });
    expect(drafts.every((draft) => draft.confidence === 0.9)).toBe(true);
  });

  it('marca a quantidade em falta quando só o total dos talhões foi dito', () => {
    const drafts = draftsFor([
      activity({ field_name: 'Talhão 1', quantity: null }),
      activity({ field_name: 'Talhão 2', quantity: null })
    ]);

    expect(drafts.map((draft) => draft.missing_fields)).toEqual([['quantity'], ['quantity']]);
  });

  it('cada talhão mantém a própria data e o próprio tipo', () => {
    const drafts = draftsFor([
      activity({ activity_type: 'irrigacao', field_name: 'Talhão 1', occurred_at: '2026-10-05' }),
      activity({ activity_type: 'plantio', product: 'milho', field_name: 'baixada', occurred_at: null })
    ]);

    expect(drafts[0]).toMatchObject({ activity_type: 'irrigacao', occurred_at: '2026-10-05' });
    expect(drafts[1]).toMatchObject({ activity_type: 'plantio', field_id: 'f3', occurred_at: TODAY });
  });

  it('pergunta sem atividade gera um rascunho em branco', () => {
    const drafts = draftsFor([], { intent: 'pergunta', question: 'Quando colho?' });

    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({
      activity_type: 'outro',
      product: null,
      field_id: null,
      occurred_at: TODAY,
      missing_fields: []
    });
  });
});

describe('avaliação', () => {
  it('compara só os campos esperados, tolerando unidade e produto equivalentes', () => {
    const results = compareCase(
      { product: 'glifosato', unit: 'L', quantity: 20, field_name: null },
      { product: 'herbicida Glifosato', unit: 'litros', quantity: 20, field_name: null }
    );

    expect(results).toHaveLength(4);
    expect(results.every((result) => result.correct)).toBe(true);
  });

  it('conta erros e calcula o acerto', () => {
    const results = compareCase(
      { activity_type: 'aplicacao', quantity: 20, field_name: 'Talhão 2' },
      { activity_type: 'aplicacao', quantity: 2, field_name: null }
    );
    const summary = summarize(results);

    expect(summary.correct).toBe(1);
    expect(summary.total).toBe(3);
    expect(summary.accuracy).toBeCloseTo(1 / 3);
  });
});

describe('normalizeCrop', () => {
  it('usa o nome curto da criação ou cultura', () => {
    expect(normalizeCrop('Gado de corte')).toBe('gado');
    expect(normalizeCrop('bovinos')).toBe('gado');
    expect(normalizeCrop('erva mate')).toBe('erva-mate');
    expect(normalizeCrop('Milho')).toBe('milho');
    expect(normalizeCrop('/null')).toBeNull();
  });
});
