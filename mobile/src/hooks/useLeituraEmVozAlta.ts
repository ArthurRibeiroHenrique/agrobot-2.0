import { useCallback, useEffect, useRef, useState } from 'react';

import { AVISO_SEM_VOZ, lerEmVozAlta, pararLeitura } from '../services/voz';

// Controle do botão "Ouvir": tocar lê, tocar de novo para. Sair da tela também para.
export function useLeituraEmVozAlta() {
  const [lendo, setLendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;

    return () => {
      montado.current = false;
      pararLeitura();
    };
  }, []);

  const parar = useCallback(() => {
    pararLeitura();
    setLendo(false);
  }, []);

  const ler = useCallback(async (texto: string) => {
    setAviso(null);
    setLendo(true);

    const resultado = await lerEmVozAlta(texto, {
      onFim: () => {
        if (montado.current) setLendo(false);
      },
      onErro: () => {
        if (montado.current) setAviso(AVISO_SEM_VOZ);
      }
    }).catch(() => 'sem_voz_pt_br' as const);

    if (resultado === 'sem_voz_pt_br' && montado.current) {
      setLendo(false);
      setAviso(AVISO_SEM_VOZ);
    }
  }, []);

  const alternar = useCallback(
    (texto: string) => {
      if (lendo) parar();
      else void ler(texto);
    },
    [lendo, ler, parar]
  );

  return { lendo, aviso, ler, parar, alternar };
}
