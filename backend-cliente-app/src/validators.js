// Regras de validação dos dados que chegam do frontend (zod).
// Campos vazios ("") viram null, o que apaga o valor ao editar.
const { z } = require('zod');
const { UFS } = require('./models/comum');
const { PAPEIS } = require('./models/Usuario');
const { TIPOS_TELEFONE, STATUS_CLIENTE } = require('./models/Cliente');
const { AREAS, STATUS_PROCESSO, POLOS, TIPOS_HONORARIO } = require('./models/Processo');
const { TIPOS_ANOTACAO } = require('./models/Anotacao');
const { STATUS_PRAZO, PRIORIDADES } = require('./models/Prazo');
const { TIPOS_COMPROMISSO, STATUS_COMPROMISSO } = require('./models/Compromisso');
const { TIPOS_LANCAMENTO, CATEGORIAS_LANCAMENTO, FORMAS_PAGAMENTO } = require('./models/Lancamento');
const { TIPOS_CHAVE_PIX } = require('./models/Usuario');
const { ABRANGENCIAS } = require('./models/Feriado');
const { CHAVES_OPCIONAIS } = require('./services/calendario');
const { CATEGORIAS_MODELO } = require('./models/ModeloDocumento');
const { normalizarChavePix } = require('./utils/pix');
const {
  apenasDigitos, cpfValido, cnpjValido, normalizarTelefone, normalizarCnj,
} = require('./utils/documentos');

const vazioParaNull = (v) => (typeof v === 'string' && v.trim() === '' ? null : v);
const opc = (schema) => z.preprocess(vazioParaNull, schema.nullable().optional());

const texto = (max = 200) => z.string().trim().max(max, `Máximo de ${max} caracteres.`);
const textoObrigatorio = (max = 200, msg = 'Campo obrigatório.') => texto(max).min(1, msg);
const id = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido.');
const email = z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.'));
const data = z.coerce.date({ error: 'Data inválida.' });
// Data sem hora (vencimento, publicação): guardada como meia-noite UTC.
const dia = data.transform((d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())));
const booleano = z.preprocess((v) => (v === 'true' ? true : v === 'false' ? false : v), z.boolean());
const numero = (min = 0, max = 1e12) => z.coerce.number({ error: 'Número inválido.' }).min(min).max(max);
const uf = z.enum(UFS, { error: 'UF inválida.' });
const senha = z
  .string()
  .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
  .max(72, 'A senha pode ter no máximo 72 caracteres.');

const endereco = z
  .object({
    cep: opc(z.string().transform(apenasDigitos).pipe(z.string().length(8, 'CEP deve ter 8 dígitos.'))),
    logradouro: opc(texto(200)),
    numero: opc(texto(20)),
    complemento: opc(texto(100)),
    bairro: opc(texto(100)),
    cidade: opc(texto(100)),
    uf: opc(uf),
  })
  .partial();

const oab = z.object({ numero: opc(texto(20)), uf: opc(uf) }).partial();

// ---------- Autenticação e setup ----------

const login = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Informe o e-mail.'),
  senha: z.string().min(1, 'Informe a senha.').max(200),
});

const trocarSenha = z.object({
  senhaAtual: z.string().min(1, 'Informe a senha atual.'),
  novaSenha: senha,
});

const usuarioBase = {
  nome: textoObrigatorio(120, 'Informe o nome.'),
  email,
  papel: z.enum(PAPEIS).default('advogado'),
  oab: oab.optional(),
  telefone: opc(texto(30)),
};

const criarUsuario = z.object({ ...usuarioBase, senha });
const atualizarUsuario = z.object({ ...usuarioBase, ativo: z.boolean().optional() });
const redefinirSenha = z.object({ senha });

const escritorio = z.object({
  nome: textoObrigatorio(150, 'Informe o nome do escritório.'),
  cnpj: opc(z.string().transform(apenasDigitos).refine(cnpjValido, 'CNPJ inválido.')),
  email: opc(email),
  telefone: opc(texto(30)),
  endereco: endereco.optional(),
  uf: opc(uf),
  cidade: opc(texto(100)),
  feriadosOpcionais: z.array(z.enum(CHAVES_OPCIONAIS)).max(20).optional(),
});

const setup = z.object({
  token: z.string().min(1, 'Informe o código de instalação.'),
  escritorio,
  admin: z.object({
    nome: usuarioBase.nome,
    email,
    senha,
    oab: oab.optional(),
  }),
});

// ---------- Clientes ----------

const telefone = z.object({
  numero: z.string().transform((v, ctx) => {
    const n = normalizarTelefone(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'Telefone inválido. Use DDD + número.' });
      return z.NEVER;
    }
    return n;
  }),
  tipo: z.enum(TIPOS_TELEFONE).default('celular'),
  whatsapp: z.boolean().default(false),
  observacao: opc(texto(100)),
});

const cliente = z
  .object({
    tipoPessoa: z.enum(['PF', 'PJ']).default('PF'),
    nome: textoObrigatorio(150, 'Informe o nome.'),
    cpfCnpj: opc(z.string().transform(apenasDigitos)),
    rg: opc(texto(30)),
    dataNascimento: opc(data),
    nacionalidade: opc(texto(60)),
    estadoCivil: opc(texto(40)),
    profissao: opc(texto(80)),
    representanteLegal: opc(texto(150)),
    email: opc(email),
    telefones: z.array(telefone).max(10, 'No máximo 10 telefones.').default([]),
    endereco: endereco.optional(),
    origem: opc(texto(100)),
    status: z.enum(STATUS_CLIENTE).default('ativo'),
    observacoes: opc(texto(5000)),
  })
  .superRefine((c, ctx) => {
    if (!c.cpfCnpj) return;
    const ok = c.tipoPessoa === 'PF' ? cpfValido(c.cpfCnpj) : cnpjValido(c.cpfCnpj);
    if (!ok) {
      ctx.addIssue({
        code: 'custom',
        path: ['cpfCnpj'],
        message: c.tipoPessoa === 'PF' ? 'CPF inválido.' : 'CNPJ inválido.',
      });
    }
  });

const filtroClientes = z.object({
  busca: opc(texto(100)),
  status: opc(z.enum(STATUS_CLIENTE)),
  tipoPessoa: opc(z.enum(['PF', 'PJ'])),
  ordenar: z.enum(['nome', 'recentes']).default('nome'),
  pagina: opc(z.string()),
  limite: opc(z.string()),
});

// ---------- Processos ----------

const responsavel = z.object({
  usuario: opc(id),
  nome: textoObrigatorio(120, 'Informe o nome do advogado.'),
  percentual: numero(0, 100).default(0),
});

const processo = z.object({
  cliente: id,
  titulo: textoObrigatorio(200, 'Informe o tipo de ação.'),
  area: z.enum(AREAS).default('civel'),
  status: z.enum(STATUS_PROCESSO).default('em_andamento'),
  poloCliente: z.enum(POLOS).default('ativo'),
  parteContraria: opc(texto(200)),
  numeroCnj: opc(
    z.string().transform((v, ctx) => {
      const n = normalizarCnj(v);
      if (!n) {
        ctx.addIssue({ code: 'custom', message: 'Número de processo inválido (padrão CNJ: 0000000-00.0000.0.00.0000).' });
        return z.NEVER;
      }
      return n;
    })
  ),
  tribunal: opc(texto(20)),
  orgao: opc(texto(150)),
  comarca: opc(texto(100)),
  uf: opc(uf),
  valorCausa: opc(numero()),
  dataDistribuicao: opc(data),
  responsaveis: z
    .array(responsavel)
    .max(20)
    .default([])
    .refine((r) => r.reduce((s, x) => s + (x.percentual || 0), 0) <= 100, 'A soma dos percentuais passa de 100%.'),
  contrato: z
    .object({
      dataFechamento: opc(data),
      tipoHonorario: z.enum(TIPOS_HONORARIO).default('fixo'),
      valorFixo: opc(numero()),
      percentualExito: opc(numero(0, 100)),
      formaPagamento: opc(texto(200)),
      observacoes: opc(texto(2000)),
    })
    .optional(),
  observacoes: opc(texto(5000)),
});

const filtroProcessos = z.object({
  busca: opc(texto(100)),
  cliente: opc(id),
  status: opc(z.enum(STATUS_PROCESSO)),
  area: opc(z.enum(AREAS)),
  responsavel: opc(id),
  pagina: opc(z.string()),
  limite: opc(z.string()),
});

// ---------- Anotações ----------

const anotacao = z
  .object({
    cliente: opc(id),
    processo: opc(id),
    tipo: z.enum(TIPOS_ANOTACAO).default('nota'),
    texto: textoObrigatorio(20000, 'Escreva a anotação.'),
    data: opc(data),
  })
  .refine((a) => a.cliente || a.processo, { message: 'Informe o cliente ou o processo.', path: ['cliente'] });

const editarAnotacao = z.object({
  tipo: z.enum(TIPOS_ANOTACAO).optional(),
  texto: textoObrigatorio(20000, 'Escreva a anotação.'),
  data: opc(data),
});

const filtroAnotacoes = z
  .object({ cliente: opc(id), processo: opc(id) })
  .refine((f) => f.cliente || f.processo, { message: 'Informe o cliente ou o processo.' });

// ---------- Dados de recebimento (Pix e recibo) ----------

const recebimento = z
  .object({
    senhaAtual: z.string().min(1, 'Confirme com a sua senha.'),
    cpf: opc(z.string().transform(apenasDigitos).refine(cpfValido, 'CPF inválido.')),
    tipoChave: opc(z.enum(TIPOS_CHAVE_PIX)),
    chave: opc(texto(80)),
    nomeRecebedor: opc(texto(25)),
    cidade: opc(texto(15)),
  })
  .superRefine((r, ctx) => {
    if (!r.chave && !r.tipoChave) return;
    if (!r.tipoChave) ctx.addIssue({ code: 'custom', path: ['tipoChave'], message: 'Escolha o tipo da chave.' });
    else if (!r.chave) ctx.addIssue({ code: 'custom', path: ['chave'], message: 'Informe a chave Pix.' });
    else {
      const normal = normalizarChavePix(r.tipoChave, r.chave);
      if (!normal) ctx.addIssue({ code: 'custom', path: ['chave'], message: 'Chave Pix inválida para o tipo escolhido.' });
    }
    if (!r.nomeRecebedor) ctx.addIssue({ code: 'custom', path: ['nomeRecebedor'], message: 'Informe o nome do recebedor.' });
    if (!r.cidade) ctx.addIssue({ code: 'custom', path: ['cidade'], message: 'Informe a cidade.' });
  })
  .transform((r) => ({ ...r, chave: r.chave ? normalizarChavePix(r.tipoChave, r.chave) : r.chave }));

// ---------- Feriados e prazos ----------

const feriado = z.object({
  data: dia,
  descricao: textoObrigatorio(120, 'Informe a descrição.'),
  recorrente: z.boolean().default(false),
  abrangencia: z.enum(ABRANGENCIAS).default('outro'),
});

const calculoPrazo = {
  dataPublicacao: dia,
  dias: z.coerce.number({ error: 'Número inválido.' }).int('Use um número inteiro.').min(1, 'Mínimo de 1 dia.').max(3650),
  contagem: z.enum(['uteis', 'corridos']).default('uteis'),
  emDobro: booleano.default(false),
  disponibilizacao: booleano.default(false),
  suspenderRecesso: booleano.default(true),
};

const simularPrazo = z.object(calculoPrazo);

const prazo = z
  .object({
    processo: id,
    descricao: textoObrigatorio(200, 'Descreva o prazo (ex.: Contestação).'),
    dataPublicacao: opc(dia),
    dias: opc(calculoPrazo.dias),
    contagem: calculoPrazo.contagem,
    emDobro: z.boolean().default(false),
    disponibilizacao: z.boolean().default(false),
    suspenderRecesso: z.boolean().default(true),
    vencimentoManual: z.boolean().default(false),
    dataFim: opc(dia),
    prioridade: z.enum(PRIORIDADES).default('normal'),
    responsavel: opc(id),
    observacoes: opc(texto(5000)),
  })
  .superRefine((p, ctx) => {
    if (p.vencimentoManual) {
      if (!p.dataFim) ctx.addIssue({ code: 'custom', path: ['dataFim'], message: 'Informe o vencimento.' });
      return;
    }
    if (!p.dataPublicacao) ctx.addIssue({ code: 'custom', path: ['dataPublicacao'], message: 'Informe a data da intimação/publicação.' });
    if (!p.dias) ctx.addIssue({ code: 'custom', path: ['dias'], message: 'Informe a quantidade de dias.' });
  });

const filtroPrazos = z.object({
  status: opc(z.enum([...STATUS_PRAZO, 'todos'])),
  processo: opc(id),
  cliente: opc(id),
  responsavel: opc(id),
  de: opc(dia),
  ate: opc(dia),
  pagina: opc(z.string()),
  limite: opc(z.string()),
});

// ---------- Agenda ----------

const compromisso = z
  .object({
    titulo: textoObrigatorio(200, 'Informe o título.'),
    tipo: z.enum(TIPOS_COMPROMISSO).default('outro'),
    inicio: data,
    fim: opc(data),
    diaInteiro: z.boolean().default(false),
    local: opc(texto(200)),
    link: opc(z.string().trim().max(500).url('Link inválido.')),
    processo: opc(id),
    cliente: opc(id),
    participantes: z.array(id).max(20).default([]),
    status: z.enum(STATUS_COMPROMISSO).default('agendado'),
    observacoes: opc(texto(5000)),
  })
  .refine((c) => !c.fim || c.fim >= c.inicio, { path: ['fim'], message: 'O fim precisa ser depois do início.' });

const filtroCompromissos = z.object({
  de: opc(data),
  ate: opc(data),
  processo: opc(id),
  cliente: opc(id),
  participante: opc(id),
  status: opc(z.enum(STATUS_COMPROMISSO)),
  limite: opc(z.string()),
});

// ---------- Financeiro ----------

const valorDinheiro = z.coerce.number({ error: 'Valor inválido.' }).positive('O valor precisa ser maior que zero.').max(1e10);

const lancamento = z.object({
  tipo: z.enum(TIPOS_LANCAMENTO).default('receita'),
  categoria: z.enum(CATEGORIAS_LANCAMENTO).default('honorario_contratual'),
  descricao: textoObrigatorio(200, 'Informe a descrição.'),
  cliente: opc(id),
  processo: opc(id),
  recebedor: opc(id),
  valor: valorDinheiro,
  vencimento: dia,
  beneficiario: opc(texto(150)),
  observacoes: opc(texto(2000)),
});

const parcelamento = z.object({
  processo: id,
  categoria: z.enum(CATEGORIAS_LANCAMENTO).default('honorario_contratual'),
  descricao: opc(texto(150)),
  recebedor: opc(id),
  valorTotal: valorDinheiro,
  parcelas: z.coerce.number().int().min(1, 'Mínimo de 1 parcela.').max(120, 'No máximo 120 parcelas.'),
  primeiroVencimento: dia,
  // Entrada opcional, paga ou a pagar na data informada; o restante é dividido nas parcelas.
  entrada: opc(valorDinheiro),
  vencimentoEntrada: opc(dia),
}).refine((p) => !p.entrada || p.entrada < p.valorTotal, { path: ['entrada'], message: 'A entrada precisa ser menor que o total.' });

const pagamento = z.object({
  pagoEm: dia,
  valorPago: opc(valorDinheiro),
  formaPagamento: z.enum(FORMAS_PAGAMENTO, { error: 'Escolha a forma de pagamento.' }),
  observacoes: opc(texto(2000)),
});

const filtroLancamentos = z.object({
  tipo: opc(z.enum(TIPOS_LANCAMENTO)),
  situacao: opc(z.enum(['aberto', 'atrasado', 'pago', 'pendente'])),
  processo: opc(id),
  cliente: opc(id),
  recebedor: opc(id),
  de: opc(dia),
  ate: opc(dia),
  // Para pagos faz mais sentido filtrar pela data do pagamento.
  campoData: z.enum(['vencimento', 'pagoEm']).default('vencimento'),
  busca: opc(texto(100)),
  pagina: opc(z.string()),
  limite: opc(z.string()),
});

// ---------- Agenda no celular e modelos de documentos ----------

const agendaFeed = z.object({
  escopo: z.enum(['meus', 'escritorio'], { error: 'Escolha "meus" ou "escritorio".' }).default('meus'),
});

const avisos = z.object({
  email: z.boolean({ error: 'Informe se quer receber os avisos.' }),
  diasAntes: z.coerce.number({ error: 'Informe quantos dias antes.' }).int().min(1, 'Mínimo de 1 dia.').max(15, 'Máximo de 15 dias.'),
});

const modeloDocumento = z.object({
  nome: textoObrigatorio(120, 'Dê um nome ao modelo.'),
  categoria: z.enum(CATEGORIAS_MODELO).default('outro'),
  descricao: opc(texto(300)),
  conteudo: textoObrigatorio(50000, 'O modelo não pode ficar vazio.'),
});

const gerarDocumento = z
  .object({
    cliente: opc(id),
    processo: opc(id),
    advogados: z.array(id).max(10).optional(),
  })
  .refine((d) => d.cliente || d.processo, { message: 'Escolha o cliente ou o processo.', path: ['cliente'] });

module.exports = {
  agendaFeed, avisos, modeloDocumento, gerarDocumento,
  recebimento, feriado, simularPrazo, prazo, filtroPrazos, compromisso, filtroCompromissos,
  lancamento, parcelamento, pagamento, filtroLancamentos,
  login, trocarSenha, criarUsuario, atualizarUsuario, redefinirSenha, escritorio, setup,
  cliente, filtroClientes, processo, filtroProcessos, anotacao, editarAnotacao, filtroAnotacoes,
};
