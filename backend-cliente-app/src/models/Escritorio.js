const mongoose = require('mongoose');
const { Schema, UFS, EnderecoSchema, limparJSON } = require('./comum');

const EscritorioSchema = new Schema(
  {
    nome: { type: String, required: true, trim: true },
    cnpj: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    telefone: { type: String, trim: true },
    endereco: EnderecoSchema,
    // UF e cidade principais: usadas para feriados locais na contagem de prazos.
    uf: { type: String, enum: [...UFS, null] },
    cidade: { type: String, trim: true },
  },
  { timestamps: true }
);

limparJSON(EscritorioSchema);

module.exports = mongoose.model('Escritorio', EscritorioSchema, 'escritorios');
