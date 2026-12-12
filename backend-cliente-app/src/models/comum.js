// Pedaços de schema reaproveitados pelos modelos.
const mongoose = require('mongoose');

const { Schema } = mongoose;
const ObjectId = Schema.Types.ObjectId;

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const EnderecoSchema = new Schema(
  {
    cep: { type: String, trim: true },
    logradouro: { type: String, trim: true },
    numero: { type: String, trim: true },
    complemento: { type: String, trim: true },
    bairro: { type: String, trim: true },
    cidade: { type: String, trim: true },
    uf: { type: String, enum: [...UFS, null] },
  },
  { _id: false }
);

// Todo registro do sistema pertence a um escritório. Isso permite, no futuro,
// atender mais de um escritório no mesmo sistema sem misturar dados.
const campoEscritorio = { type: ObjectId, ref: 'Escritorio', required: true, index: true };

// Dinheiro guardado em reais, sempre arredondado para 2 casas.
const dinheiro = (extra = {}) => ({
  type: Number,
  min: 0,
  set: (v) => (v === null || v === undefined || v === '' ? v : Math.round(Number(v) * 100) / 100),
  ...extra,
});

// Remove campos internos ao enviar para o frontend.
function limparJSON(schema, camposOcultos = []) {
  schema.set('toJSON', {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret) => {
      delete ret.id;
      for (const campo of camposOcultos) delete ret[campo];
      return ret;
    },
  });
}

module.exports = { Schema, ObjectId, UFS, EnderecoSchema, campoEscritorio, dinheiro, limparJSON };
