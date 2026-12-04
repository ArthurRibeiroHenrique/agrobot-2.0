import { useRouter } from 'expo-router';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { BotaoGrande } from '../../components/ui/BotaoGrande';
import { BotaoOuvir } from '../../components/ui/BotaoOuvir';
import { Opcoes } from '../../components/ui/Opcoes';
import { Paragrafo, Tela, Titulo } from '../../components/ui/Tela';
import { useLeituraEmVozAlta } from '../../hooks/useLeituraEmVozAlta';
import { cores } from '../../lib/constants';
import { usePreferenciasStore } from '../../store/preferenciasStore';

// Horas para os lembretes: cedo, meio-dia ou fim da tarde.
const HORAS = [5, 6, 7, 8, 9, 12, 18].map((hora) => ({ valor: String(hora), rotulo: `${hora}h` }));

const FRASE_DE_TESTE =
  'Aplicação de 2 litros de glifosato no talhão 3, hoje. Está certo?';

type LinhaProps = {
  titulo: string;
  descricao: string;
  valor: boolean;
  onChange: (valor: boolean) => void;
};

// Liga e desliga com texto "Ligado"/"Desligado" ao lado, não só pela cor da chave.
function LinhaComChave({ titulo, descricao, valor, onChange }: LinhaProps) {
  return (
    <View style={styles.linha}>
      <View style={styles.textos}>
        <Text style={styles.titulo}>{titulo}</Text>
        <Text style={styles.descricao}>{descricao}</Text>
        <Text style={[styles.estado, valor && styles.estadoLigado]}>
          {valor ? 'Ligado' : 'Desligado'}
        </Text>
      </View>
      <Switch
        accessibilityLabel={titulo}
        value={valor}
        onValueChange={onChange}
        trackColor={{ true: cores.primaria, false: cores.borda }}
        thumbColor={cores.branco}
        style={styles.chave}
      />
    </View>
  );
}

export default function SettingsScreen() {
  const lerAutomatico = usePreferenciasStore((state) => state.lerRascunhoAutomatico);
  const setLerAutomatico = usePreferenciasStore((state) => state.setLerRascunhoAutomatico);
  const hora = usePreferenciasStore((state) => state.horaDosLembretes);
  const setHora = usePreferenciasStore((state) => state.setHoraDosLembretes);
  const leitura = useLeituraEmVozAlta();
  const router = useRouter();

  return (
    <Tela>
      <Titulo>Configurações</Titulo>
      <Paragrafo>Estas escolhas ficam guardadas só neste celular.</Paragrafo>

      <LinhaComChave
        titulo="Ler o rascunho automaticamente"
        descricao="Depois de gravar, o celular lê em voz alta o que entendeu, sem precisar tocar em “Ouvir”."
        valor={lerAutomatico}
        onChange={setLerAutomatico}
      />

      <Opcoes
        rotulo="Hora dos lembretes no celular"
        opcoes={HORAS}
        valor={String(hora)}
        onChange={(valor) => setHora(Number(valor))}
      />
      <BotaoGrande
        texto="Ver próximos lembretes"
        variante="secundario"
        onPress={() => router.push('/lembretes')}
      />
      <View style={styles.espaco} />

      <Text style={styles.rotulo}>Testar a voz do celular</Text>
      <BotaoOuvir lendo={leitura.lendo} onPress={() => leitura.alternar(FRASE_DE_TESTE)} />
      {leitura.aviso ? <Paragrafo>{leitura.aviso}</Paragrafo> : null}
    </Tela>
  );
}

const styles = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: cores.cartao,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: 16,
    marginBottom: 20
  },
  textos: {
    flex: 1
  },
  titulo: {
    fontSize: 19,
    fontWeight: '700',
    color: cores.texto
  },
  descricao: {
    fontSize: 16,
    lineHeight: 22,
    color: cores.textoSuave,
    marginTop: 4
  },
  estado: {
    fontSize: 16,
    fontWeight: '700',
    color: cores.textoSuave,
    marginTop: 6
  },
  estadoLigado: {
    color: cores.primariaEscura
  },
  chave: {
    transform: [{ scale: 1.3 }]
  },
  espaco: {
    height: 24
  },
  rotulo: {
    fontSize: 16,
    fontWeight: '600',
    color: cores.texto,
    marginBottom: 8
  }
});
