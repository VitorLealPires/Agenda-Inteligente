const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const {
  iniciar, encerrar, instalar, auth, ADMIN, SETUP_TOKEN,
} = require('./ajuda');
const Usuario = require('../src/models/Usuario');
const Auditoria = require('../src/models/Auditoria');
const { criarApp } = require('../src/app');

describe('instalação inicial e login', () => {
  let ctx;
  let admin;
  before(async () => { ctx = await iniciar(); });
  after(encerrar);

  test('/saude responde sem login', async () => {
    const res = await ctx.api().get('/saude');
    assert.equal(res.status, 200);
    assert.equal(res.body.banco, 'conectado');
  });

  test('status indica que a instalação é necessária', async () => {
    const res = await ctx.api().get('/setup/status');
    assert.deepEqual(res.body, { necessario: true, habilitado: true });
  });

  test('instalação recusa código errado', async () => {
    const res = await ctx.api().post('/setup').send({
      token: 'errado', escritorio: { nome: 'X' }, admin: ADMIN,
    });
    assert.equal(res.status, 403);
    assert.equal(await Usuario.countDocuments(), 0);
  });

  test('instalação valida os dados', async () => {
    const res = await ctx.api().post('/setup').send({
      token: SETUP_TOKEN, escritorio: { nome: '' }, admin: { ...ADMIN, senha: '123' },
    });
    assert.equal(res.status, 400);
    const campos = res.body.detalhes.map((d) => d.campo);
    assert.ok(campos.includes('escritorio.nome'));
    assert.ok(campos.includes('admin.senha'));
  });

  test('instalação cria escritório e administrador já logado', async () => {
    admin = await instalar(ctx.app);
    assert.ok(admin.token);
    assert.equal(admin.usuario.papel, 'admin');
    assert.equal(admin.usuario.senhaHash, undefined, 'hash da senha não pode vazar');
    assert.equal(admin.escritorio.nome, 'Escritório Teste');
  });

  test('instalação não pode ser repetida', async () => {
    const res = await ctx.api().post('/setup').send({
      token: SETUP_TOKEN, escritorio: { nome: 'Invasor' }, admin: { ...ADMIN, email: 'outro@x.com' },
    });
    assert.equal(res.status, 409);
    const status = await ctx.api().get('/setup/status');
    assert.equal(status.body.necessario, false);
  });

  test('cadastro público de usuário não existe mais', async () => {
    const res = await ctx.api().post('/auth/register').send({ login: 'x', senha: 'y' });
    assert.equal(res.status, 404);
  });

  test('login com senha errada devolve mensagem genérica e registra tentativa', async () => {
    const errada = await ctx.api().post('/auth/login').send({ email: ADMIN.email, senha: 'errada' });
    const inexistente = await ctx.api().post('/auth/login').send({ email: 'ninguem@x.com', senha: 'errada' });
    assert.equal(errada.status, 401);
    assert.equal(inexistente.status, 401);
    assert.equal(errada.body.message, inexistente.body.message);
    assert.equal(await Auditoria.countDocuments({ acao: 'login_falhou' }), 1);
  });

  test('login aceita e-mail com maiúsculas e devolve perfil', async () => {
    const res = await ctx.api().post('/auth/login').send({ email: ' MARIA@Escritorio.com ', senha: ADMIN.senha });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    assert.equal(res.body.usuario.email, ADMIN.email);
    assert.equal(res.body.escritorio.nome, 'Escritório Teste');
  });

  test('login rejeita objetos no lugar de texto (injeção NoSQL)', async () => {
    const res = await ctx.api().post('/auth/login').send({ email: { $gt: '' }, senha: { $gt: '' } });
    assert.equal(res.status, 400);
  });

  test('rotas protegidas exigem token', async () => {
    assert.equal((await ctx.api().get('/clientes')).status, 401);
    assert.equal((await ctx.api().get('/clientes').set('Authorization', 'Bearer lixo')).status, 401);
  });

  test('token forjado com a chave antiga do código não funciona', async () => {
    const forjado = jwt.sign({ sub: admin.usuario._id, esc: admin.escritorio._id, v: 0 }, 'sua_chave_secreta');
    const res = await ctx.api().get('/clientes').set(auth(forjado));
    assert.equal(res.status, 401);
  });

  test('/auth/me devolve o usuário logado', async () => {
    const res = await ctx.api().get('/auth/me').set(auth(admin.token));
    assert.equal(res.status, 200);
    assert.equal(res.body.usuario.nome, ADMIN.nome);
  });

  test('trocar senha exige a senha atual e invalida o token antigo', async () => {
    const errada = await ctx.api().post('/auth/trocar-senha').set(auth(admin.token))
      .send({ senhaAtual: 'errada', novaSenha: 'nova-senha-456' });
    assert.equal(errada.status, 400);

    const res = await ctx.api().post('/auth/trocar-senha').set(auth(admin.token))
      .send({ senhaAtual: ADMIN.senha, novaSenha: 'nova-senha-456' });
    assert.equal(res.status, 200);
    assert.equal((await ctx.api().get('/auth/me').set(auth(admin.token))).status, 401);
    assert.equal((await ctx.api().get('/auth/me').set(auth(res.body.token))).status, 200);
    admin.token = res.body.token;

    const login = await ctx.api().post('/auth/login').send({ email: ADMIN.email, senha: 'nova-senha-456' });
    assert.equal(login.status, 200);
  });

  test('sair de todos os dispositivos invalida os tokens', async () => {
    const res = await ctx.api().post('/auth/sair-de-todos').set(auth(admin.token));
    assert.equal(res.status, 200);
    assert.equal((await ctx.api().get('/auth/me').set(auth(admin.token))).status, 401);
  });

  test('limita tentativas de login (força bruta)', async () => {
    const app = criarApp(ctx.config, { limiteTentativasLogin: 3 });
    for (let i = 0; i < 3; i++) {
      // eslint-disable-next-line no-await-in-loop
      await request(app).post('/auth/login').send({ email: ADMIN.email, senha: 'x' });
    }
    const res = await request(app).post('/auth/login').send({ email: ADMIN.email, senha: 'nova-senha-456' });
    assert.equal(res.status, 429);
  });
});

describe('instalação sem SETUP_TOKEN configurado', () => {
  let ctx;
  before(async () => { ctx = await iniciar({ env: { SETUP_TOKEN: '' } }); });
  after(encerrar);

  test('fica desabilitada', async () => {
    const status = await ctx.api().get('/setup/status');
    assert.deepEqual(status.body, { necessario: true, habilitado: false });
    const res = await ctx.api().post('/setup').send({ token: 'qualquer', escritorio: { nome: 'X' }, admin: ADMIN });
    assert.equal(res.status, 403);
  });
});
