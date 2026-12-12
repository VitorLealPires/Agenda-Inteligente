// Prazo processual, com vencimento calculado pelo calendário forense
// (services/calendario.js) ou informado à mão.
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, limparJSON } = require('./comum');
const { hoje } = require('../services/calendario');

const STATUS_PRAZO = ['pendente', 'cumprido', 'cancelado'];
const PRIORIDADES = ['normal', 'alta'];

const PrazoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    processo: { type: ObjectId, ref: 'Processo', required: true, index: true },
    cliente: { type: ObjectId, ref: 'Cliente' }, // copiado do processo, para filtrar
    descricao: { type: String, required: true, trim: true }, // ex.: "Contestação"
    // Data da intimação/publicação, ou da disponibilização no DJe (disponibilizacao = true).
    dataPublicacao: Date,
    disponibilizacao: { type: Boolean, default: false },
    dias: { type: Number, min: 1 },
    contagem: { type: String, enum: ['uteis', 'corridos'], default: 'uteis' },
    emDobro: { type: Boolean, default: false },
    suspenderRecesso: { type: Boolean, default: true },
    // true: vencimento digitado pelo usuário; false: calculado pelo sistema.
    vencimentoManual: { type: Boolean, default: false },
    dataFim: { type: Date, required: true },
    prioridade: { type: String, enum: PRIORIDADES, default: 'normal' },
    responsavel: { type: ObjectId, ref: 'Usuario' },
    status: { type: String, enum: STATUS_PRAZO, default: 'pendente' },
    cumpridoEm: Date,
    cumpridoPor: { type: ObjectId, ref: 'Usuario' },
    origem: { type: String, enum: ['manual', 'djen'], default: 'manual' },
    observacoes: { type: String, trim: true },
    criadoPor: { type: ObjectId, ref: 'Usuario' },
  },
  { timestamps: true }
);

// atrasado | hoje | proximo (até 3 dias) | futuro | cumprido | cancelado
PrazoSchema.virtual('situacao').get(function situacao() {
  if (this.status !== 'pendente') return this.status;
  const h = hoje().getTime();
  const fim = this.dataFim?.getTime();
  if (fim < h) return 'atrasado';
  if (fim === h) return 'hoje';
  if (fim - h <= 3 * 24 * 60 * 60 * 1000) return 'proximo';
  return 'futuro';
});

PrazoSchema.index({ escritorio: 1, status: 1, dataFim: 1 });

limparJSON(PrazoSchema);

module.exports = mongoose.model('Prazo', PrazoSchema, 'prazos');
Object.assign(module.exports, { STATUS_PRAZO, PRIORIDADES });
