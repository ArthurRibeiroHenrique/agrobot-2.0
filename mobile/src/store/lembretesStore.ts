import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Lembrete } from '../lib/lembretes';

// Última lista de lembretes calculada, guardada no celular: a tela "Próximos lembretes" funciona
// sem internet e os avisos podem ser refeitos ao abrir o app.
type LembretesState = {
  userId: string | null;
  lembretes: Lembrete[];
  atualizadoEm: string | null;
  guardar: (userId: string, lembretes: Lembrete[]) => void;
  limpar: () => void;
};

export const useLembretesStore = create<LembretesState>()(
  persist(
    (set) => ({
      userId: null,
      lembretes: [],
      atualizadoEm: null,
      guardar: (userId, lembretes) =>
        set({ userId, lembretes, atualizadoEm: new Date().toISOString() }),
      limpar: () => set({ userId: null, lembretes: [], atualizadoEm: null })
    }),
    {
      name: 'agrobot-lembretes',
      storage: createJSONStorage(() => AsyncStorage)
    }
  )
);
