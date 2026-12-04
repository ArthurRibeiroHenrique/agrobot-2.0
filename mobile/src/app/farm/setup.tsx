import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { BotaoGrande } from '../../components/ui/BotaoGrande';
import { Campo } from '../../components/ui/Campo';
import { OpcoesMultiplas } from '../../components/ui/OpcoesMultiplas';
import { Erro, Paragrafo, Tela, Titulo } from '../../components/ui/Tela';
import { useCreateFarm, useFarms, useUpdateFarmChains } from '../../hooks/useFarm';
import { CADEIAS } from '../../lib/cadeias';
import { cores } from '../../lib/constants';
import { mensagemDeErro } from '../../services/api';
import type { Farm } from '../../types';

// O que o produtor trabalha: ajuda o AgroBot a entender as palavras e os dados de cada cadeia.
function CadeiasDaPropriedade({ propriedade }: { propriedade: Farm }) {
  const salvarCadeias = useUpdateFarmChains(propriedade.id);
  const salvas = propriedade.chains ?? [];
  const [escolhidas, setEscolhidas] = useState<string[]>(salvas);
  const [erro, setErro] = useState<string | null>(null);
  const [salvou, setSalvou] = useState(false);

  const mudou =
    escolhidas.length !== salvas.length || escolhidas.some((cadeia) => !salvas.includes(cadeia));

  async function salvar() {
    setErro(null);
    setSalvou(false);

    try {
      await salvarCadeias.mutateAsync(escolhidas);
      setSalvou(true);
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    }
  }

  return (
    <View style={styles.cadeias}>
      <OpcoesMultiplas
        rotulo="O que você produz? (pode marcar mais de um)"
        opcoes={CADEIAS}
        valores={escolhidas}
        onChange={(valores) => {
          setEscolhidas(valores);
          setSalvou(false);
        }}
      />
      <Paragrafo>Assim o AgroBot entende melhor as palavras e os dados de cada produção.</Paragrafo>
      <Erro>{erro}</Erro>
      {salvou && !mudou ? <Text style={styles.salvo}>Salvo.</Text> : null}
      <BotaoGrande
        texto="Salvar o que produzo"
        variante="secundario"
        onPress={salvar}
        carregando={salvarCadeias.isPending}
        desabilitado={!mudou}
      />
    </View>
  );
}

export default function FarmSetupScreen() {
  const router = useRouter();
  const propriedades = useFarms();
  const criar = useCreateFarm();

  const [nome, setNome] = useState('');
  const [cidade, setCidade] = useState('');
  const [estado, setEstado] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    setErro(null);

    try {
      await criar.mutateAsync({ name: nome, city: cidade, state: estado });
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    }
  }

  if (propriedades.isLoading) {
    return (
      <Tela rolagem={false}>
        <ActivityIndicator size="large" color={cores.primaria} />
      </Tela>
    );
  }

  if (propriedades.isError) {
    return (
      <Tela>
        <Erro>{mensagemDeErro(propriedades.error)}</Erro>
        <BotaoGrande texto="Tentar de novo" onPress={() => propriedades.refetch()} />
      </Tela>
    );
  }

  const propriedade = propriedades.data?.[0];

  if (propriedade) {
    const local = [propriedade.city, propriedade.state].filter(Boolean).join(' - ');

    return (
      <Tela>
        <View style={styles.cartao}>
          <Text style={styles.nome}>{propriedade.name}</Text>
          {local ? <Text style={styles.local}>{local}</Text> : null}
        </View>

        <CadeiasDaPropriedade key={propriedade.id} propriedade={propriedade} />

        <BotaoGrande
          texto="Ver e cadastrar talhões"
          onPress={() =>
            router.push({ pathname: '/farm/fields', params: { farmId: propriedade.id } })
          }
        />
      </Tela>
    );
  }

  return (
    <Tela>
      <Titulo>Cadastre sua propriedade</Titulo>
      <Paragrafo>
        Com a propriedade e os talhões cadastrados, o AgroBot entende melhor onde cada atividade
        foi feita.
      </Paragrafo>

      <Campo rotulo="Nome da propriedade" value={nome} onChangeText={setNome} />
      <Campo rotulo="Cidade" value={cidade} onChangeText={setCidade} />
      <Campo
        rotulo="Estado"
        value={estado}
        onChangeText={setEstado}
        autoCapitalize="characters"
        maxLength={2}
        placeholder="SC"
      />

      <Erro>{erro}</Erro>

      <BotaoGrande
        texto="Salvar"
        onPress={salvar}
        carregando={criar.isPending}
        desabilitado={nome.trim().length === 0}
      />
    </Tela>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: cores.cartao,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: 18,
    marginBottom: 20
  },
  nome: {
    fontSize: 22,
    fontWeight: '700',
    color: cores.texto
  },
  cadeias: {
    marginBottom: 24
  },
  salvo: {
    fontSize: 17,
    fontWeight: '700',
    color: cores.primariaEscura,
    marginBottom: 8
  },
  local: {
    fontSize: 17,
    color: cores.textoSuave,
    marginTop: 4
  }
});
