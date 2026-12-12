// Feriados e suspensões de expediente cadastrados pelo escritório
// (estaduais, municipais, do tribunal). Os nacionais já vêm no sistema.
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, limparJSON } = require('./comum');

const ABRANGENCIAS = ['estadual', 'municipal', 'tribunal', 'outro'];

const FeriadoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    data: { type: Date, required: true },
    descricao: { type: String, required: true, trim: true },
    // Repete todo ano no mesmo dia (ex.: aniversário da cidade).
    recorrente: { type: Boolean, default: false },
    abrangencia: { type: String, enum: ABRANGENCIAS, default: 'outro' },
    criadoPor: { type: ObjectId, ref: 'Usuario' },
  },
  { timestamps: true }
);

FeriadoSchema.index({ escritorio: 1, data: 1 });

limparJSON(FeriadoSchema);

module.exports = mongoose.model('Feriado', FeriadoSchema, 'feriados');
module.exports.ABRANGENCIAS = ABRANGENCIAS;
