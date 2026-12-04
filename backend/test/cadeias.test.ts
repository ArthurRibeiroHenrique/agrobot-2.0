import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtractedActivity } from '../src/schemas/activity.schema';

// A API da OpenAI é simulada: estes testes conferem o que vai no prompt e o que o sistema faz
// com a resposta. A qualidade real da IA é medida no eval (npm run eval).
const mocks = vi.hoisted(() => ({
  parse: vi.fn(),
  transcribe: vi.fn()
}));

vi.mock('../src/lib/openai', () => ({
  aiModels: { llm: 'modelo-teste', transcription: 'voz-teste' },
  openai: { chat: { completions: { parse: mocks.parse } } },
  transcriptionClient: { audio: { transcriptions: { create: mocks.transcribe } } }
}));

import {
  Cadeia,
  CADEIAS,
  camposPermitidos,
  glossario,
  LIMITE_DO_PROMPT_DE_TRANSCRICAO,
  limparDetalhes,
  modelos,
  montarPromptDeTranscricao,
  termosDoGlossario
} from '../src/rules/cadeias';
import { buildDrafts } from '../src/services/draft.service';
import { extractActivityFromTranscript } from '../src/services/extraction.service';
import { transcribeBuffer } from '../src/services/transcription.service';

const TODAY = '2026-12-04';

function item(overrides: Partial<ExtractedActivity>): ExtractedActivity {
  return {
    activity_type: 'outro',
    product: null,
    quantity: null,
    unit: null,
    field_name: null,
    occurred_at: TODAY,
    cost: null,
    currency: null,
    unit_price: null,
    price_unit: null,
    crop: null,
    details: [],
    ...overrides
  };
}

function respostaDaIA(activities: ExtractedActivity[]) {
  return {
    choices: [
      {
        message: {
          parsed: { intent: 'registro', question: null, activities, confidence: 0.9 },
          refusal: null
        }
      }
    ]
  };
}

type Caso = {
  fala: string;
  ia: Partial<ExtractedActivity>;
  esperado: Record<string, unknown>;
};

// Três falas por cadeia: texto já transcrito → resposta simulada da IA → rascunho esperado.
const CASOS: Record<Cadeia, Caso[]> = {
  fumo: [
    {
      fala: 'Hoje carreguei a estufa dois com folha de baixeiro',
      ia: { activity_type: 'colheita', product: 'fumo', crop: 'fumo', details: [{ key: 'estufa', value: '2' }] },
      esperado: { activity_type: 'colheita', crop: 'fumo', details: { estufa: 2 } }
    },
    {
      fala: 'Entreguei 40 arrobas de fumo pra integradora, classe BO1',
      ia: {
        activity_type: 'colheita',
        product: 'fumo',
        quantity: 40,
        unit: 'arroba',
        crop: 'fumo',
        details: [
          { key: 'folhas_ou_arrobas', value: '40' },
          { key: 'classe', value: 'BO1' }
        ]
      },
      esperado: { quantity: 40, details: { folhas_ou_arrobas: 40, classe: 'BO1' } }
    },
    {
      fala: 'Fiz o desponte e passei antibrotante, três litros',
      ia: { activity_type: 'aplicacao', product: 'antibrotante', quantity: 3, unit: 'litros', crop: 'fumo' },
      esperado: { activity_type: 'aplicacao', product: 'antibrotante', unit: 'L', details: null }
    }
  ],
  milho: [
    {
      fala: 'Passei ureia de cobertura no milho, dez sacos',
      ia: { activity_type: 'adubacao', product: 'ureia', quantity: 10, unit: 'sacos', crop: 'milho' },
      esperado: { activity_type: 'adubacao', product: 'ureia', unit: 'sc', crop: 'milho' }
    },
    {
      fala: 'Colhi o milho, deu 180 sacas por hectare',
      ia: {
        activity_type: 'colheita',
        product: 'milho',
        crop: 'milho',
        details: [{ key: 'sacas_por_hectare', value: '180' }]
      },
      esperado: { activity_type: 'colheita', details: { sacas_por_hectare: 180 } }
    },
    {
      fala: 'Plantei milho em plantio direto, três alqueires',
      ia: {
        activity_type: 'plantio',
        product: 'milho',
        crop: 'milho',
        details: [{ key: 'area_plantada', value: '3 alqueires' }]
      },
      esperado: { activity_type: 'plantio', product: 'milho', details: { area_plantada: '3 alqueires' } }
    }
  ],
  soja: [
    {
      fala: 'Fiz a dessecação da soja com glifosato, vinte litros',
      ia: { activity_type: 'aplicacao', product: 'glifosato', quantity: 20, unit: 'L', crop: 'soja' },
      esperado: { activity_type: 'aplicacao', product: 'glifosato', quantity: 20, crop: 'soja' }
    },
    {
      fala: 'Passei fungicida pra ferrugem na soja',
      ia: { activity_type: 'aplicacao', product: 'fungicida', crop: 'soja' },
      esperado: { activity_type: 'aplicacao', crop: 'soja', details: null }
    },
    {
      fala: 'Colhi a soja, deu 65 sacas por hectare em 2,5 hectares',
      ia: {
        activity_type: 'colheita',
        product: 'soja',
        crop: 'soja',
        details: [
          { key: 'sacas_por_hectare', value: '65' },
          { key: 'area_plantada', value: '2,5' }
        ]
      },
      esperado: { details: { sacas_por_hectare: 65, area_plantada: 2.5 } }
    }
  ],
  leite: [
    {
      fala: 'Hoje tirei 320 litros de leite de 14 vacas',
      ia: {
        activity_type: 'manejo',
        product: 'leite',
        quantity: 320,
        unit: 'L',
        crop: 'leite',
        details: [
          { key: 'litros_ordenhados', value: '320' },
          { key: 'vacas_em_lactacao', value: '14' }
        ]
      },
      esperado: { crop: 'leite', details: { litros_ordenhados: 320, vacas_em_lactacao: 14 } }
    },
    {
      fala: 'O laticínio mandou a CCS, deu 250 mil',
      ia: { activity_type: 'outro', crop: 'leite', details: [{ key: 'ccs', value: '250000' }] },
      esperado: { details: { ccs: 250000 } }
    },
    {
      fala: 'Comprei dez sacos de ração pras vacas, gastei 900 reais',
      ia: { activity_type: 'custo', product: 'ração', quantity: 10, unit: 'saco', cost: 900, currency: 'BRL', crop: 'leite' },
      esperado: { activity_type: 'custo', unit: 'sc', cost: 900, details: null }
    }
  ],
  erva_mate: [
    {
      fala: 'Colhi a erva da tarefa três, deu 200 arrobas',
      ia: {
        activity_type: 'colheita',
        product: 'erva-mate',
        crop: 'erva-mate',
        details: [
          { key: 'arrobas', value: '200' },
          { key: 'tarefa', value: '3' }
        ]
      },
      esperado: { activity_type: 'colheita', details: { arrobas: 200, tarefa: 3 } }
    },
    {
      fala: 'Fiz a poda do erval de baixo',
      ia: { activity_type: 'manejo', field_name: 'erval de baixo', crop: 'erva-mate' },
      esperado: { activity_type: 'manejo', field_name: 'erval de baixo', details: null }
    },
    {
      fala: 'Entreguei 1.200 arrobas na ervateira',
      ia: { activity_type: 'colheita', product: 'erva-mate', crop: 'erva-mate', details: [{ key: 'arrobas', value: '1.200' }] },
      esperado: { details: { arrobas: 1200 } }
    }
  ],
  gado_corte: [
    {
      fala: 'Vacinei 30 cabeças contra aftosa',
      ia: {
        activity_type: 'manejo',
        product: 'vacina aftosa',
        crop: 'gado',
        details: [{ key: 'cabecas', value: '30' }]
      },
      esperado: { activity_type: 'manejo', crop: 'gado', details: { cabecas: 30 } }
    },
    {
      fala: 'Pesei os garrotes, deram 320 quilos de média',
      ia: {
        activity_type: 'manejo',
        crop: 'gado',
        details: [
          { key: 'peso_kg', value: '320' },
          { key: 'categoria_animal', value: 'garrote' }
        ]
      },
      esperado: { details: { peso_kg: 320, categoria_animal: 'garrote' } }
    },
    {
      fala: 'Dei vermífugo pras novilhas, cinco litros',
      ia: {
        activity_type: 'manejo',
        product: 'vermífugo',
        quantity: 5,
        unit: 'L',
        crop: 'gado',
        details: [{ key: 'categoria_animal', value: 'novilha' }]
      },
      esperado: { product: 'vermífugo', quantity: 5, details: { categoria_animal: 'novilha' } }
    }
  ]
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('arquivos de configuração', () => {
  it('têm termos e modelos para todas as cadeias', () => {
    for (const cadeia of CADEIAS) {
      expect(glossario.cadeias[cadeia]?.length).toBeGreaterThan(0);
      expect(modelos.cadeias[cadeia]?.campos.length).toBeGreaterThan(0);
    }
  });

  it('o glossário traz os termos pedidos para a região', () => {
    expect(glossario.cadeias.fumo).toEqual(expect.arrayContaining(['estufa', 'desponte', 'integradora']));
    expect(glossario.cadeias.leite).toEqual(expect.arrayContaining(['CCS', 'CBT', 'pré-secado']));
    expect(glossario.cadeias.erva_mate).toEqual(expect.arrayContaining(['barbaquá', 'erval']));
    expect(glossario.cadeias.gado_corte).toEqual(expect.arrayContaining(['GTA', 'brucelose', 'terneiro']));
    expect(glossario.geral).toEqual(expect.arrayContaining(['alqueire', 'quarta', 'arroba']));
  });
});

describe('prompt da transcrição', () => {
  it('fica dentro do limite mesmo com muitos talhões', () => {
    const talhoes = Array.from({ length: 10 }, (_, i) => `Talhão ${i + 1}`);

    for (const cadeias of [[], [...CADEIAS], ['leite' as Cadeia]]) {
      expect(montarPromptDeTranscricao(cadeias, talhoes).length).toBeLessThanOrEqual(
        LIMITE_DO_PROMPT_DE_TRANSCRICAO
      );
    }
  });

  it('põe primeiro os termos das cadeias do produtor', () => {
    const termos = termosDoGlossario(['erva_mate']);

    expect(termos.slice(0, 3)).toEqual(['poda', 'tarefa', 'arroba']);
    expect(montarPromptDeTranscricao(['erva_mate'])).toContain('barbaquá');
  });

  it('não repete termos que aparecem em mais de uma lista', () => {
    const termos = termosDoGlossario(['milho', 'soja']).map((t) => t.toLowerCase());

    expect(new Set(termos).size).toBe(termos.length);
  });

  it('sempre inclui os talhões do produtor', () => {
    expect(montarPromptDeTranscricao(['fumo'], ['Baixada'])).toContain('Talhões da propriedade: Baixada.');
  });

  it('é enviado no parâmetro prompt da transcrição', async () => {
    mocks.transcribe.mockResolvedValue({ text: 'tirei 300 litros' });

    await transcribeBuffer(Buffer.from('audio'), 'a.m4a', ['Talhão 1'], ['leite']);

    const pedido = mocks.transcribe.mock.calls[0][0];
    expect(pedido.language).toBe('pt');
    expect(pedido.prompt).toContain('ordenha');
    expect(pedido.prompt).toContain('Talhão 1');
  });
});

describe('campos extras', () => {
  it('aceita só chaves das cadeias do produtor', () => {
    expect(
      limparDetalhes(
        [
          { key: 'litros_ordenhados', value: '320' },
          { key: 'estufa', value: '2' },
          { key: 'inventado', value: 'x' }
        ],
        ['leite']
      )
    ).toEqual({ litros_ordenhados: 320 });
  });

  it('converte números ditos com vírgula e milhar e descarta vazios', () => {
    expect(
      limparDetalhes(
        [
          { key: 'arrobas', value: '1.200' },
          { key: 'tarefa', value: 'null' }
        ],
        ['erva_mate']
      )
    ).toEqual({ arrobas: 1200 });
    expect(limparDetalhes([{ key: 'peso_kg', value: '320,5' }], ['gado_corte'])).toEqual({ peso_kg: 320.5 });
  });

  it('número por extenso de uma palavra vira algarismo', () => {
    expect(limparDetalhes([{ key: 'tarefa', value: 'três' }], ['erva_mate'])).toEqual({ tarefa: 3 });
    expect(limparDetalhes([{ key: 'tarefa', value: 'Vinte' }], ['erva_mate'])).toEqual({ tarefa: 20 });
    expect(limparDetalhes([{ key: 'tarefa', value: 'do meio' }], ['erva_mate'])).toEqual({ tarefa: 'do meio' });
  });

  it('sem cadeias não há campos extras', () => {
    expect(camposPermitidos([]).size).toBe(0);
    expect(limparDetalhes([{ key: 'litros_ordenhados', value: '320' }], [])).toEqual({});
  });
});

describe.each(CADEIAS)('extração com a cadeia %s', (cadeia) => {
  it('o prompt leva só o modelo desta cadeia', async () => {
    mocks.parse.mockResolvedValue(respostaDaIA([]));

    await extractActivityFromTranscript('fala', { today: TODAY, fields: [], chains: [cadeia] });

    const sistema: string = mocks.parse.mock.calls[0][0].messages[0].content;
    const modelo = sistema.slice(sistema.indexOf('Modelos das cadeias deste produtor:'));

    expect(modelo).toContain(modelos.cadeias[cadeia]!.nome);

    for (const outra of CADEIAS.filter((c) => c !== cadeia)) {
      // Leite e gado têm palavras em comum; o nome do modelo já basta para separar.
      expect(modelo).not.toContain(`${modelos.cadeias[outra]!.nome}. Atividades`);
    }
  });

  it.each(CASOS[cadeia])('"$fala"', async (caso) => {
    mocks.parse.mockResolvedValue(respostaDaIA([item(caso.ia)]));

    const extracao = await extractActivityFromTranscript(caso.fala, {
      today: TODAY,
      fields: [],
      chains: [cadeia]
    });
    const [rascunho] = buildDrafts(extracao, {
      transcript: caso.fala,
      fields: [],
      today: TODAY,
      chains: [cadeia]
    });

    expect(mocks.parse.mock.calls[0][0].messages[1].content).toBe(caso.fala);
    expect(rascunho).toMatchObject(caso.esperado);
  });
});

describe('extração sem cadeia marcada', () => {
  it('avisa no prompt que details fica vazio e não guarda campos extras', async () => {
    mocks.parse.mockResolvedValue(
      respostaDaIA([item({ details: [{ key: 'litros_ordenhados', value: '320' }] })])
    );

    const extracao = await extractActivityFromTranscript('tirei 320 litros', {
      today: TODAY,
      fields: []
    });
    const sistema: string = mocks.parse.mock.calls[0][0].messages[0].content;

    expect(sistema).toContain('nenhuma cadeia marcada');

    const [rascunho] = buildDrafts(extracao, { transcript: 'tirei 320 litros', fields: [], today: TODAY });
    expect(rascunho.details).toBeNull();
  });
});
