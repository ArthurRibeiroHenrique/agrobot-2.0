import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { cores } from '../../lib/constants';

type Props = {
  lendo: boolean;
  onPress: () => void;
};

// Botão grande com alto-falante: lê o rascunho em voz alta; tocando de novo, para.
export function BotaoOuvir({ lendo, onPress }: Props) {
  const texto = lendo ? 'Parar de ler' : 'Ouvir';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={lendo ? 'Parar de ler o rascunho' : 'Ouvir o rascunho em voz alta'}
      onPress={onPress}
      style={({ pressed }) => [styles.botao, pressed && styles.pressionado]}
    >
      <Ionicons
        name={lendo ? 'stop-circle' : 'volume-high'}
        size={30}
        color={cores.primariaEscura}
      />
      <Text style={styles.texto}>{texto}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  botao: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: cores.primaria,
    backgroundColor: cores.destaque,
    paddingHorizontal: 20,
    marginBottom: 16
  },
  pressionado: {
    opacity: 0.8
  },
  texto: {
    fontSize: 20,
    fontWeight: '700',
    color: cores.primariaEscura
  }
});
