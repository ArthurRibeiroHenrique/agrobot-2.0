import { useEffect, useMemo } from 'react';

import { lembretesDaCarencia, type Lembrete } from '../lib/lembretes';
import { agendarLembretes } from '../services/lembretes';
import { useAuthStore } from '../store/authStore';
import { useLembretesStore } from '../store/lembretesStore';
import { usePreferenciasStore } from '../store/preferenciasStore';
import { useAlertas } from './useCarencia';

const NENHUM: Lembrete[] = [];

// Lembretes do usuário logado: os calculados agora ou, sem internet, os guardados no celular.
export function useListaDeLembretes(): { lembretes: Lembrete[]; atualizadoEm: string | null } {
  const userId = useAuthStore((state) => state.session?.user.id ?? null);
  const guardados = useLembretesStore((state) => state.lembretes);
  const dono = useLembretesStore((state) => state.userId);
  const atualizadoEm = useLembretesStore((state) => state.atualizadoEm);

  return {
    lembretes: userId && dono === userId ? guardados : NENHUM,
    atualizadoEm: userId && dono === userId ? atualizadoEm : null
  };
}

// Chamado na área logada (ao abrir o app): recalcula os lembretes quando a lista de alertas
// muda (registro criado, editado ou apagado) e refaz os avisos do celular, inclusive quando
// muda a hora escolhida. Devolve quantos alertas pedem atenção (o número na aba).
export function useLembretes() {
  const { data } = useAlertas();
  const userId = useAuthStore((state) => state.session?.user.id ?? null);
  const guardar = useLembretesStore((state) => state.guardar);
  const hora = usePreferenciasStore((state) => state.horaDosLembretes);
  const { lembretes } = useListaDeLembretes();

  // Rebanho (ficha do animal, item 5) entra aqui quando existir.
  const calculados = useMemo(() => (data ? lembretesDaCarencia(data) : null), [data]);

  useEffect(() => {
    if (calculados && userId) guardar(userId, calculados);
  }, [calculados, userId, guardar]);

  // Sem internet, `data` não chega: os avisos são refeitos com a lista guardada.
  useEffect(() => {
    void agendarLembretes(lembretes, hora).catch(() => {});
  }, [lembretes, hora]);

  return (data ?? []).filter(
    (alerta) => alerta.estado === 'em_carencia' || alerta.estado === 'sem_carencia'
  ).length;
}
