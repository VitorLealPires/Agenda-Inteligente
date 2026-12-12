const mongoose = require('mongoose');
const modelos = require('./models');
const { executarMigracoes } = require('./migrations');

// Índices são criados manualmente DEPOIS das migrações, para não tentar
// criar índices novos em coleções antigas que ainda serão renomeadas.
mongoose.set('autoIndex', false);
mongoose.set('strictQuery', true);

async function conectar(uri, { log = console.log } = {}) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  await executarMigracoes(mongoose.connection.db, log);
  await Promise.all(Object.values(modelos).map((m) => m.createIndexes()));
  return mongoose.connection;
}

async function desconectar() {
  await mongoose.disconnect();
}

module.exports = { conectar, desconectar };
