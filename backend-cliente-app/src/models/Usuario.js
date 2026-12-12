const mongoose = require('mongoose');
const { Schema, UFS, campoEscritorio, limparJSON } = require('./comum');

// Papéis:
//  - admin: tudo, inclusive cadastrar usuários e alterar dados do escritório
//  - advogado: trabalha com clientes, processos, prazos, agenda e financeiro
//  - assistente: secretária/estagiário; cadastra e consulta, mas não exclui
const PAPEIS = ['admin', 'advogado', 'assistente'];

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
    ativo: { type: Boolean, default: true },
    // Aumentar este número invalida todos os logins abertos do usuário
    // ("sair de todos os dispositivos", troca de senha, desativação).
    versaoToken: { type: Number, default: 0, select: false },
    ultimoLoginEm: Date,
  },
  { timestamps: true }
);

UsuarioSchema.index({ email: 1 }, { unique: true });

limparJSON(UsuarioSchema, ['senhaHash', 'versaoToken']);

module.exports = mongoose.model('Usuario', UsuarioSchema, 'usuarios');
module.exports.PAPEIS = PAPEIS;
