// Registro de cada aviso diário enviado, para nunca mandar o mesmo aviso duas vezes
// no mesmo dia (o agendador pode rodar de novo, ou duas vezes, sem problema).
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, limparJSON } = require('./comum');

const AvisoEnviadoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    usuario: { type: ObjectId, ref: 'Usuario', required: true },
    tipo: { type: String, enum: ['prazos'], default: 'prazos' },
    data: { type: String, required: true }, // AAAA-MM-DD no horário de Brasília
    email: String,
    quantidade: Number,
    // Some sozinho depois de 180 dias.
    enviadoEm: { type: Date, default: Date.now, expires: 180 * 24 * 60 * 60 },
  },
  { timestamps: false }
);

AvisoEnviadoSchema.index({ usuario: 1, tipo: 1, data: 1 }, { unique: true });

limparJSON(AvisoEnviadoSchema);

module.exports = mongoose.model('AvisoEnviado', AvisoEnviadoSchema, 'avisos_enviados');
