// Lembretes do celular: datas calculadas por regra fixa, sem IA e sem servidor.
// Funções puras (sem React Native) para poderem ser testadas.
//
// - Carência dos defensivos: a data de liberação vem pronta da regra que já existe no backend
//   (backend/src/rules/carencia.ts, data da aplicação + dias da bula). Aqui não há outra regra.
// - Rebanho (vacina, vermífugo, medicamento): fica pronto para a ficha do animal (item 5,
//   no backlog). Próxima dose na data informada; fim da carência = aplicação + dias da bula.

export type TipoDeLembrete = 'carencia_lavoura' | 'proxima_dose' | 'fim_carencia_animal';

export type Lembrete = {
  // Identificador estável: o mesmo evento gera sempre o mesmo lembrete (sem duplicar avisos).
  id: string;
  tipo: TipoDeLembrete;
  // Dia do lembrete, AAAA-MM-DD, no calendário do produtor.
  data: string;
  titulo: string;
  texto: string;
  // Registro de origem, para abrir ao tocar (ex.: a aplicação no diário).
  referencia: string | null;
};

export const HORA_PADRAO_DOS_LEMBRETES = 7;
export const DIAS_DA_LISTA = 30;

const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

export function dataValida(data: string | null | undefined): data is string {
  if (!data || !DATA.test(data)) return false;

  const convertida = new Date(`${data}T00:00:00Z`);

  return !Number.isNaN(convertida.getTime()) && convertida.toISOString().startsWith(data);
}

// Em UTC, para o horário de verão ou o fuso não escorregarem um dia. Cobre virada de mês e ano.
export function somarDias(data: string, dias: number): string {
  const base = new Date(`${data}T00:00:00Z`);

  base.setUTCDate(base.getUTCDate() + dias);

  return base.toISOString().slice(0, 10);
}

export function diasEntre(de: string, ate: string): number {
  return Math.round(
    (Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000
  );
}

// 20/12/2026
function dataCurta(data: string): string {
  const [ano, mes, dia] = data.split('-');

  return `${dia}/${mes}/${ano}`;
}

// Momento do aviso: a hora escolhida (padrão 7h) do dia do lembrete, no fuso do celular.
export function momentoDoLembrete(data: string, hora = HORA_PADRAO_DOS_LEMBRETES): Date {
  const [ano, mes, dia] = data.split('-').map(Number);

  return new Date(ano, mes - 1, dia, hora, 0, 0, 0);
}

// Lembretes de hoje em diante, até `dias` à frente, do mais próximo para o mais distante.
export function proximosLembretes(
  lembretes: Lembrete[],
  hoje: string,
  dias = DIAS_DA_LISTA
): Lembrete[] {
  const limite = somarDias(hoje, dias);

  return lembretes
    .filter((lembrete) => dataValida(lembrete.data) && lembrete.data >= hoje && lembrete.data <= limite)
    .sort((a, b) => a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo));
}

// "Hoje", "Amanhã" ou "Em 5 dias".
export function prazoDoLembrete(data: string, hoje: string): string {
  const dias = diasEntre(hoje, data);

  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'Amanhã';

  return `Em ${dias} dias`;
}

export type CarenciaParaLembrete = {
  activity_id: string;
  estado: string;
  liberaEm?: string;
  product: string | null;
  field_name: string | null;
  applied_at: string;
};

// Um lembrete por aplicação ainda em carência, no dia em que libera a colheita.
export function lembretesDaCarencia(alertas: CarenciaParaLembrete[]): Lembrete[] {
  return alertas
    .filter((alerta) => alerta.estado === 'em_carencia' && dataValida(alerta.liberaEm))
    .map((alerta) => {
      const talhao = alerta.field_name || 'Talhão';
      const produto = alerta.product ? ` do ${alerta.product}` : '';

      return {
        id: `carencia-${alerta.activity_id}`,
        tipo: 'carencia_lavoura',
        data: alerta.liberaEm as string,
        titulo: `${talhao}: carência terminou`,
        texto: `Acabou hoje a carência${produto} aplicado em ${dataCurta(alerta.applied_at.slice(0, 10))}. Já pode colher.`,
        referencia: alerta.activity_id
      };
    });
}

// Evento sanitário de um animal, como virá da ficha do animal (item 5).
export type EventoSanitarioParaLembrete = {
  id: string;
  numero_brinco: string;
  tipo: 'vacina' | 'vermifugo' | 'medicamento' | 'outro';
  descricao: string;
  data_aplicacao: string;
  // Dias da bula, informados pelo produtor. Nunca estimados.
  carencia_dias: number | null;
  proxima_dose_em: string | null;
};

export function fimDaCarenciaAnimal(dataAplicacao: string, carenciaDias: number): string {
  return somarDias(dataAplicacao, carenciaDias);
}

// Próxima dose (se informada) e fim da carência (se a bula tiver carência maior que zero).
export function lembretesDoEventoSanitario(evento: EventoSanitarioParaLembrete): Lembrete[] {
  const lembretes: Lembrete[] = [];
  const animal = `brinco ${evento.numero_brinco}`;

  if (dataValida(evento.proxima_dose_em) && evento.proxima_dose_em > evento.data_aplicacao) {
    lembretes.push({
      id: `dose-${evento.id}`,
      tipo: 'proxima_dose',
      data: evento.proxima_dose_em,
      titulo: `Próxima dose: ${evento.descricao}`,
      texto: `Hoje é o dia da próxima dose de ${evento.descricao} do animal ${animal}.`,
      referencia: evento.id
    });
  }

  if (
    dataValida(evento.data_aplicacao) &&
    typeof evento.carencia_dias === 'number' &&
    Number.isInteger(evento.carencia_dias) &&
    evento.carencia_dias > 0 &&
    evento.carencia_dias <= 365
  ) {
    lembretes.push({
      id: `carencia-animal-${evento.id}`,
      tipo: 'fim_carencia_animal',
      data: fimDaCarenciaAnimal(evento.data_aplicacao, evento.carencia_dias),
      titulo: `Carência terminou: ${animal}`,
      texto: `O leite e o abate do animal ${animal} estão liberados a partir de hoje (carência de ${evento.descricao}).`,
      referencia: evento.id
    });
  }

  return lembretes;
}
