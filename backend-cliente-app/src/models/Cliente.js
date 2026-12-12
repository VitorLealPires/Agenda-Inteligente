const mongoose = require('mongoose');
const { Schema, ObjectId, EnderecoSchema, campoEscritorio, limparJSON } = require('./comum');

const TIPOS_TELEFONE = ['celular', 'fixo', 'comercial', 'recado'];
// prospecto = pessoa que procurou o escritório mas ainda não fechou contrato
const STATUS_CLIENTE = ['prospecto', 'ativo', 'inativo'];

const TelefoneSchema = new Schema(
  {
    numero: { type: String, required: true }, // formato +55DDNNNNNNNNN
    tipo: { type: String, enum: TIPOS_TELEFONE, default: 'celular' },
    whatsapp: { type: Boolean, default: false },
    observacao: { type: String, trim: true },
  },
  { _id: false }
);

const ClienteSchema = new Schema(
  {
    escritorio: campoEscritorio,
    tipoPessoa: { type: String, enum: ['PF', 'PJ'], default: 'PF' },
    nome: { type: String, required: true, trim: true },
    // Só dígitos. Opcional para prospectos, mas único dentro do escritório.
    cpfCnpj: { type: String, trim: true, set: (v) => v || undefined },
    rg: { type: String, trim: true },
    dataNascimento: Date,
    nacionalidade: { type: String, trim: true },
    estadoCivil: { type: String, trim: true },
    profissao: { type: String, trim: true },
    representanteLegal: { type: String, trim: true }, // para PJ ou incapazes
    email: { type: String, trim: true, lowercase: true },
    telefones: { type: [TelefoneSchema], default: [] },
    endereco: EnderecoSchema,
    origem: { type: String, trim: true }, // como chegou: indicação, internet...
    status: { type: String, enum: STATUS_CLIENTE, default: 'ativo' },
    observacoes: { type: String, trim: true },
    criadoPor: { type: ObjectId, ref: 'Usuario' },
    atualizadoPor: { type: ObjectId, ref: 'Usuario' },
  },
  { timestamps: true }
);

ClienteSchema.index(
  { escritorio: 1, cpfCnpj: 1 },
  { unique: true, partialFilterExpression: { cpfCnpj: { $type: 'string' } } }
);
ClienteSchema.index({ escritorio: 1, nome: 1 });
ClienteSchema.index({ escritorio: 1, 'telefones.numero': 1 });

limparJSON(ClienteSchema);

module.exports = mongoose.model('Cliente', ClienteSchema, 'clientes');
module.exports.TIPOS_TELEFONE = TIPOS_TELEFONE;
module.exports.STATUS_CLIENTE = STATUS_CLIENTE;
