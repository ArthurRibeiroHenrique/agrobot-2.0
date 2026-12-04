import { describe, expect, it } from 'vitest';

import {
  dataFalada,
  dinheiroFalado,
  fraseDoRascunho,
  quantidadeFalada
} from '../src/lib/fraseDoRascunho';

const HOJE = '2026-12-04';

describe('fraseDoRascunho', () => {
  it('lê o exemplo completo', () => {
    expect(
      fraseDoRascunho(
        [
          {
            tipo: 'aplicacao',
            produto: 'glifosato',
            quantidade: 2,
            unidade: 'L',
            talhao: 'Talhão 3',
            data: HOJE
          }
        ],
        HOJE
      )
    ).toBe('Aplicação de 2 litros de glifosato no Talhão 3, hoje, 4 de dezembro. Está certo?');
  });

  it('sem quantidade, sem talhão e sem data', () => {
    expect(fraseDoRascunho([{ tipo: 'aplicacao', produto: 'fungicida' }], HOJE)).toBe(
      'Aplicação de fungicida. Está certo?'
    );
  });

  it('sem produto', () => {
    expect(
      fraseDoRascunho(
        [{ tipo: 'colheita', quantidade: 120, unidade: 'sc', talhao: 'Baixada', data: '2026-12-03' }],
        HOJE
      )
    ).toBe('Colheita de 120 sacos no talhão Baixada, ontem, 3 de dezembro. Está certo?');
  });

  it('sem tipo usa "Registro" e lê o que tem', () => {
    expect(fraseDoRascunho([{ produto: 'ureia', tipo: null }], HOJE)).toBe(
      'Registro de ureia. Está certo?'
    );
  });

  it('inclui custo e carência', () => {
    expect(
      fraseDoRascunho(
        [
          {
            tipo: 'aplicacao',
            produto: 'inseticida',
            quantidade: 1,
            unidade: 'L',
            data: '2026-11-20',
            custo: 150.5,
            carenciaDias: 30
          }
        ],
        HOJE
      )
    ).toBe(
      'Aplicação de 1 litro de inseticida, em 20 de novembro, custo de 150 reais e 50 centavos, carência de 30 dias. Está certo?'
    );
  });

  it('gasto só com valor', () => {
    expect(fraseDoRascunho([{ tipo: 'custo', custo: 300 }], HOJE)).toBe(
      'Gasto, custo de 300 reais. Está certo?'
    );
  });

  it('rascunho vazio pede para conferir na tela', () => {
    expect(fraseDoRascunho([{ tipo: 'outro' }], HOJE)).toBe(
      'Não entendi o que foi feito. Confira os campos na tela.'
    );
    expect(fraseDoRascunho([], HOJE)).toBe('Não entendi o que foi feito. Confira os campos na tela.');
  });

  it('ignora textos em branco', () => {
    expect(fraseDoRascunho([{ tipo: 'plantio', produto: '  ', talhao: '', quantidade: null }], HOJE)).toBe(
      'Plantio. Está certo?'
    );
  });

  it('vários registros', () => {
    expect(
      fraseDoRascunho(
        [
          { tipo: 'aplicacao', produto: 'glifosato', talhao: 'Talhão 1', data: HOJE },
          { tipo: 'outro' }
        ],
        HOJE
      )
    ).toBe(
      'Registro 1: Aplicação de glifosato no Talhão 1, hoje, 4 de dezembro. Registro 2: sem dados, confira na tela. Estão certos?'
    );
  });
});

describe('partes da frase', () => {
  it('quantidade com vírgula, singular e unidade desconhecida', () => {
    expect(quantidadeFalada(2.5, 'kg')).toBe('2,5 quilos');
    expect(quantidadeFalada(1, 'sc')).toBe('1 saco');
    expect(quantidadeFalada(3, 'caixas')).toBe('3 caixas');
    expect(quantidadeFalada(3, null)).toBe('3');
  });

  it('dinheiro', () => {
    expect(dinheiroFalado(1)).toBe('1 real');
    expect(dinheiroFalado(0.5)).toBe('50 centavos');
    expect(dinheiroFalado(1200)).toBe('1200 reais');
  });

  it('datas: hoje, anteontem, virada de ano e data inválida', () => {
    expect(dataFalada('2026-12-02', HOJE)).toBe('anteontem, 2 de dezembro');
    expect(dataFalada('2025-12-31', '2026-01-01')).toBe('ontem, 31 de dezembro de 2025');
    expect(dataFalada('2026-13-01', HOJE)).toBeNull();
    expect(dataFalada('04/12/2026', HOJE)).toBeNull();
  });
});
