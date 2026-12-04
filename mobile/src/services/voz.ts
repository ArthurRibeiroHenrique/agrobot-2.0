import { getAvailableVoicesAsync, isSpeakingAsync, speak, stop, type Voice } from 'expo-speech';

// Leitura em voz alta com a síntese de voz do próprio celular: funciona sem internet e nada
// passa pelo servidor.

const IDIOMA = 'pt-BR';

export type ResultadoDaVoz = 'ok' | 'sem_voz_pt_br';

// Voz em português do Brasil instalada no aparelho, se houver.
async function vozPtBr(): Promise<Voice | 'desconhecida' | null> {
  try {
    const vozes = await getAvailableVoicesAsync();

    // Alguns Android só devolvem a lista depois da primeira fala: sem lista, tenta assim mesmo.
    if (vozes.length === 0) return 'desconhecida';

    return (
      vozes.find((voz) => voz.language.replace('_', '-').toLowerCase() === 'pt-br') ?? null
    );
  } catch {
    return 'desconhecida';
  }
}

type Opcoes = {
  onFim?: () => void;
  // A voz falhou no meio (ex.: motor de voz sem português).
  onErro?: () => void;
};

export async function lerEmVozAlta(texto: string, opcoes: Opcoes = {}): Promise<ResultadoDaVoz> {
  const voz = await vozPtBr();

  if (voz === null) return 'sem_voz_pt_br';

  stop();
  speak(texto, {
    language: IDIOMA,
    ...(voz !== 'desconhecida' ? { voice: voz.identifier } : {}),
    // Um pouco mais devagar que o normal, para entender bem no campo.
    rate: 0.9,
    onDone: opcoes.onFim,
    onStopped: opcoes.onFim,
    onError: () => {
      opcoes.onFim?.();
      opcoes.onErro?.();
    }
  });

  return 'ok';
}

export function pararLeitura(): void {
  stop();
}

export async function estaLendo(): Promise<boolean> {
  return isSpeakingAsync().catch(() => false);
}

export const AVISO_SEM_VOZ =
  'Este celular não tem a voz em português do Brasil. Para ouvir o rascunho, instale a voz em Configurações do celular > Idioma > Saída de texto para fala.';
