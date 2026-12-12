// Formatação para exibição e rótulos em português dos valores do sistema.

const digitos = (v) => String(v ?? '').replace(/\D/g, '');

export function formatarCpfCnpj(valor) {
  const d = digitos(valor);
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return valor || '';
}

// +5586999998888 -> (86) 99999-8888
export function formatarTelefone(valor) {
  let d = digitos(valor);
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  return valor || '';
}

export function linkWhatsapp(valor) {
  return `https://wa.me/${digitos(valor)}`;
}

export function formatarCep(valor) {
  const d = digitos(valor);
  return d.length === 8 ? d.replace(/(\d{5})(\d{3})/, '$1-$2') : valor || '';
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export function formatarMoeda(valor) {
  if (valor === null || valor === undefined || valor === '') return '—';
  return moeda.format(Number(valor));
}

// Datas sem hora (nascimento, distribuição...) vêm como meia-noite UTC; exibimos em UTC
// para não "voltar um dia" no fuso do Brasil.
export function formatarData(valor) {
  if (!valor) return '—';
  return new Date(valor).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

export function formatarDataHora(valor) {
  if (!valor) return '—';
  return new Date(valor).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

// Valor para <input type="date">.
export function paraInputData(valor) {
  if (!valor) return '';
  return new Date(valor).toISOString().slice(0, 10);
}

// ---------- Máscaras de digitação ----------
// Padrão com "9" para cada dígito: aplicarMascara('52998224725', '999.999.999-99')
function aplicarMascara(valor, padrao) {
  const d = digitos(valor);
  let saida = '';
  let i = 0;
  for (const ch of padrao) {
    if (i >= d.length) break;
    if (ch === '9') saida += d[i++];
    else saida += ch;
  }
  return saida;
}

export const mascaraCpfCnpj = (valor, tipoPessoa = 'PF') => aplicarMascara(
  valor,
  tipoPessoa === 'PJ' ? '99.999.999/9999-99' : '999.999.999-99'
);
export const mascaraTelefone = (valor) => aplicarMascara(
  valor,
  digitos(valor).length > 10 ? '(99) 99999-9999' : '(99) 9999-99999'
);
export const mascaraCep = (valor) => aplicarMascara(valor, '99999-999');
export const mascaraCnj = (valor) => aplicarMascara(valor, '9999999-99.9999.9.99.9999');

// Busca endereço pelo CEP (ViaCEP, serviço público e gratuito).
export async function buscarCep(cep) {
  const d = digitos(cep);
  if (d.length !== 8) return null;
  try {
    const resposta = await fetch(`https://viacep.com.br/ws/${d}/json/`);
    const dados = await resposta.json();
    if (dados.erro) return null;
    return { logradouro: dados.logradouro, bairro: dados.bairro, cidade: dados.localidade, uf: dados.uf };
  } catch {
    return null;
  }
}

export const AREAS = {
  civel: 'Cível',
  familia: 'Família',
  trabalhista: 'Trabalhista',
  previdenciario: 'Previdenciário',
  criminal: 'Criminal',
  consumidor: 'Consumidor',
  tributario: 'Tributário',
  administrativo: 'Administrativo',
  empresarial: 'Empresarial',
  outro: 'Outro',
};

export const STATUS_PROCESSO = {
  pre_processual: 'Pré-processual',
  em_andamento: 'Em andamento',
  suspenso: 'Suspenso',
  arquivado: 'Arquivado',
  encerrado: 'Encerrado',
};

export const POLOS = { ativo: 'Autor (polo ativo)', passivo: 'Réu (polo passivo)', terceiro: 'Terceiro interessado' };

export const TIPOS_HONORARIO = { fixo: 'Valor fixo', exito: 'Só êxito', misto: 'Fixo + êxito' };

export const STATUS_CLIENTE = { prospecto: 'Prospecto', ativo: 'Ativo', inativo: 'Inativo' };

export const TIPOS_TELEFONE = { celular: 'Celular', fixo: 'Fixo', comercial: 'Comercial', recado: 'Recado' };

export const PAPEIS = { admin: 'Administrador', advogado: 'Advogado(a)', assistente: 'Assistente' };

export const TIPOS_ANOTACAO = {
  nota: 'Nota',
  atendimento: 'Atendimento',
  ligacao: 'Ligação',
  reuniao: 'Reunião',
  email: 'E-mail',
  whatsapp: 'WhatsApp',
};

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

// ---------- Datas da Fase 1 (prazos, agenda, financeiro) ----------

// AAAA-MM-DD de hoje no fuso do aparelho.
export const hojeIso = () => new Date().toLocaleDateString('en-CA');

// Data sem hora vinda da API ("2026-03-27T00:00:00.000Z") -> "2026-03-27".
export const diaIso = (valor) => (valor ? String(valor).slice(0, 10) : '');

export function somarDiasIso(dataIso, dias) {
  const d = new Date(`${dataIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// Diferença em dias entre duas datas AAAA-MM-DD.
export const diasEntre = (de, ate) => Math.round((new Date(`${ate}T00:00:00Z`) - new Date(`${de}T00:00:00Z`)) / 86400000);

export function formatarDiaSemana(valor) {
  if (!valor) return '—';
  return new Date(`${diaIso(valor)}T00:00:00Z`).toLocaleDateString('pt-BR', {
    timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

export function formatarHora(valor) {
  if (!valor) return '';
  return new Date(valor).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Valor para <input type="datetime-local"> no fuso do aparelho.
export function paraInputDataHora(valor) {
  if (!valor) return '';
  const d = new Date(valor);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

// "Faltam 3 dias", "Vence hoje", "Venceu há 2 dias".
export function textoVencimento(dataIso) {
  const n = diasEntre(hojeIso(), diaIso(dataIso));
  if (n === 0) return 'Vence hoje';
  if (n === 1) return 'Vence amanhã';
  if (n > 1) return `Faltam ${n} dias`;
  if (n === -1) return 'Venceu ontem';
  return `Venceu há ${-n} dias`;
}

export const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export const TIPOS_COMPROMISSO = {
  audiencia: 'Audiência',
  reuniao: 'Reunião',
  pericia: 'Perícia',
  atendimento: 'Atendimento',
  diligencia: 'Diligência',
  outro: 'Outro',
};

export const STATUS_COMPROMISSO = { agendado: 'Agendado', realizado: 'Realizado', cancelado: 'Cancelado' };

export const SITUACAO_PRAZO = {
  atrasado: 'Vencido',
  hoje: 'Vence hoje',
  proximo: 'Próximo',
  futuro: 'No prazo',
  cumprido: 'Cumprido',
  cancelado: 'Cancelado',
};

export const SITUACAO_LANCAMENTO = { aberto: 'Em aberto', atrasado: 'Atrasado', pago: 'Pago' };

export const TIPOS_LANCAMENTO = { receita: 'Receita', despesa: 'Despesa', repasse: 'Repasse' };

export const CATEGORIAS_LANCAMENTO = {
  honorario_contratual: 'Honorários contratuais',
  honorario_exito: 'Honorários de êxito',
  honorario_sucumbencia: 'Honorários de sucumbência',
  consulta: 'Consulta',
  custas: 'Custas processuais',
  despesa_reembolsavel: 'Despesa reembolsável',
  despesa_escritorio: 'Despesa do escritório',
  repasse_advogado: 'Repasse a advogado',
  outro: 'Outro',
};

export const FORMAS_PAGAMENTO = {
  pix: 'Pix',
  especie: 'Espécie (dinheiro)',
  transferencia: 'Transferência / TED',
  boleto: 'Boleto',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  cheque: 'Cheque',
  outro: 'Outro',
};

export const TIPOS_CHAVE_PIX = {
  cpf: 'CPF',
  cnpj: 'CNPJ',
  telefone: 'Celular',
  email: 'E-mail',
  aleatoria: 'Chave aleatória',
};

export const ABRANGENCIAS_FERIADO = { estadual: 'Estadual', municipal: 'Municipal', tribunal: 'Tribunal', outro: 'Outro' };

// Lê valores digitados como "1.234,56", "1234,5" ou "1234.56". Devolve número ou null.
export function lerValor(texto) {
  if (texto === null || texto === undefined || texto === '') return null;
  if (typeof texto === 'number') return texto;
  let t = String(texto).replace(/[^\d.,-]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

// Número -> "1234,56" para preencher campo de valor.
export const valorParaCampo = (n) => (n === null || n === undefined || n === '' ? '' : String(Number(n).toFixed(2)).replace('.', ','));

export const CATEGORIAS_MODELO = {
  procuracao: 'Procuração',
  contrato: 'Contrato',
  declaracao: 'Declaração',
  peticao: 'Petição',
  notificacao: 'Notificação',
  outro: 'Outro',
};
