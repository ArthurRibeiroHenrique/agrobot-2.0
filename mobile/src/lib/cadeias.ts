// Cadeias produtivas que o produtor marca no perfil da propriedade. As chaves são as mesmas do
// backend (backend/src/config/*.json); lá ficam o glossário e os modelos de extração.
export const CADEIAS = [
  { valor: 'fumo', rotulo: 'Fumo' },
  { valor: 'milho', rotulo: 'Milho' },
  { valor: 'soja', rotulo: 'Soja' },
  { valor: 'leite', rotulo: 'Leite' },
  { valor: 'erva_mate', rotulo: 'Erva-mate' },
  { valor: 'gado_corte', rotulo: 'Gado de corte' }
] as const;

// Nome na tela dos campos extras de cada cadeia. Campo novo no backend sem nome aqui aparece
// com a própria chave, trocando "_" por espaço.
const ROTULOS_DOS_DETALHES: Record<string, string> = {
  estufa: 'Estufa',
  folhas_ou_arrobas: 'Folhas ou arrobas',
  classe: 'Classe do fumo',
  sacas_por_hectare: 'Sacas por hectare',
  area_plantada: 'Área plantada',
  litros_ordenhados: 'Litros ordenhados',
  vacas_em_lactacao: 'Vacas ordenhadas',
  ccs: 'CCS',
  cbt: 'CBT',
  arrobas: 'Arrobas',
  tarefa: 'Tarefa',
  cabecas: 'Cabeças',
  peso_kg: 'Peso (kg)',
  categoria_animal: 'Categoria dos animais'
};

export function rotuloDoDetalhe(chave: string): string {
  const rotulo = ROTULOS_DOS_DETALHES[chave];

  if (rotulo) return rotulo;

  const texto = chave.replace(/_/g, ' ');

  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export type Detalhes = Record<string, string | number>;

// Valores dos campos extras como texto, para o formulário.
export function detalhesParaTexto(detalhes: Detalhes | null | undefined): Record<string, string> {
  const texto: Record<string, string> = {};

  for (const [chave, valor] of Object.entries(detalhes ?? {})) {
    texto[chave] = typeof valor === 'number' ? String(valor).replace('.', ',') : valor;
  }

  return texto;
}

// Do formulário para o registro: número vira número, campo apagado sai. Nada sobrando: null.
export function lerDetalhes(texto: Record<string, string>): Detalhes | null {
  const detalhes: Detalhes = {};

  for (const [chave, valor] of Object.entries(texto)) {
    const limpo = valor.trim();

    if (!limpo) continue;

    const numero = limpo.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');

    detalhes[chave] = /^-?\d+(\.\d+)?$/.test(numero) ? Number(numero) : limpo.slice(0, 100);
  }

  return Object.keys(detalhes).length > 0 ? detalhes : null;
}
