// Registro de quem fez o quê e quando (LGPD e segurança).
const mongoose = require('mongoose');
const { Schema, ObjectId, limparJSON } = require('./comum');

const AuditoriaSchema = new Schema(
  {
    escritorio: { type: ObjectId, ref: 'Escritorio', index: true },
    usuario: { type: ObjectId, ref: 'Usuario' },
    acao: { type: String, required: true }, // criar, atualizar, excluir, login, login_falhou...
    entidade: String, // Cliente, Processo...
    entidadeId: ObjectId,
    resumo: String,
    alteracoes: Schema.Types.Mixed, // { campo: { de, para } } ou cópia do registro excluído
    ip: String,
    userAgent: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AuditoriaSchema.index({ escritorio: 1, createdAt: -1 });
AuditoriaSchema.index({ entidade: 1, entidadeId: 1 });

limparJSON(AuditoriaSchema);

module.exports = mongoose.model('Auditoria', AuditoriaSchema, 'auditoria');
