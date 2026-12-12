// Modelos que já vêm com o sistema. O escritório não altera estes diretamente:
// faz uma cópia ("Copiar para editar") e adapta ao seu jeito.
//
// Formatação do texto:
//   # Título            → linha centralizada em negrito
//   **texto**           → negrito
//   {{variavel}}        → trocada pelos dados (ver services/modelos.js)
//   {{#se variavel}}…{{/se}}   → o trecho só aparece se a variável tiver valor
//   {{#sem variavel}}…{{/sem}} → o trecho só aparece se a variável estiver vazia
//
// São pontos de partida: o advogado deve revisar o texto antes de usar.

const PROCURACAO = `# PROCURAÇÃO AD JUDICIA ET EXTRA

**OUTORGANTE:** {{cliente.qualificacao}}.

**OUTORGADO(S):** {{advogados.qualificacao}}, com escritório profissional em {{escritorio.endereco}}, onde recebe(m) intimações.

**PODERES:** Pelo presente instrumento, o(a) OUTORGANTE nomeia e constitui o(s) OUTORGADO(S) seu(s) bastante(s) procurador(es), conferindo-lhe(s) os poderes da cláusula ad judicia et extra para o foro em geral, para propor as ações competentes e defendê-lo(a) nas contrárias, em qualquer juízo, instância ou tribunal, seguindo umas e outras até decisão final, usando os recursos legais e acompanhando-os, conferindo-lhe(s) ainda poderes especiais para confessar, reconhecer a procedência do pedido, transigir, desistir, renunciar ao direito sobre o qual se funda a ação, receber, dar quitação, firmar compromisso e assinar declaração de hipossuficiência econômica (art. 105 do Código de Processo Civil), podendo substabelecer, com ou sem reserva de iguais poderes, e praticar todos os demais atos necessários ao fiel cumprimento deste mandato.

**FINALIDADE:** {{#se processo.titulo}}{{processo.titulo}}{{#se processo.parte_contraria}}, em face de {{processo.parte_contraria}}{{/se}}{{#se processo.numero}}, processo nº {{processo.numero}}{{/se}}.{{/se}}{{#sem processo.titulo}}{{processo.titulo}}.{{/sem}}

{{data.local_e_data}}.

_______________________________________
{{cliente.nome}}
`;

const CONTRATO = `# CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS

**CONTRATANTE:** {{cliente.qualificacao}}.

**CONTRATADO(S):** {{advogados.qualificacao}}, com escritório profissional em {{escritorio.endereco}}.

As partes acima identificadas celebram o presente contrato de prestação de serviços advocatícios, que se regerá pelas cláusulas seguintes e pelo disposto na Lei nº 8.906/1994 (Estatuto da Advocacia e da OAB) e no Código de Ética e Disciplina da OAB.

**CLÁUSULA 1ª – DO OBJETO.** O(s) CONTRATADO(S) prestará(ão) ao CONTRATANTE serviços advocatícios para: {{processo.titulo}}{{#se processo.parte_contraria}}, em face de {{processo.parte_contraria}}{{/se}}.

Parágrafo único. Os serviços abrangem a atuação até a sentença de primeira instância. Recursos aos tribunais, cumprimento de sentença, ações incidentais e outras demandas não estão incluídos e, se contratados, serão objeto de ajuste próprio.

**CLÁUSULA 2ª – DOS HONORÁRIOS.** {{#se contrato.valor}}Pelos serviços, o CONTRATANTE pagará ao(s) CONTRATADO(S) honorários de {{contrato.valor}} ({{contrato.valor_extenso}}){{#se contrato.forma_pagamento}}, da seguinte forma: {{contrato.forma_pagamento}}{{/se}}.{{/se}}{{#se contrato.percentual_exito}}{{#se contrato.valor}} Além disso, em{{/se}}{{#sem contrato.valor}}Em{{/sem}} caso de êxito, o CONTRATANTE pagará ao(s) CONTRATADO(S) {{contrato.percentual_exito}}{{#se contrato.percentual_exito_extenso}} ({{contrato.percentual_exito_extenso}}){{/se}} sobre o proveito econômico obtido, no momento em que receber os valores.{{/se}}{{#sem contrato.valor}}{{#sem contrato.percentual_exito}}Pelos serviços, o CONTRATANTE pagará ao(s) CONTRATADO(S) honorários de {{contrato.valor}} ({{contrato.valor_extenso}}), da seguinte forma: {{contrato.forma_pagamento}}.{{/sem}}{{/sem}}

§ 1º Os honorários de sucumbência, se houver, pertencem ao(s) CONTRATADO(S), nos termos do art. 23 da Lei nº 8.906/1994, sem prejuízo dos honorários aqui contratados.

§ 2º O atraso no pagamento sujeitará o CONTRATANTE a multa de 2% (dois por cento) e juros de 1% (um por cento) ao mês sobre o valor em atraso.

**CLÁUSULA 3ª – DAS DESPESAS.** Custas processuais, taxas, emolumentos, perícias, cópias, deslocamentos para fora da comarca e demais despesas do processo correrão por conta do CONTRATANTE e não estão incluídas nos honorários.

**CLÁUSULA 4ª – DAS OBRIGAÇÕES DO CONTRATANTE.** O CONTRATANTE fornecerá, com veracidade e em tempo hábil, as informações e os documentos necessários, e comunicará ao(s) CONTRATADO(S) qualquer mudança de endereço, telefone ou e-mail.

**CLÁUSULA 5ª – DA RESCISÃO.** Qualquer das partes pode rescindir este contrato por comunicação escrita. Havendo revogação do mandato ou rescisão sem culpa do(s) CONTRATADO(S), serão devidos os honorários proporcionais aos serviços já prestados, além das parcelas vencidas.

**CLÁUSULA 6ª – DO FORO.** Fica eleito o foro da comarca de {{escritorio.cidade}} para resolver as questões oriundas deste contrato.

E, por estarem de acordo, as partes assinam o presente contrato em 2 (duas) vias de igual teor, na presença de duas testemunhas.

{{data.local_e_data}}.

_______________________________________
{{cliente.nome}}
CONTRATANTE

{{advogados.assinaturas}}

Testemunhas:

1. _______________________________  CPF: ________________

2. _______________________________  CPF: ________________
`;

const HIPOSSUFICIENCIA = `# DECLARAÇÃO DE HIPOSSUFICIÊNCIA ECONÔMICA

Eu, {{cliente.qualificacao}}, DECLARO, para os fins do art. 99, § 3º, do Código de Processo Civil, e sob as penas da lei, que não tenho condições de arcar com as custas do processo e os honorários advocatícios sem prejuízo do meu sustento e do de minha família, razão pela qual requeiro os benefícios da gratuidade da justiça.

Declaro estar ciente de que a falsidade desta declaração me sujeita às sanções civis, administrativas e penais cabíveis.

{{data.local_e_data}}.

_______________________________________
{{cliente.nome}}
`;

const SUBSTABELECIMENTO = `# SUBSTABELECIMENTO

{{advogado.nome}}, {{advogado.oab}}, com escritório profissional em {{escritorio.endereco}}, SUBSTABELECE, COM RESERVA de iguais poderes, a(o) __________________________________, OAB/____ nº __________, os poderes que lhe foram conferidos por {{cliente.nome}}{{#se processo.numero}} nos autos do processo nº {{processo.numero}}{{/se}}{{#se processo.titulo}} ({{processo.titulo}}){{/se}}{{#se processo.vara}}, em trâmite na {{processo.vara}}{{/se}}{{#se processo.comarca}} da comarca de {{processo.comarca}}{{/se}}.

{{data.local_e_data}}.

_______________________________________
{{advogado.nome}}
{{advogado.oab}}
`;

const MODELOS_PADRAO = [
  {
    _id: 'padrao-procuracao',
    nome: 'Procuração ad judicia et extra',
    categoria: 'procuracao',
    descricao: 'Poderes gerais para o foro e especiais do art. 105 do CPC.',
    conteudo: PROCURACAO,
  },
  {
    _id: 'padrao-contrato-honorarios',
    nome: 'Contrato de honorários advocatícios',
    categoria: 'contrato',
    descricao: 'Usa o valor, a forma de pagamento e o êxito cadastrados no processo.',
    conteudo: CONTRATO,
  },
  {
    _id: 'padrao-hipossuficiencia',
    nome: 'Declaração de hipossuficiência',
    categoria: 'declaracao',
    descricao: 'Para pedido de gratuidade da justiça (art. 99, § 3º, do CPC).',
    conteudo: HIPOSSUFICIENCIA,
  },
  {
    _id: 'padrao-substabelecimento',
    nome: 'Substabelecimento com reserva',
    categoria: 'procuracao',
    descricao: 'Passa os poderes a outro advogado, mantendo os seus.',
    conteudo: SUBSTABELECIMENTO,
  },
].map((m) => ({ ...m, padrao: true }));

const modeloPadrao = (id) => MODELOS_PADRAO.find((m) => m._id === id) || null;

module.exports = { MODELOS_PADRAO, modeloPadrao };
