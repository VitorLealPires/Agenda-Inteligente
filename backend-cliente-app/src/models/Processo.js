const mongoose = require('mongoose');
const { Schema, ObjectId, UFS, campoEscritorio, dinheiro, limparJSON } = require('./comum');

const AREAS = [
  'civel', 'familia', 'trabalhista', 'previdenciario', 'criminal', 'consumidor',
  'tributario', 'administrativo', 'empresarial', 'outro',
];
// pre_processual = contrato fechado mas ação ainda não ajuizada (ou caso consultivo)
const STATUS_PROCESSO = ['pre_processual', 'em_andamento', 'suspenso', 'arquivado', 'encerrado'];
const POLOS = ['ativo', 'passivo', 'terceiro'];
const TIPOS_HONORARIO = ['fixo', 'exito', 'misto'];

// Advogado responsável. Pode ser um usuário do sistema ou só um nome
// (advogados do escritório que ainda não usam o sistema).
const ResponsavelSchema = new Schema(
  {
    usuario: { type: ObjectId, ref: 'Usuario' },
    nome: { type: String, required: true, trim: true },
    percentual: { type: Number, min: 0, max: 100, default: 0 },
  },
  { _id: false }
);

const ContratoSchema = new Schema(
  {
    dataFechamento: Date,
    tipoHonorario: { type: String, enum: TIPOS_HONORARIO, default: 'fixo' },
    valorFixo: dinheiro(),
    percentualExito: { type: Number, min: 0, max: 100 },
    formaPagamento: { type: String, trim: true }, // ex.: "entrada + 10x"
    observacoes: { type: String, trim: true },
  },
  { _id: false }
);

const ProcessoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    cliente: { type: ObjectId, ref: 'Cliente', required: true, index: true },
    titulo: { type: String, required: true, trim: true }, // tipo de ação, ex.: "Ação de alimentos"
    area: { type: String, enum: AREAS, default: 'civel' },
    status: { type: String, enum: STATUS_PROCESSO, default: 'em_andamento' },
    poloCliente: { type: String, enum: POLOS, default: 'ativo' },
    parteContraria: { type: String, trim: true },
    numeroCnj: { type: String, trim: true, set: (v) => v || undefined }, // formatado: NNNNNNN-DD.AAAA.J.TR.OOOO
    tribunal: { type: String, trim: true, uppercase: true }, // ex.: TJPI, TRT22, TRF1
    orgao: { type: String, trim: true }, // vara / juizado
    comarca: { type: String, trim: true },
    uf: { type: String, enum: [...UFS, null] },
    valorCausa: dinheiro(),
    dataDistribuicao: Date,
    responsaveis: { type: [ResponsavelSchema], default: [] },
    contrato: { type: ContratoSchema, default: () => ({}) },
    observacoes: { type: String, trim: true },
    criadoPor: { type: ObjectId, ref: 'Usuario' },
    atualizadoPor: { type: ObjectId, ref: 'Usuario' },
  },
  { timestamps: true }
);

ProcessoSchema.index(
  { escritorio: 1, numeroCnj: 1 },
  { unique: true, partialFilterExpression: { numeroCnj: { $type: 'string' } } }
);
ProcessoSchema.index({ escritorio: 1, status: 1, updatedAt: -1 });
ProcessoSchema.index({ escritorio: 1, 'responsaveis.usuario': 1 });

limparJSON(ProcessoSchema);

module.exports = mongoose.model('Processo', ProcessoSchema, 'processos');
Object.assign(module.exports, { AREAS, STATUS_PROCESSO, POLOS, TIPOS_HONORARIO });
