import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Preferências do aparelho (tela Configurações). Ficam só no celular, não vão ao servidor.
type PreferenciasState = {
  // Lê o rascunho em voz alta assim que ele aparece. Desligado por padrão.
  lerRascunhoAutomatico: boolean;
  setLerRascunhoAutomatico: (valor: boolean) => void;
};

export const usePreferenciasStore = create<PreferenciasState>()(
  persist(
    (set) => ({
      lerRascunhoAutomatico: false,
      setLerRascunhoAutomatico: (valor) => set({ lerRascunhoAutomatico: valor })
    }),
    {
      name: 'agrobot-preferencias',
      storage: createJSONStorage(() => AsyncStorage)
    }
  )
);
