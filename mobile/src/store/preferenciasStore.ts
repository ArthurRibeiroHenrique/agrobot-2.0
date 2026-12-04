import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { HORA_PADRAO_DOS_LEMBRETES } from '../lib/lembretes';

// Preferências do aparelho (tela Configurações). Ficam só no celular, não vão ao servidor.
type PreferenciasState = {
  // Lê o rascunho em voz alta assim que ele aparece. Desligado por padrão.
  lerRascunhoAutomatico: boolean;
  setLerRascunhoAutomatico: (valor: boolean) => void;
  // Hora do dia em que os lembretes tocam (padrão 7h, antes de sair para a roça).
  horaDosLembretes: number;
  setHoraDosLembretes: (hora: number) => void;
};

export const usePreferenciasStore = create<PreferenciasState>()(
  persist(
    (set) => ({
      lerRascunhoAutomatico: false,
      setLerRascunhoAutomatico: (valor) => set({ lerRascunhoAutomatico: valor }),
      horaDosLembretes: HORA_PADRAO_DOS_LEMBRETES,
      setHoraDosLembretes: (hora) => set({ horaDosLembretes: hora })
    }),
    {
      name: 'agrobot-preferencias',
      storage: createJSONStorage(() => AsyncStorage)
    }
  )
);
