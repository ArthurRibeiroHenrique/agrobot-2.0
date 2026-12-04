import { describe, expect, it } from 'vitest';

import {
  dataValida,
  diasEntre,
  fimDaCarenciaAnimal,
  lembretesDaCarencia,
  lembretesDoEventoSanitario,
  momentoDoLembrete,
  prazoDoLembrete,
  proximosLembretes,
  somarDias,
  type Lembrete
} from '../src/lib/lembretes';

describe('somarDias', () => {
  it('no mesmo mês', () => {
    expect(somarDias('2026-12-04', 10)).toBe('2026-12-14');
  });

  it('vira o mês, inclusive fevereiro', () => {
    expect(somarDias('2026-11-25', 10)).toBe('2026-12-05');
    expect(somarDias('2027-02-20', 10)).toBe('2027-03-02');
    // 2028 é bissexto.
    expect(somarDias('2028-02-20', 10)).toBe('2028-03-01');
  });

  it('vira o ano', () => {
    expect(somarDias('2026-12-25', 10)).toBe('2027-01-04');
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(somarDias('2026-06-01', 365)).toBe('2027-06-01');
  });

  it('zero dias é o mesmo dia', () => {
    expect(somarDias('2026-12-04', 0)).toBe('2026-12-04');
  });
});

describe('datas auxiliares', () => {
  it('diasEntre atravessando o ano', () => {
    expect(diasEntre('2026-12-30', '2027-01-02')).toBe(3);
  });

  it('dataValida recusa datas impossíveis', () => {
    expect(dataValida('2026-02-30')).toBe(false);
    expect(dataValida('04/12/2026')).toBe(false);
    expect(dataValida(null)).toBe(false);
    expect(dataValida('2026-12-04')).toBe(true);
  });

  it('momentoDoLembrete usa a hora escolhida no dia local', () => {
    const momento = momentoDoLembrete('2027-01-01', 6);

    expect(momento.getFullYear()).toBe(2027);
    expect(momento.getMonth()).toBe(0);
    expect(momento.getDate()).toBe(1);
    expect(momento.getHours()).toBe(6);
    expect(momentoDoLembrete('2027-01-01').getHours()).toBe(7);
  });

  it('prazoDoLembrete', () => {
    expect(prazoDoLembrete('2026-12-04', '2026-12-04')).toBe('Hoje');
    expect(prazoDoLembrete('2026-12-05', '2026-12-04')).toBe('Amanhã');
    expect(prazoDoLembrete('2027-01-03', '2026-12-31')).toBe('Em 3 dias');
  });
});

function lembrete(id: string, data: string): Lembrete {
  return { id, tipo: 'carencia_lavoura', data, titulo: id, texto: '', referencia: null };
}

describe('proximosLembretes', () => {
  it('mostra de hoje até 30 dias, em ordem, atravessando o ano', () => {
    const lista = [
      lembrete('depois', '2027-01-31'),
      lembrete('ontem', '2026-12-19'),
      lembrete('limite', '2027-01-19'),
      lembrete('hoje', '2026-12-20'),
      lembrete('virada', '2027-01-01')
    ];

    expect(proximosLembretes(lista, '2026-12-20').map((l) => l.id)).toEqual([
      'hoje',
      'virada',
      'limite'
    ]);
  });

  it('ignora data inválida', () => {
    expect(proximosLembretes([lembrete('x', 'amanhã')], '2026-12-20')).toEqual([]);
  });
});

describe('lembretesDaCarencia', () => {
  it('usa a data de liberação que vem da regra de carência e só das aplicações em carência', () => {
    const lembretes = lembretesDaCarencia([
      {
        activity_id: 'a1',
        estado: 'em_carencia',
        liberaEm: '2027-01-03',
        product: 'Fungicida X',
        field_name: 'Talhão 2',
        applied_at: '2026-12-04'
      },
      {
        activity_id: 'a2',
        estado: 'liberado',
        liberaEm: '2026-12-01',
        product: null,
        field_name: null,
        applied_at: '2026-11-01'
      },
      { activity_id: 'a3', estado: 'sem_carencia', product: null, field_name: null, applied_at: '2026-12-01' }
    ]);

    expect(lembretes).toEqual([
      {
        id: 'carencia-a1',
        tipo: 'carencia_lavoura',
        data: '2027-01-03',
        titulo: 'Talhão 2: carência terminou',
        texto: 'Acabou hoje a carência do Fungicida X aplicado em 04/12/2026. Já pode colher.',
        referencia: 'a1'
      }
    ]);
  });
});

describe('lembretesDoEventoSanitario (pronto para a ficha do animal)', () => {
  const base = {
    id: 'e1',
    numero_brinco: '1234',
    tipo: 'medicamento' as const,
    descricao: 'Antibiótico',
    data_aplicacao: '2026-12-25',
    carencia_dias: null,
    proxima_dose_em: null
  };

  it('fim da carência = aplicação + dias da bula, virando o ano', () => {
    expect(fimDaCarenciaAnimal('2026-12-25', 10)).toBe('2027-01-04');

    const [fim] = lembretesDoEventoSanitario({ ...base, carencia_dias: 10 });

    expect(fim).toMatchObject({ tipo: 'fim_carencia_animal', data: '2027-01-04' });
    expect(fim.texto).toContain('brinco 1234');
  });

  it('próxima dose na data informada', () => {
    const lembretes = lembretesDoEventoSanitario({
      ...base,
      tipo: 'vacina',
      descricao: 'Brucelose',
      proxima_dose_em: '2027-06-25'
    });

    expect(lembretes).toEqual([
      expect.objectContaining({ id: 'dose-e1', tipo: 'proxima_dose', data: '2027-06-25' })
    ]);
  });

  it('sem carência, carência zero ou dose antes da aplicação: nenhum lembrete', () => {
    expect(lembretesDoEventoSanitario(base)).toEqual([]);
    expect(lembretesDoEventoSanitario({ ...base, carencia_dias: 0 })).toEqual([]);
    expect(lembretesDoEventoSanitario({ ...base, proxima_dose_em: '2026-12-01' })).toEqual([]);
  });
});
