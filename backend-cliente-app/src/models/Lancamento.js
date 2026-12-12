// Financeiro: cada parcela de honorário, custa, despesa ou repasse é um lançamento.
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, dinheiro, limparJSON } = require('./comum');

const TIPOS_LANCAMENTO = ['receita', 'despesa', 'repasse'];
const CATEGORIAS_LANCAMENTO = [
  'honorario_contratual', 'honorario_exito', 'honorario_sucumbencia',
  'custas', 'despesa_reembolsavel', 'despesa_escritorio', 'repasse_advogado', 'outro',
];

const LancamentoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    tipo: { type: String, enum: TIPOS_LANCAMENTO, required: true },
    categoria: { type: String, enum: CATEGORIAS_LANCAMENTO, default: 'outro' },
    descricao: { type: String, required: true, trim: true },
    cliente: { type: ObjectId, ref: 'Cliente' },
    processo: { type: ObjectId, ref: 'Processo' },
    valor: dinheiro({ required: true }),
    vencimento: { type: Date, required: true },
    parcela: {
      numero: { type: Number, min: 1 },
      total: { type: Number, min: 1 },
    },
    pagoEm: Date,
    valorPago: dinheiro(),
    formaPagamento: { type: String, trim: true }, // pix, boleto, dinheiro...
    beneficiario: { type: String, trim: true }, // para repasses
    observacoes: { type: String, trim: true },
    criadoPor: { type: ObjectId, ref: 'Usuario' },
  },
  { timestamps: true }
);

LancamentoSchema.virtual('situacao').get(function situacao() {
  if (this.pagoEm) return 'pago';
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return this.vencimento < hoje ? 'atrasado' : 'aberto';
});

LancamentoSchema.index({ escritorio: 1, vencimento: 1 });
LancamentoSchema.index({ escritorio: 1, processo: 1 });

limparJSON(LancamentoSchema);

module.exports = mongoose.model('Lancamento', LancamentoSchema, 'lancamentos');
Object.assign(module.exports, { TIPOS_LANCAMENTO, CATEGORIAS_LANCAMENTO });
