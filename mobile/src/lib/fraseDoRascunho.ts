// Frase lida em voz alta na tela do rascunho, como "Aplicação de 2 litros de glifosato no
// talhão 3, hoje, 4 de dezembro. Está certo?". Montada só a partir dos campos do formulário,
// nunca do texto livre da IA. Função pura: sem React Native, para poder ser testada.

export type CamposDaFrase = {
  tipo?: string | null;
  produto?: string | null;
  quantidade?: number | null;
  unidade?: string | null;
  talhao?: string | null;
  // AAAA-MM-DD
  data?: string | null;
  custo?: number | null;
  carenciaDias?: number | null;
};

const NOME_DO_TIPO: Record<string, string> = {
  plantio: 'Plantio',
  aplicacao: 'Aplicação',
  adubacao: 'Adubação',
  irrigacao: 'Irrigação',
  colheita: 'Colheita',
  manejo: 'Manejo',
  custo: 'Gasto',
  outro: 'Registro'
};

// Unidade como se fala: [singular, plural].
const UNIDADE_FALADA: Record<string, [string, string]> = {
  l: ['litro', 'litros'],
  ml: ['mililitro', 'mililitros'],
  kg: ['quilo', 'quilos'],
  g: ['grama', 'gramas'],
  t: ['tonelada', 'toneladas'],
  sc: ['saco', 'sacos'],
  ha: ['hectare', 'hectares'],
  un: ['unidade', 'unidades'],
  arroba: ['arroba', 'arrobas'],
  '@': ['arroba', 'arrobas']
};

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro'
];

function texto(valor: string | null | undefined): string | null {
  const limpo = valor?.trim();

  return limpo ? limpo : null;
}

// 2.5 vira "2,5", que a voz lê "dois vírgula cinco".
export function numeroFalado(numero: number): string {
  const arredondado = Math.round(numero * 1000) / 1000;

  return String(arredondado).replace('.', ',');
}

export function quantidadeFalada(quantidade: number, unidade: string | null | undefined): string {
  const nome = texto(unidade);
  const formas = nome ? UNIDADE_FALADA[nome.toLowerCase()] : undefined;
  const numero = numeroFalado(quantidade);

  if (!nome) return numero;
  if (!formas) return `${numero} ${nome}`;

  return `${numero} ${quantidade === 1 ? formas[0] : formas[1]}`;
}

export function dinheiroFalado(valor: number): string {
  const centavosTotais = Math.round(valor * 100);
  const reais = Math.floor(centavosTotais / 100);
  const centavos = centavosTotais % 100;

  const parteReais = reais === 1 ? '1 real' : `${reais} reais`;

  if (centavos === 0) return parteReais;

  const parteCentavos = centavos === 1 ? '1 centavo' : `${centavos} centavos`;

  return reais === 0 ? parteCentavos : `${parteReais} e ${parteCentavos}`;
}

function diasEntre(de: string, ate: string): number {
  return Math.round(
    (Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000
  );
}

// "hoje, 4 de dezembro", "ontem, 3 de dezembro", "28 de novembro" ou "28 de novembro de 2025".
export function dataFalada(data: string, hoje: string): string | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);

  if (!partes) return null;

  const [, ano, mes, dia] = partes;
  const nomeDoMes = MESES[Number(mes) - 1];

  if (!nomeDoMes) return null;

  const outroAno = ano !== hoje.slice(0, 4);
  const diaEMes = `${Number(dia)} de ${nomeDoMes}${outroAno ? ` de ${ano}` : ''}`;
  const diferenca = diasEntre(data, hoje);

  if (diferenca === 0) return `hoje, ${diaEMes}`;
  if (diferenca === 1) return `ontem, ${diaEMes}`;
  if (diferenca === 2) return `anteontem, ${diaEMes}`;

  return `em ${diaEMes}`;
}

// "Talhão 3" fica "no Talhão 3"; "Baixada" fica "no talhão Baixada".
function talhaoFalado(talhao: string): string {
  return /^talh[aã]o\b/i.test(talhao) ? `no ${talhao}` : `no talhão ${talhao}`;
}

// Só a descrição do registro, sem a pergunta final.
export function descricaoDoRascunho(campos: CamposDaFrase, hoje: string): string | null {
  const produto = texto(campos.produto);
  const talhao = texto(campos.talhao);
  const tipo = texto(campos.tipo);
  const temQuantidade = typeof campos.quantidade === 'number' && campos.quantidade > 0;
  const temCusto = typeof campos.custo === 'number' && campos.custo > 0;
  const temCarencia = typeof campos.carenciaDias === 'number' && campos.carenciaDias >= 0;
  const data = campos.data ? dataFalada(campos.data, hoje) : null;

  // Sem nada que diga o que foi feito, não há o que ler.
  if (!produto && !talhao && !temQuantidade && !temCusto && (!tipo || tipo === 'outro')) {
    return null;
  }

  let frase = NOME_DO_TIPO[tipo ?? ''] ?? 'Registro';

  if (temQuantidade) frase += ` de ${quantidadeFalada(campos.quantidade as number, campos.unidade)}`;
  if (produto) frase += ` de ${produto}`;
  if (talhao) frase += ` ${talhaoFalado(talhao)}`;

  const extras: string[] = [];

  if (data) extras.push(data);
  if (temCusto) extras.push(`custo de ${dinheiroFalado(campos.custo as number)}`);
  if (temCarencia) {
    extras.push(
      `carência de ${campos.carenciaDias} ${campos.carenciaDias === 1 ? 'dia' : 'dias'}`
    );
  }

  return extras.length > 0 ? `${frase}, ${extras.join(', ')}.` : `${frase}.`;
}

// Frase completa da tela do rascunho, para um ou vários registros.
export function fraseDoRascunho(registros: CamposDaFrase[], hoje: string): string {
  const descricoes = registros.map((campos) => descricaoDoRascunho(campos, hoje));

  if (descricoes.length === 0 || descricoes.every((descricao) => descricao === null)) {
    return 'Não entendi o que foi feito. Confira os campos na tela.';
  }

  if (descricoes.length === 1) return `${descricoes[0]} Está certo?`;

  const partes = descricoes.map(
    (descricao, indice) =>
      `Registro ${indice + 1}: ${descricao ?? 'sem dados, confira na tela.'}`
  );

  return `${partes.join(' ')} Estão certos?`;
}
