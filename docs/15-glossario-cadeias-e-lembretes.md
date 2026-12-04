# Glossário regional, cadeias produtivas e lembretes

Como a equipe ajusta, sem mexer no código, as palavras que o AgroBot conhece, os dados que ele tira
de cada cadeia produtiva e os lembretes do celular.

> Tudo aqui ainda precisa ser **validado com produtores no piloto**. As listas foram montadas pela
> equipe para começar.

## Cadeias produtivas

No app, em **Perfil > Minha propriedade e talhões**, o produtor marca o que produz: Fumo, Milho, Soja, Leite,
Erva-mate e Gado de corte (pode marcar mais de um). Fica na coluna `farms.chains`.

As cadeias marcadas decidem:

1. quais termos do glossário vão primeiro para a transcrição;
2. quais modelos de extração vão no prompt da IA (só os das cadeias marcadas).

Quem não marcou nenhuma cadeia continua com o fluxo de antes: a transcrição recebe os termos gerais
e a extração não procura campos extras.

## Glossário regional

Arquivo: [`backend/src/config/glossario-regional.json`](../backend/src/config/glossario-regional.json).

- `geral`: termos e unidades de todos (saco, arroba, alqueire, quarta...).
- `cadeias`: uma lista por cadeia, com as mesmas chaves do perfil (`fumo`, `milho`, `soja`, `leite`,
  `erva_mate`, `gado_corte`).

Os termos vão no parâmetro `prompt` da transcrição, nesta ordem: cadeias do produtor, gerais, outras
cadeias. O texto tem limite de 800 caracteres. Os nomes dos talhões sempre entram, e os termos são
cortados quando o espaço acaba, por isso **ponha os mais importantes no começo de cada lista**.

## Modelos por cadeia (campos extras)

Arquivo: [`backend/src/config/modelos-por-cadeia.json`](../backend/src/config/modelos-por-cadeia.json).

Cada cadeia tem:

- `nome` e `atividades`: as atividades típicas, para a IA entender o contexto;
- `campos`: os campos extras que a IA tenta tirar da fala. Cada campo tem `chave` (minúsculas, sem
  acento nem espaço, ex.: `litros_ordenhados`), `descricao` (o que a IA deve procurar) e, se quiser,
  `unidade`.

Os campos extras são opcionais e ficam em `activities.details` (ex.: `{"litros_ordenhados": 320}`).
Os campos de sempre (produto, quantidade, talhão, data) não mudam. No rascunho e na edição, cada
campo extra aparece como uma caixa de texto. Para dar um nome bonito a um campo novo na tela,
acrescente-o em `ROTULOS_DOS_DETALHES` no arquivo `mobile/src/lib/cadeias.ts`; sem isso, o app
mostra a chave trocando `_` por espaço.

## Depois de editar

1. Na pasta `backend`, rode `npm test`. Um arquivo com erro (cadeia com nome errado, chave com espaço,
   JSON quebrado) faz o teste falhar antes de ir para produção.
2. Se mudou os modelos, rode o eval das cadeias: `npm run eval -- cases-cadeias.json` (consome a API).
3. Publique o backend (o push na `master` publica sozinho).

## Ouvir o rascunho

Na tela "Confira", o botão **Ouvir** lê o rascunho com a voz do próprio celular (pt-BR), sem
internet e sem passar pelo servidor. A frase é montada pelos campos do formulário
(`mobile/src/lib/fraseDoRascunho.ts`), já com as correções do produtor, e não pelo texto da IA.
Tocar de novo, sair da tela ou salvar interrompe a leitura.

Em **Perfil > Configurações** fica a opção "Ler o rascunho automaticamente" (desligada por padrão,
guardada só no celular) e um botão para testar a voz. Se o celular não tiver a voz em português do
Brasil, o app avisa como instalar e continua funcionando.

Testes das funções puras do app: `npm test` na pasta `mobile`.
