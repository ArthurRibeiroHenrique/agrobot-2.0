import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores } from '../../lib/constants';

type Opcao = {
  valor: string;
  rotulo: string;
};

type Props = {
  rotulo: string;
  opcoes: readonly Opcao[];
  valores: string[];
  onChange: (valores: string[]) => void;
};

// Escolha de várias opções por toque. A marcada tem o sinal de "certo", não só a cor.
export function OpcoesMultiplas({ rotulo, opcoes, valores, onChange }: Props) {
  function alternar(valor: string) {
    onChange(
      valores.includes(valor) ? valores.filter((item) => item !== valor) : [...valores, valor]
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <View style={styles.lista}>
        {opcoes.map((opcao) => {
          const marcada = valores.includes(opcao.valor);

          return (
            <Pressable
              key={opcao.valor}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: marcada }}
              accessibilityLabel={opcao.rotulo}
              onPress={() => alternar(opcao.valor)}
              style={[styles.opcao, marcada && styles.opcaoMarcada]}
            >
              <Ionicons
                name={marcada ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={marcada ? cores.branco : cores.textoSuave}
              />
              <Text style={[styles.texto, marcada && styles.textoMarcado]}>{opcao.rotulo}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16
  },
  rotulo: {
    fontSize: 16,
    fontWeight: '600',
    color: cores.texto,
    marginBottom: 8
  },
  lista: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  opcao: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: cores.borda,
    backgroundColor: cores.cartao
  },
  opcaoMarcada: {
    borderColor: cores.primaria,
    backgroundColor: cores.primaria
  },
  texto: {
    fontSize: 17,
    color: cores.texto
  },
  textoMarcado: {
    color: cores.branco,
    fontWeight: '700'
  }
});
