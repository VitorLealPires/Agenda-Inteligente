// Modelo de documento do escritório (procuração, contrato, declaração...).
// O texto usa variáveis como {{cliente.nome}}, preenchidas ao gerar o documento
// (ver services/documentos.js). Os modelos padrão ficam no código e o escritório
// pode copiá-los para adaptar.
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, limparJSON } = require('./comum');

const CATEGORIAS_MODELO = ['procuracao', 'contrato', 'declaracao', 'peticao', 'notificacao', 'outro'];

const ModeloDocumentoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    nome: { type: String, required: true, trim: true },
    categoria: { type: String, enum: CATEGORIAS_MODELO, default: 'outro' },
    descricao: { type: String, trim: true },
    conteudo: { type: String, required: true },
    criadoPor: { type: ObjectId, ref: 'Usuario' },
    atualizadoPor: { type: ObjectId, ref: 'Usuario' },
  },
  { timestamps: true }
);

ModeloDocumentoSchema.index({ escritorio: 1, nome: 1 });

limparJSON(ModeloDocumentoSchema);

module.exports = mongoose.model('ModeloDocumento', ModeloDocumentoSchema, 'modelos_documento');
module.exports.CATEGORIAS_MODELO = CATEGORIAS_MODELO;
