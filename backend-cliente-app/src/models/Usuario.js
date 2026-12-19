const mongoose = require('mongoose');
const { Schema, UFS, campoEscritorio, limparJSON } = require('./comum');

// Papéis:
//  - admin: tudo, inclusive cadastrar usuários e alterar dados do escritório
//  - advogado: trabalha com clientes, processos, prazos, agenda e financeiro
//  - assistente: secretária/estagiário; cadastra e consulta, mas não exclui
const PAPEIS = ['admin', 'advogado', 'assistente'];
const TIPOS_CHAVE_PIX = ['cpf', 'cnpj', 'email', 'telefone', 'aleatoria'];

// Dados para receber pagamentos: chave Pix usada no QR Code e CPF que vai no recibo.
// Só o próprio usuário altera, confirmando a senha.
const RecebimentoSchema = new Schema(
  {
    cpf: { type: String, trim: true },
    tipoChave: { type: String, enum: TIPOS_CHAVE_PIX },
    chave: { type: String, trim: true },
    nomeRecebedor: { type: String, trim: true }, // como aparece no app do banco (até 25 letras)
    cidade: { type: String, trim: true }, // até 15 letras
    atualizadoEm: Date,
  },
  { _id: false }
);

const UsuarioSchema = new Schema(
  {
    escritorio: campoEscritorio,
    nome: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    senhaHash: { type: String, required: true, select: false },
    papel: { type: String, enum: PAPEIS, default: 'advogado' },
    oab: {
      numero: { type: String, trim: true },
      uf: { type: String, enum: [...UFS, null] },
    },
    telefone: { type: String, trim: true },
    recebimento: RecebimentoSchema,
    // Link secreto para assinar a agenda no Google Agenda / iPhone. Guardamos só o
    // hash do código; o link completo aparece uma única vez, ao ser criado.
    agendaFeed: {
      tokenHash: { type: String, select: false },
      escopo: { type: String, enum: ['meus', 'escritorio'], default: 'meus' },
      criadoEm: Date,
    },
    // Aviso diário por e-mail com os prazos do usuário (atrasados, de hoje e dos próximos dias).
    avisos: {
      email: { type: Boolean, default: true },
      diasAntes: { type: Number, min: 1, max: 15, default: 3 },
    },
    ativo: { type: Boolean, default: true },
    // Aumentar este número invalida todos os logins abertos do usuário
    // ("sair de todos os dispositivos", troca de senha, desativação).
    versaoToken: { type: Number, default: 0, select: false },
    ultimoLoginEm: Date,
  },
  { timestamps: true }
);

UsuarioSchema.index({ email: 1 }, { unique: true });
UsuarioSchema.index(
  { 'agendaFeed.tokenHash': 1 },
  { unique: true, partialFilterExpression: { 'agendaFeed.tokenHash': { $type: 'string' } } }
);

// Indica se o usuário já cadastrou a chave Pix (sem expor a chave e o CPF aos colegas).
UsuarioSchema.virtual('temPix').get(function temPix() {
  return Boolean(this.recebimento?.chave);
});

// recebimento (CPF e chave Pix) só sai em /auth/me, para o próprio usuário.
limparJSON(UsuarioSchema, ['senhaHash', 'versaoToken', 'recebimento']);

module.exports = mongoose.model('Usuario', UsuarioSchema, 'usuarios');
Object.assign(module.exports, { PAPEIS, TIPOS_CHAVE_PIX });
