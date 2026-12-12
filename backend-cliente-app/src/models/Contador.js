// Sequências numéricas por escritório (ex.: número do recibo por ano).
const mongoose = require('mongoose');
const { Schema, ObjectId } = require('./comum');

const ContadorSchema = new Schema({
  escritorio: { type: ObjectId, ref: 'Escritorio', required: true },
  nome: { type: String, required: true },
  valor: { type: Number, default: 0 },
});

ContadorSchema.index({ escritorio: 1, nome: 1 }, { unique: true });

const Contador = mongoose.model('Contador', ContadorSchema, 'contadores');

// Próximo número da sequência, de forma atômica (dois pagamentos ao mesmo tempo não repetem número).
Contador.proximo = async (escritorio, nome) => {
  const c = await Contador.findOneAndUpdate(
    { escritorio, nome },
    { $inc: { valor: 1 } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  return c.valor;
};

module.exports = Contador;
