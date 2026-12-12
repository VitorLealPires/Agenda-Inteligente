// Financeiro: cada parcela de honorário, custa, despesa ou repasse é um lançamento.
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, dinheiro, limparJSON } = require('./comum');
const { hoje } = require('../services/calendario');

const TIPOS_LANCAMENTO = ['receita', 'despesa', 'repasse'];
const CATEGORIAS_LANCAMENTO = [
  'honorario_contratual', 'honorario_exito', 'honorario_sucumbencia', 'consulta',
  'custas', 'despesa_reembolsavel', 'despesa_escritorio', 'repasse_advogado', 'outro',
];
const FORMAS_PAGAMENTO = [
  'pix', 'especie', 'transferencia', 'boleto', 'cartao_credito', 'cartao_debito', 'cheque', 'outro',
];

const LancamentoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    tipo: { type: String, enum: TIPOS_LANCAMENTO, required: true },
    categoria: { type: String, enum: CATEGORIAS_LANCAMENTO, default: 'outro' },
    descricao: { type: String, required: true, trim: true },
    cliente: { type: ObjectId, ref: 'Cliente', index: true },
    processo: { type: ObjectId, ref: 'Processo' },
    // Advogado que recebe (chave Pix do QR Code e quem assina o recibo).
    recebedor: { type: ObjectId, ref: 'Usuario' },
    valor: dinheiro({ required: true }),
    vencimento: { type: Date, required: true },
    parcela: {
      numero: { type: Number, min: 1 },
      total: { type: Number, min: 1 },
    },
    grupoParcelas: ObjectId, // parcelas geradas juntas compartilham este id
    pagoEm: Date,
    valorPago: dinheiro(),
    formaPagamento: { type: String, enum: [...FORMAS_PAGAMENTO, null] },
    recibo: {
      numero: Number,
      ano: Number,
      emitidoEm: Date,
    },
    beneficiario: { type: String, trim: true }, // para repasses e despesas
    observacoes: { type: String, trim: true },
    criadoPor: { type: ObjectId, ref: 'Usuario' },
  },
  { timestamps: true }
);

LancamentoSchema.virtual('situacao').get(function situacao() {
  if (this.pagoEm) return 'pago';
  return this.vencimento < hoje() ? 'atrasado' : 'aberto';
});

LancamentoSchema.index({ escritorio: 1, vencimento: 1 });
LancamentoSchema.index({ escritorio: 1, processo: 1 });
LancamentoSchema.index({ escritorio: 1, pagoEm: 1 });

limparJSON(LancamentoSchema);

module.exports = mongoose.model('Lancamento', LancamentoSchema, 'lancamentos');
Object.assign(module.exports, { TIPOS_LANCAMENTO, CATEGORIAS_LANCAMENTO, FORMAS_PAGAMENTO });
