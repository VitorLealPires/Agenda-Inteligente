// Prazo processual. A contagem em dias úteis (CPC art. 219), o recesso
// (art. 220) e os feriados entram na Fase 1; aqui fica só o modelo.
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, limparJSON } = require('./comum');

const STATUS_PRAZO = ['pendente', 'cumprido', 'cancelado'];

const PrazoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    processo: { type: ObjectId, ref: 'Processo', required: true, index: true },
    descricao: { type: String, required: true, trim: true }, // ex.: "Contestação"
    dataPublicacao: Date, // data da intimação/publicação que abriu o prazo
    dias: { type: Number, min: 0 },
    contagem: { type: String, enum: ['uteis', 'corridos'], default: 'uteis' },
    dataFim: { type: Date, required: true },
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

PrazoSchema.index({ escritorio: 1, status: 1, dataFim: 1 });

limparJSON(PrazoSchema);

module.exports = mongoose.model('Prazo', PrazoSchema, 'prazos');
module.exports.STATUS_PRAZO = STATUS_PRAZO;
