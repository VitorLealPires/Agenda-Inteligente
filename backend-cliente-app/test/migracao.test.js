const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { configTeste, encerrar } = require('./ajuda');
const { conectar, desconectar } = require('../src/db');

describe('migração das coleções antigas', () => {
  after(encerrar);

  test('renomeia clientes/acaos/usuarios antigos para legado_* sem perder dados', async () => {
    const { mongoUri } = configTeste();

    // Simula o banco da primeira versão do sistema.
    await mongoose.connect(mongoUri);
    const db = mongoose.connection.db;
    await db.collection('usuarios').insertOne({ login: 'antigo', senha: 'hash' });
    await db.collection('usuarios').createIndex({ login: 1 }, { unique: true });
    await db.collection('clientes').insertMany([{ nome: 'Cliente antigo', cpf: '123' }]);
    await db.collection('acaos').insertOne({ tipoAcao: 'Trabalhista' });
    await mongoose.disconnect();

    await conectar(mongoUri, { log: () => {} });
    const nomes = (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name);
    const legado = nomes.filter((n) => n.startsWith('legado_'));
    assert.equal(legado.length, 3, `coleções: ${nomes.join(', ')}`);
    const legadoUsuarios = legado.find((n) => n.startsWith('legado_usuarios'));
    assert.equal(await mongoose.connection.db.collection(legadoUsuarios).countDocuments(), 1);

    // O índice antigo "login" não atrapalha mais: dá para criar vários usuários novos.
    const Usuario = require('../src/models/Usuario');
    const esc = new mongoose.Types.ObjectId();
    await Usuario.create({ escritorio: esc, nome: 'A', email: 'a@a.com', senhaHash: 'x' });
    await Usuario.create({ escritorio: esc, nome: 'B', email: 'b@b.com', senhaHash: 'x' });

    // Rodar de novo não renomeia os dados novos.
    await desconectar();
    await conectar(mongoUri, { log: () => {} });
    assert.equal(await Usuario.countDocuments(), 2);
    await mongoose.connection.dropDatabase();
    await desconectar();
  });

  test('coleção antiga vazia é removida (junto com o índice antigo)', async () => {
    const { mongoUri } = configTeste();
    await mongoose.connect(mongoUri);
    await mongoose.connection.db.createCollection('usuarios');
    await mongoose.connection.db.collection('usuarios').createIndex({ login: 1 }, { unique: true });
    await mongoose.disconnect();

    await conectar(mongoUri, { log: () => {} });
    const nomes = (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name);
    assert.ok(!nomes.some((n) => n.startsWith('legado_')));
    const indices = await mongoose.connection.db.collection('usuarios').indexes();
    assert.ok(!indices.some((i) => i.name === 'login_1'));
  });
});
