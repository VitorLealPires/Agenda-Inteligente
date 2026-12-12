// Documentos anexados (contrato, procuração, RG...). O arquivo fica num
// armazenamento externo (Fase 2); aqui guardamos só os metadados.
const mongoose = require('mongoose');
const { Schema, ObjectId, campoEscritorio, limparJSON } = require('./comum');

const DocumentoSchema = new Schema(
  {
    escritorio: campoEscritorio,
    cliente: { type: ObjectId, ref: 'Cliente', index: true },
    processo: { type: ObjectId, ref: 'Processo', index: true },
    nome: { type: String, required: true, trim: true },
    categoria: { type: String, trim: true }, // contrato, procuração, identidade...
    arquivo: {
      chave: { type: String, required: true }, // caminho no armazenamento
      nomeOriginal: String,
      mime: String,
      tamanho: Number,
    },
    enviadoPor: { type: ObjectId, ref: 'Usuario' },
  },
  { timestamps: true }
);

limparJSON(DocumentoSchema);

module.exports = mongoose.model('Documento', DocumentoSchema, 'documentos');
