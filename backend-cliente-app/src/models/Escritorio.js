const mongoose = require('mongoose');
const { Schema, UFS, EnderecoSchema, limparJSON } = require('./comum');
const { CHAVES_OPCIONAIS } = require('../services/calendario');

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
    // Dias sem expediente que valem para os tribunais onde o escritório atua
    // (Quarta-feira de Cinzas, Quinta-feira Santa...). Ver services/calendario.js.
    feriadosOpcionais: [{ type: String, enum: CHAVES_OPCIONAIS }],
  },
  { timestamps: true }
);

limparJSON(EscritorioSchema);

module.exports = mongoose.model('Escritorio', EscritorioSchema, 'escritorios');
