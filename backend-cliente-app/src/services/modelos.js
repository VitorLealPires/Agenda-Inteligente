// Preenchimento dos modelos de documentos: troca {{variavel}} pelos dados do
// cliente, do processo, dos advogados e do escritório.
const { valorPorExtenso, inteiroPorExtenso } = require('../utils/extenso');
const { hojeIso } = require('./calendario');

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

const LACUNA = '__________';

// ---------- Formatação ----------

const digitos = (v) => String(v ?? '').replace(/\D/g, '');

function formatarCpfCnpj(v) {
  const d = digitos(v);
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return v || '';
}

function formatarTelefone(v) {
  let d = digitos(v);
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  return v || '';
}

function formatarMoeda(v) {
  if (v === null || v === undefined || v === '') return '';
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');
}

// Datas sem hora são guardadas como meia-noite UTC.
function formatarData(d) {
  if (!d) return '';
  const data = new Date(d);
  return `${String(data.getUTCDate()).padStart(2, '0')}/${String(data.getUTCMonth() + 1).padStart(2, '0')}/${data.getUTCFullYear()}`;
}

function dataPorExtenso(iso) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return `${dia === 1 ? '1º' : dia} de ${MESES[mes - 1]} de ${ano}`;
}

function formatarEndereco(e) {
  if (!e) return '';
  const rua = [e.logradouro, e.numero && `nº ${e.numero}`, e.complemento].filter(Boolean).join(', ');
  const cidade = [e.cidade, e.uf].filter(Boolean).join('/');
  return [rua, e.bairro, cidade, e.cep && `CEP ${String(e.cep).replace(/(\d{5})(\d{3})/, '$1-$2')}`]
    .filter(Boolean)
    .join(', ');
}

const formatarOab = (oab) => (oab?.numero ? `OAB/${oab.uf || '__'} nº ${oab.numero}` : '');

// "A, B e C" (ou "A; B; e C" quando os itens já têm vírgula)
function juntar(lista, separador = ', ') {
  const itens = lista.filter(Boolean);
  if (itens.length <= 1) return itens[0] || '';
  const ultimo = separador === ', ' ? ` e ${itens[itens.length - 1]}` : `${separador}e ${itens[itens.length - 1]}`;
  return `${itens.slice(0, -1).join(separador)}${ultimo}`;
}

const POLOS = { ativo: 'autor(a)', passivo: 'réu/ré', terceiro: 'terceiro(a)' };

// ---------- Variáveis disponíveis (mostradas na tela de edição) ----------

const VARIAVEIS = [
  { grupo: 'Cliente', chave: 'cliente.nome', descricao: 'Nome completo' },
  { grupo: 'Cliente', chave: 'cliente.nome_maiusculo', descricao: 'Nome em letras maiúsculas' },
  { grupo: 'Cliente', chave: 'cliente.qualificacao', descricao: 'Nome, nacionalidade, estado civil, profissão, RG, CPF e endereço (ou CNPJ e sede, se empresa)' },
  { grupo: 'Cliente', chave: 'cliente.cpf_cnpj', descricao: 'CPF ou CNPJ formatado' },
  { grupo: 'Cliente', chave: 'cliente.rg', descricao: 'RG' },
  { grupo: 'Cliente', chave: 'cliente.nacionalidade', descricao: 'Nacionalidade' },
  { grupo: 'Cliente', chave: 'cliente.estado_civil', descricao: 'Estado civil' },
  { grupo: 'Cliente', chave: 'cliente.profissao', descricao: 'Profissão' },
  { grupo: 'Cliente', chave: 'cliente.nascimento', descricao: 'Data de nascimento' },
  { grupo: 'Cliente', chave: 'cliente.endereco', descricao: 'Endereço completo' },
  { grupo: 'Cliente', chave: 'cliente.cidade', descricao: 'Cidade/UF' },
  { grupo: 'Cliente', chave: 'cliente.email', descricao: 'E-mail' },
  { grupo: 'Cliente', chave: 'cliente.telefone', descricao: 'Telefone principal' },
  { grupo: 'Cliente', chave: 'cliente.representante', descricao: 'Representante legal' },

  { grupo: 'Processo', chave: 'processo.titulo', descricao: 'Tipo de ação' },
  { grupo: 'Processo', chave: 'processo.numero', descricao: 'Número CNJ' },
  { grupo: 'Processo', chave: 'processo.vara', descricao: 'Vara / juizado' },
  { grupo: 'Processo', chave: 'processo.comarca', descricao: 'Comarca' },
  { grupo: 'Processo', chave: 'processo.uf', descricao: 'UF' },
  { grupo: 'Processo', chave: 'processo.tribunal', descricao: 'Tribunal' },
  { grupo: 'Processo', chave: 'processo.parte_contraria', descricao: 'Parte contrária' },
  { grupo: 'Processo', chave: 'processo.polo_cliente', descricao: 'Posição do cliente (autor, réu...)' },
  { grupo: 'Processo', chave: 'processo.valor_causa', descricao: 'Valor da causa' },
  { grupo: 'Processo', chave: 'processo.valor_causa_extenso', descricao: 'Valor da causa por extenso' },

  { grupo: 'Honorários', chave: 'contrato.valor', descricao: 'Valor fixo dos honorários' },
  { grupo: 'Honorários', chave: 'contrato.valor_extenso', descricao: 'Valor fixo por extenso' },
  { grupo: 'Honorários', chave: 'contrato.percentual_exito', descricao: 'Percentual de êxito (ex.: 30%)' },
  { grupo: 'Honorários', chave: 'contrato.percentual_exito_extenso', descricao: 'Percentual de êxito por extenso' },
  { grupo: 'Honorários', chave: 'contrato.forma_pagamento', descricao: 'Forma de pagamento (ex.: entrada + 10x)' },
  { grupo: 'Honorários', chave: 'contrato.data_fechamento', descricao: 'Data de fechamento do contrato' },

  { grupo: 'Advogados', chave: 'advogados.qualificacao', descricao: 'Nome e OAB de cada advogado escolhido' },
  { grupo: 'Advogados', chave: 'advogados.nomes', descricao: 'Só os nomes' },
  { grupo: 'Advogados', chave: 'advogados.assinaturas', descricao: 'Linhas de assinatura dos advogados' },
  { grupo: 'Advogados', chave: 'advogado.nome', descricao: 'Nome do primeiro advogado' },
  { grupo: 'Advogados', chave: 'advogado.oab', descricao: 'OAB do primeiro advogado' },

  { grupo: 'Escritório', chave: 'escritorio.nome', descricao: 'Nome do escritório' },
  { grupo: 'Escritório', chave: 'escritorio.cnpj', descricao: 'CNPJ' },
  { grupo: 'Escritório', chave: 'escritorio.endereco', descricao: 'Endereço completo' },
  { grupo: 'Escritório', chave: 'escritorio.cidade', descricao: 'Cidade/UF' },
  { grupo: 'Escritório', chave: 'escritorio.telefone', descricao: 'Telefone' },
  { grupo: 'Escritório', chave: 'escritorio.email', descricao: 'E-mail' },

  { grupo: 'Data', chave: 'data.hoje', descricao: 'Data de hoje (12/12/2026)' },
  { grupo: 'Data', chave: 'data.extenso', descricao: 'Data por extenso (12 de dezembro de 2026)' },
  { grupo: 'Data', chave: 'data.local_e_data', descricao: 'Cidade do escritório e data (Teresina/PI, 12 de dezembro de 2026)' },
];
const CHAVES = new Set(VARIAVEIS.map((v) => v.chave));

// ---------- Montagem dos dados ----------

function qualificacaoCliente(c) {
  if (!c) return '';
  const endereco = formatarEndereco(c.endereco);
  if (c.tipoPessoa === 'PJ') {
    return [
      c.nome,
      'pessoa jurídica de direito privado',
      c.cpfCnpj && `inscrita no CNPJ sob o nº ${formatarCpfCnpj(c.cpfCnpj)}`,
      endereco && `com sede em ${endereco}`,
      c.representanteLegal && `neste ato representada por ${c.representanteLegal}`,
    ].filter(Boolean).join(', ');
  }
  return [
    c.nome,
    c.nacionalidade,
    c.estadoCivil,
    c.profissao,
    c.rg && `RG nº ${c.rg}`,
    c.cpfCnpj && `CPF nº ${formatarCpfCnpj(c.cpfCnpj)}`,
    c.email && `e-mail ${c.email}`,
    endereco && `com endereço em ${endereco}`,
  ].filter(Boolean).join(', ');
}

// Avisos de dados que faltam na qualificação (ela é montada mesmo assim, sem a parte que falta).
function avisosQualificacao(c) {
  if (!c) return [];
  const faltam = [];
  if (!c.cpfCnpj) faltam.push(c.tipoPessoa === 'PJ' ? 'CNPJ' : 'CPF');
  if (!c.endereco?.logradouro || !c.endereco?.cidade) faltam.push('endereço');
  if (c.tipoPessoa !== 'PJ') {
    if (!c.nacionalidade) faltam.push('nacionalidade');
    if (!c.estadoCivil) faltam.push('estado civil');
    if (!c.profissao) faltam.push('profissão');
    if (!c.rg) faltam.push('RG');
  }
  return faltam.length ? [`Faltam dados do cliente na qualificação: ${juntar(faltam)}.`] : [];
}

function montarDados({ cliente, processo, advogados = [], escritorio, hoje = hojeIso() }) {
  const c = cliente || {};
  const p = processo || {};
  const contrato = p.contrato || {};
  const telefone = (c.telefones || [])[0]?.numero;
  const cidadeEscritorio = [escritorio?.cidade || escritorio?.endereco?.cidade, escritorio?.uf || escritorio?.endereco?.uf]
    .filter(Boolean)
    .join('/');

  const advs = advogados.map((a) => ({ nome: a.nome, oab: formatarOab(a.oab) }));
  const assinaturas = advs
    .map((a) => `\n\n_______________________________________\n${a.nome}${a.oab ? `\n${a.oab}` : ''}`)
    .join('');

  return {
    'cliente.nome': c.nome,
    'cliente.nome_maiusculo': c.nome?.toLocaleUpperCase('pt-BR'),
    'cliente.qualificacao': qualificacaoCliente(cliente),
    'cliente.cpf_cnpj': formatarCpfCnpj(c.cpfCnpj),
    'cliente.rg': c.rg,
    'cliente.nacionalidade': c.nacionalidade,
    'cliente.estado_civil': c.estadoCivil,
    'cliente.profissao': c.profissao,
    'cliente.nascimento': formatarData(c.dataNascimento),
    'cliente.endereco': formatarEndereco(c.endereco),
    'cliente.cidade': [c.endereco?.cidade, c.endereco?.uf].filter(Boolean).join('/'),
    'cliente.email': c.email,
    'cliente.telefone': formatarTelefone(telefone),
    'cliente.representante': c.representanteLegal,

    'processo.titulo': p.titulo,
    'processo.numero': p.numeroCnj,
    'processo.vara': p.orgao,
    'processo.comarca': p.comarca,
    'processo.uf': p.uf,
    'processo.tribunal': p.tribunal,
    'processo.parte_contraria': p.parteContraria,
    'processo.polo_cliente': POLOS[p.poloCliente],
    'processo.valor_causa': formatarMoeda(p.valorCausa),
    'processo.valor_causa_extenso': p.valorCausa ? valorPorExtenso(p.valorCausa) : '',

    'contrato.valor': formatarMoeda(contrato.valorFixo),
    'contrato.valor_extenso': contrato.valorFixo ? valorPorExtenso(contrato.valorFixo) : '',
    'contrato.percentual_exito': contrato.percentualExito ? `${String(contrato.percentualExito).replace('.', ',')}%` : '',
    'contrato.percentual_exito_extenso': contrato.percentualExito && Number.isInteger(contrato.percentualExito)
      ? `${inteiroPorExtenso(contrato.percentualExito)} por cento`
      : '',
    'contrato.forma_pagamento': contrato.formaPagamento,
    'contrato.data_fechamento': formatarData(contrato.dataFechamento),

    'advogados.qualificacao': juntar(advs.map((a) => (a.oab ? `${a.nome}, ${a.oab}` : a.nome)), '; '),
    'advogados.nomes': juntar(advs.map((a) => a.nome)),
    'advogados.assinaturas': assinaturas.replace(/^\n\n/, ''),
    'advogado.nome': advs[0]?.nome,
    'advogado.oab': advs[0]?.oab,

    'escritorio.nome': escritorio?.nome,
    'escritorio.cnpj': formatarCpfCnpj(escritorio?.cnpj),
    'escritorio.endereco': formatarEndereco(escritorio?.endereco),
    'escritorio.cidade': cidadeEscritorio,
    'escritorio.telefone': formatarTelefone(escritorio?.telefone),
    'escritorio.email': escritorio?.email,

    'data.hoje': formatarData(`${hoje}T00:00:00Z`),
    'data.extenso': dataPorExtenso(hoje),
    'data.local_e_data': `${cidadeEscritorio || LACUNA}, ${dataPorExtenso(hoje)}`,
  };
}

const NOMES = Object.fromEntries(VARIAVEIS.map((v) => [v.chave, `${v.grupo}: ${v.descricao}`]));

const vazio = (v) => v === undefined || v === null || String(v).trim() === '';

// Trechos condicionais, do mais interno para fora:
//   {{#se chave}}…{{/se}}   aparece só se a chave tiver valor
//   {{#sem chave}}…{{/sem}} aparece só se a chave estiver vazia
const RE_CONDICIONAL = /\{\{#(se|sem)\s+([a-z_]+(?:\.[a-z_]+)*)\s*\}\}((?:(?!\{\{#(?:se|sem)\s)[\s\S])*?)\{\{\/\1\}\}/gi;

function resolverCondicionais(conteudo, dados, desconhecidas) {
  let texto = String(conteudo);
  for (let i = 0; i < 50; i++) {
    let trocou = false;
    texto = texto.replace(RE_CONDICIONAL, (_t, tipo, chave, miolo) => {
      trocou = true;
      const k = chave.toLowerCase();
      if (!CHAVES.has(k)) desconhecidas.add(chave);
      const temValor = CHAVES.has(k) && !vazio(dados[k]);
      return (tipo.toLowerCase() === 'se') === temValor ? miolo : '';
    });
    if (!trocou) break;
  }
  return texto;
}

// Troca as variáveis. O que estiver vazio vira uma lacuna "__________" para
// preencher à mão, e a lista `faltando` diz quais foram.
function preencher(conteudo, dados) {
  const faltando = new Set();
  const desconhecidas = new Set();
  const semCondicionais = resolverCondicionais(conteudo, dados, desconhecidas);
  const texto = semCondicionais.replace(/\{\{\s*([a-z_]+(?:\.[a-z_]+)*)\s*\}\}/gi, (original, chave) => {
    const k = chave.toLowerCase();
    if (!CHAVES.has(k)) {
      desconhecidas.add(chave);
      return original;
    }
    if (vazio(dados[k])) {
      faltando.add(k);
      return LACUNA;
    }
    return String(dados[k]);
  });
  return {
    texto,
    faltando: [...faltando].map((chave) => ({ chave, nome: NOMES[chave] })),
    desconhecidas: [...desconhecidas],
  };
}

const usaVariavel = (conteudo, chave) => new RegExp(`\\{\\{\\s*${chave.replace('.', '\\.')}\\s*\\}\\}`, 'i').test(conteudo);

module.exports = {
  VARIAVEIS, montarDados, preencher, usaVariavel, avisosQualificacao,
  formatarCpfCnpj, formatarEndereco, formatarTelefone, dataPorExtenso, LACUNA,
};
