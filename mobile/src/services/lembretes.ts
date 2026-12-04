import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler
} from 'expo-notifications';
import { Platform } from 'react-native';

import {
  HORA_PADRAO_DOS_LEMBRETES,
  momentoDoLembrete,
  type Lembrete,
  type TipoDeLembrete
} from '../lib/lembretes';

// Notificações locais: agendadas no próprio celular, chegam mesmo sem internet e sem servidor.
// As datas vêm das regras fixas de lib/lembretes.ts.

const ORIGEM = 'agrobot-lembrete';
// Avisos agendados pelas versões até a 1.0.13 (só carência), para cancelar na troca.
const TIPO_ANTIGO = 'carencia';
// O Android limita os alarmes por app: só os mais próximos são agendados.
const MAXIMO_AGENDADOS = 60;

type Canal = { id: string; nome: string; descricao: string };

// O id "carencia" é o mesmo das versões antigas: quem já liberou o aviso não perde a escolha.
const CANAL_LAVOURA: Canal = {
  id: 'carencia',
  nome: 'Carência liberada',
  descricao: 'Avisa no dia em que o talhão pode ser colhido depois de uma aplicação.'
};

const CANAL_REBANHO: Canal = {
  id: 'rebanho',
  nome: 'Rebanho',
  descricao: 'Avisa a próxima dose e o fim da carência dos animais.'
};

function canalDo(tipo: TipoDeLembrete): Canal {
  return tipo === 'carencia_lavoura' ? CANAL_LAVOURA : CANAL_REBANHO;
}

// Com o app aberto, o aviso também aparece.
setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  })
});

async function prepararCanais() {
  if (Platform.OS !== 'android') return;

  for (const canal of [CANAL_LAVOURA, CANAL_REBANHO]) {
    await setNotificationChannelAsync(canal.id, {
      name: canal.nome,
      description: canal.descricao,
      importance: AndroidImportance.HIGH
    });
  }
}

export async function avisosPermitidos(): Promise<boolean> {
  return (await getPermissionsAsync()).granted;
}

// Pede só quando o produtor toca no botão, depois de ler para que serve.
export async function pedirPermissaoDeAvisos(): Promise<boolean> {
  await prepararCanais();

  const atual = await getPermissionsAsync();

  if (atual.granted) return true;
  if (!atual.canAskAgain) return false;

  return (await requestPermissionsAsync()).granted;
}

async function cancelarLembretes() {
  const agendados = await getAllScheduledNotificationsAsync();

  await Promise.all(
    agendados
      .filter((aviso) => {
        const dados = aviso.content.data as Record<string, unknown> | undefined;

        return dados?.origem === ORIGEM || dados?.tipo === TIPO_ANTIGO;
      })
      .map((aviso) => cancelScheduledNotificationAsync(aviso.identifier))
  );
}

// Refaz todos os lembretes a partir da lista atual: evento corrigido ou apagado não deixa
// aviso velho para trás. Sem permissão, não agenda nada (a lista na tela continua valendo).
export async function agendarLembretes(
  lembretes: Lembrete[],
  hora = HORA_PADRAO_DOS_LEMBRETES
): Promise<void> {
  if (!(await avisosPermitidos())) return;

  await prepararCanais();
  await cancelarLembretes();

  const agora = Date.now();
  const futuros = lembretes
    .map((lembrete) => ({ lembrete, quando: momentoDoLembrete(lembrete.data, hora) }))
    .filter(({ quando }) => quando.getTime() > agora)
    .sort((a, b) => a.quando.getTime() - b.quando.getTime())
    .slice(0, MAXIMO_AGENDADOS);

  for (const { lembrete, quando } of futuros) {
    await scheduleNotificationAsync({
      identifier: lembrete.id,
      content: {
        title: lembrete.titulo,
        body: lembrete.texto,
        data: { origem: ORIGEM, tipo: lembrete.tipo, referencia: lembrete.referencia }
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: quando,
        channelId: canalDo(lembrete.tipo).id
      }
    });
  }
}

// Ao sair ou excluir a conta: os lembretes são da roça dessa pessoa.
export async function limparLembretes(): Promise<void> {
  await cancelarLembretes().catch(() => {});
}
