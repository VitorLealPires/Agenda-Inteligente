// Linha do tempo de cada cliente/processo: atendimentos, ligações, notas.
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, limparJSON } = require('./comum');

const TIPOS_ANOTACAO = ['nota', 'atendimento', 'ligacao', 'reuniao', 'email', 'whatsapp'];

const AnotacaoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    cliente: { type: ObjectId, ref: 'Cliente', index: true },
    processo: { type: ObjectId, ref: 'Processo', index: true },
    tipo: { type: String, enum: TIPOS_ANOTACAO, default: 'nota' },
    texto: { type: String, required: true, trim: true, maxlength: 20000 },
    data: { type: Date, default: Date.now },
    autor: { type: ObjectId, ref: 'Usuario', required: true },
  },
  { timestamps: true }
);

limparJSON(AnotacaoSchema);

module.exports = mongoose.model('Anotacao', AnotacaoSchema, 'anotacoes');
module.exports.TIPOS_ANOTACAO = TIPOS_ANOTACAO;
