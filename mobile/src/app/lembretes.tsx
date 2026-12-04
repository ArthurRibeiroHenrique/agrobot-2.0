import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { BotaoGrande } from '../components/ui/BotaoGrande';
import { Paragrafo, Tela, Titulo } from '../components/ui/Tela';
import { useAlertas } from '../hooks/useCarencia';
import { useListaDeLembretes } from '../hooks/useLembretes';
import { cores } from '../lib/constants';
import { formatarData, hojeNoCelular } from '../lib/format';
import { DIAS_DA_LISTA, prazoDoLembrete, proximosLembretes, type Lembrete } from '../lib/lembretes';
import { agendarLembretes, avisosPermitidos, pedirPermissaoDeAvisos } from '../services/lembretes';
import { usePreferenciasStore } from '../store/preferenciasStore';

function CartaoDoLembrete({ lembrete, hoje, onPress }: { lembrete: Lembrete; hoje: string; onPress?: () => void }) {
  const prazo = prazoDoLembrete(lembrete.data, hoje);
  const icone = lembrete.tipo === 'carencia_lavoura' ? 'leaf' : 'medkit';

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${prazo}, ${formatarData(lembrete.data)}. ${lembrete.titulo}`}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.cartao, pressed && styles.pressionado]}
    >
      <View style={styles.cartaoTopo}>
        <Ionicons name={icone} size={22} color={cores.primariaEscura} />
        <Text style={styles.prazo}>
          {prazo} · {formatarData(lembrete.data)}
        </Text>
      </View>
      <Text style={styles.cartaoTitulo}>{lembrete.titulo}</Text>
      <Text style={styles.cartaoTexto}>{lembrete.texto}</Text>
    </Pressable>
  );
}

export default function LembretesScreen() {
  const router = useRouter();
  const alertas = useAlertas();
  const { lembretes, atualizadoEm } = useListaDeLembretes();
  const hora = usePreferenciasStore((state) => state.horaDosLembretes);
  const [permitido, setPermitido] = useState<boolean | null>(null);
  const [negado, setNegado] = useState(false);

  // A pessoa pode ter mudado a permissão nas configurações do celular.
  useFocusEffect(
    useCallback(() => {
      void avisosPermitidos()
        .then(setPermitido)
        .catch(() => setPermitido(false));
    }, [])
  );

  const hoje = hojeNoCelular();
  const proximos = proximosLembretes(lembretes, hoje);

  async function ligarAvisos() {
    const ok = await pedirPermissaoDeAvisos().catch(() => false);

    setPermitido(ok);
    setNegado(!ok);

    if (ok) await agendarLembretes(lembretes, hora).catch(() => {});
  }

  function abrir(lembrete: Lembrete) {
    if (lembrete.tipo === 'carencia_lavoura' && lembrete.referencia) {
      router.push({ pathname: '/activity/edit', params: { id: lembrete.referencia } });
    }
  }

  return (
    <Tela>
      <Titulo>Próximos lembretes</Titulo>
      <Paragrafo>
        O que vence nos próximos {DIAS_DA_LISTA} dias. As datas são calculadas no celular, pela
        carência da bula que você informou.
      </Paragrafo>

      {permitido === false ? (
        <View style={styles.convite}>
          <Text style={styles.conviteTitulo}>Quer receber um aviso no celular?</Text>
          <Text style={styles.conviteTexto}>
            No dia de cada lembrete, o celular avisa às {hora}h, mesmo sem internet. Na próxima
            tela, o celular vai pedir sua permissão.
          </Text>
          {negado ? (
            <>
              <Text style={styles.conviteTexto}>
                Os avisos estão bloqueados. Libere as notificações do AgroBot nas configurações do
                celular. A lista abaixo continua funcionando.
              </Text>
              <BotaoGrande
                texto="Abrir configurações do celular"
                variante="secundario"
                onPress={() => void Linking.openSettings()}
              />
            </>
          ) : (
            <BotaoGrande texto="Sim, quero os avisos" onPress={() => void ligarAvisos()} />
          )}
        </View>
      ) : null}

      {permitido ? (
        <Text style={styles.ligado}>✓ Avisos ligados, às {hora}h.</Text>
      ) : null}

      {alertas.isError && atualizadoEm ? (
        <Text style={styles.offline}>
          Sem conexão: mostrando a lista guardada em {formatarData(atualizadoEm.slice(0, 10))}.
        </Text>
      ) : null}

      {proximos.length === 0 ? (
        <Text style={styles.vazio}>Nenhum lembrete nos próximos {DIAS_DA_LISTA} dias.</Text>
      ) : (
        proximos.map((lembrete) => (
          <CartaoDoLembrete
            key={lembrete.id}
            lembrete={lembrete}
            hoje={hoje}
            onPress={lembrete.tipo === 'carencia_lavoura' ? () => abrir(lembrete) : undefined}
          />
        ))
      )}

      <View style={styles.espaco} />
      <BotaoGrande
        texto="Mudar a hora dos avisos"
        variante="secundario"
        onPress={() => router.push('/settings')}
      />

      <Text style={styles.nota}>
        Em caso de dúvida sobre dose, produto ou carência, fale com o técnico agrícola ou o
        veterinário.
      </Text>
    </Tela>
  );
}

const styles = StyleSheet.create({
  convite: {
    backgroundColor: cores.cartao,
    borderWidth: 2,
    borderColor: cores.primaria,
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
    gap: 10
  },
  conviteTitulo: {
    fontSize: 20,
    fontWeight: '800',
    color: cores.primariaEscura
  },
  conviteTexto: {
    fontSize: 17,
    lineHeight: 24,
    color: cores.texto
  },
  ligado: {
    fontSize: 17,
    fontWeight: '700',
    color: cores.primariaEscura,
    marginBottom: 16
  },
  offline: {
    fontSize: 16,
    lineHeight: 22,
    color: cores.textoSuave,
    marginBottom: 12
  },
  cartao: {
    backgroundColor: cores.cartao,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: 14,
    marginBottom: 12
  },
  pressionado: {
    opacity: 0.8
  },
  cartaoTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6
  },
  prazo: {
    fontSize: 17,
    fontWeight: '800',
    color: cores.primariaEscura
  },
  cartaoTitulo: {
    fontSize: 19,
    fontWeight: '700',
    color: cores.texto,
    marginBottom: 4
  },
  cartaoTexto: {
    fontSize: 17,
    lineHeight: 24,
    color: cores.texto
  },
  vazio: {
    fontSize: 18,
    lineHeight: 26,
    color: cores.textoSuave,
    marginVertical: 12
  },
  espaco: {
    height: 8
  },
  nota: {
    fontSize: 16,
    lineHeight: 22,
    color: cores.textoSuave,
    marginTop: 20
  }
});
