// Cadeias produtivas do produtor, glossário regional e modelos de extração por cadeia.
// Os termos e os campos ficam em arquivos JSON (src/config) para a equipe editar sem mexer
// no código. Aqui só há a leitura, a validação desses arquivos e a montagem dos textos.
import { z } from 'zod';

import glossarioJson from '../config/glossario-regional.json';
import modelosJson from '../config/modelos-por-cadeia.json';

export const CADEIAS = ['fumo', 'milho', 'soja', 'leite', 'erva_mate', 'gado_corte'] as const;

export type Cadeia = (typeof CADEIAS)[number];

const cadeiaSchema = z.enum(CADEIAS);

const glossarioSchema = z.object({
  geral: z.array(z.string().min(1)),
  cadeias: z.record(cadeiaSchema, z.array(z.string().min(1)))
});

const CHAVE_DE_CAMPO = /^[a-z][a-z0-9_]{0,39}$/;

const modelosSchema = z.object({
  cadeias: z.record(
    cadeiaSchema,
    z.object({
      nome: z.string().min(1),
      atividades: z.string().min(1),
      campos: z.array(
        z.object({
          chave: z.string().regex(CHAVE_DE_CAMPO, 'chave em minúsculas, sem acento nem espaço'),
          descricao: z.string().min(1),
          unidade: z.string().optional()
        })
      )
    })
  )
});

// Arquivo editado com erro (cadeia com nome errado, chave com espaço) quebra na subida do
// servidor e nos testes, não no meio de uma gravação.
export const glossario = glossarioSchema.parse(glossarioJson);
export const modelos = modelosSchema.parse(modelosJson);

// O que vier de fora (banco, requisição) e não for cadeia conhecida é ignorado.
export function cadeiasValidas(valores: unknown): Cadeia[] {
  if (!Array.isArray(valores)) return [];

  return CADEIAS.filter((cadeia) => valores.includes(cadeia));
}

// Limite do texto de contexto da transcrição. O gpt-4o-mini-transcribe aceita prompts
// maiores, mas o Whisper corta em 224 tokens; ~800 caracteres em português fica abaixo disso
// e mantém o pedido barato.
export const LIMITE_DO_PROMPT_DE_TRANSCRICAO = 800;

// Termos na ordem de prioridade: as cadeias do produtor, depois os gerais, depois as outras
// cadeias da região (só se sobrar espaço). Sem repetição, ignorando maiúsculas.
export function termosDoGlossario(cadeiasDoProdutor: Cadeia[]): string[] {
  const outras = CADEIAS.filter((cadeia) => !cadeiasDoProdutor.includes(cadeia));
  const listas = [
    ...cadeiasDoProdutor.map((cadeia) => glossario.cadeias[cadeia] ?? []),
    glossario.geral,
    ...outras.map((cadeia) => glossario.cadeias[cadeia] ?? [])
  ];

  const vistos = new Set<string>();
  const termos: string[] = [];

  for (const termo of listas.flat()) {
    const chave = termo.trim().toLowerCase();

    if (!chave || vistos.has(chave)) continue;

    vistos.add(chave);
    termos.push(termo.trim());
  }

  return termos;
}

// Põe termos até o texto final caber no limite.
export function montarPromptDeTranscricao(
  cadeiasDoProdutor: Cadeia[],
  nomesDosTalhoes: string[] = [],
  limite = LIMITE_DO_PROMPT_DE_TRANSCRICAO
): string {
  const inicio = 'Produtor rural brasileiro anotando ou perguntando sobre a roça. Termos comuns: ';
  const talhoes =
    nomesDosTalhoes.length > 0 ? ` Talhões da propriedade: ${nomesDosTalhoes.join(', ')}.` : '';
  // Os talhões do produtor valem mais que termos gerais: entram sempre, antes do corte.
  const espaco = limite - inicio.length - talhoes.length - 1;

  const escolhidos: string[] = [];
  let tamanho = 0;

  for (const termo of termosDoGlossario(cadeiasDoProdutor)) {
    const acrescimo = (escolhidos.length > 0 ? 2 : 0) + termo.length;

    if (tamanho + acrescimo > espaco) break;

    escolhidos.push(termo);
    tamanho += acrescimo;
  }

  return `${inicio}${escolhidos.join(', ')}.${talhoes}`;
}

// Bloco do prompt de extração com os modelos das cadeias do produtor. Vazio sem cadeias.
export function modelosNoPrompt(cadeiasDoProdutor: Cadeia[]): string {
  return cadeiasDoProdutor
    .map((cadeia) => {
      const modelo = modelos.cadeias[cadeia];

      if (!modelo) return '';

      const campos = modelo.campos
        .map((campo) => {
          const unidade = campo.unidade ? ` (unidade: ${campo.unidade})` : '';

          return `  - ${campo.chave}: ${campo.descricao}${unidade}`;
        })
        .join('\n');

      return `${modelo.nome}. Atividades típicas: ${modelo.atividades}.\n  Campos extras:\n${campos}`;
    })
    .filter(Boolean)
    .join('\n');
}

export function camposPermitidos(cadeiasDoProdutor: Cadeia[]): Set<string> {
  return new Set(
    cadeiasDoProdutor.flatMap((cadeia) =>
      (modelos.cadeias[cadeia]?.campos ?? []).map((campo) => campo.chave)
    )
  );
}

export type Detalhes = Record<string, string | number>;

const MAXIMO_DE_DETALHES = 12;

// Números de uma palavra que a IA às vezes devolve por extenso ("tarefa três").
const NUMEROS_POR_EXTENSO: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7,
  oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14,
  quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30,
  quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100
};

function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

// "1.200" e "1,5" viram número, "três" vira 3; o resto fica como texto curto.
function valorDoDetalhe(valor: string): string | number | null {
  const texto = valor.trim();

  if (!texto || /^(null|nenhum|nao informado|não informado)$/i.test(texto)) return null;

  const porExtenso = NUMEROS_POR_EXTENSO[semAcento(texto)];

  if (porExtenso !== undefined) return porExtenso;

  const numero = texto.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');

  if (/^-?\d+(\.\d+)?$/.test(numero)) return Number(numero);

  return texto.slice(0, 100);
}

// Fica só o que é campo de uma cadeia do produtor: a IA às vezes inventa chaves.
export function limparDetalhes(
  itens: { key: string; value: string }[] | null | undefined,
  cadeiasDoProdutor: Cadeia[]
): Detalhes {
  const permitidos = camposPermitidos(cadeiasDoProdutor);
  const detalhes: Detalhes = {};

  for (const item of itens ?? []) {
    const chave = item.key?.trim().toLowerCase();

    if (!chave || !permitidos.has(chave) || chave in detalhes) continue;

    const valor = valorDoDetalhe(String(item.value ?? ''));

    if (valor === null) continue;

    detalhes[chave] = valor;

    if (Object.keys(detalhes).length >= MAXIMO_DE_DETALHES) break;
  }

  return detalhes;
}
