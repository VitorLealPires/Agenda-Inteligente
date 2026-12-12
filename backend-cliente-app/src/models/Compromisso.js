// Agenda: audiências, reuniões, perícias, atendimentos.
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, limparJSON } = require('./comum');

const TIPOS_COMPROMISSO = ['audiencia', 'reuniao', 'pericia', 'atendimento', 'diligencia', 'outro'];
const STATUS_COMPROMISSO = ['agendado', 'realizado', 'cancelado'];

const CompromissoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    titulo: { type: String, required: true, trim: true },
    tipo: { type: String, enum: TIPOS_COMPROMISSO, default: 'outro' },
    inicio: { type: Date, required: true },
    fim: Date,
    diaInteiro: { type: Boolean, default: false },
    local: { type: String, trim: true },
    link: { type: String, trim: true }, // audiência virtual
    processo: { type: ObjectId, ref: 'Processo' },
    cliente: { type: ObjectId, ref: 'Cliente' },
    participantes: [{ type: ObjectId, ref: 'Usuario' }],
    status: { type: String, enum: STATUS_COMPROMISSO, default: 'agendado' },
    observacoes: { type: String, trim: true },
    googleEventId: String, // sincronização com Google Agenda (Fase 2)
    criadoPor: { type: ObjectId, ref: 'Usuario' },
  },
  { timestamps: true }
);

CompromissoSchema.index({ escritorio: 1, inicio: 1 });

limparJSON(CompromissoSchema);

module.exports = mongoose.model('Compromisso', CompromissoSchema, 'compromissos');
Object.assign(module.exports, { TIPOS_COMPROMISSO, STATUS_COMPROMISSO });
