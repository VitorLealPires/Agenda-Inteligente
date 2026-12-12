const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciar, encerrar, instalar, auth } = require('./ajuda');

describe('usuários e permissões', () => {
  let ctx;
  let admin;
  let advogado;
  before(async () => {
    ctx = await iniciar();
    admin = await instalar(ctx.app);
  });
  after(encerrar);

  test('admin cadastra outro advogado', async () => {
    const res = await ctx.api().post('/usuarios').set(auth(admin.token)).send({
      nome: 'João Advogado', email: 'joao@escritorio.com', senha: 'senha-do-joao', papel: 'advogado',
      oab: { numero: '12345', uf: 'PI' },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.senhaHash, undefined);
    assert.equal(res.body.oab.uf, 'PI');
    const login = await ctx.api().post('/auth/login').send({ email: 'joao@escritorio.com', senha: 'senha-do-joao' });
    assert.equal(login.status, 200);
    advogado = { token: login.body.token, usuario: login.body.usuario };
  });

  test('e-mail duplicado é recusado', async () => {
    const res = await ctx.api().post('/usuarios').set(auth(admin.token)).send({
      nome: 'Outro', email: 'JOAO@escritorio.com', senha: 'senha-qualquer',
    });
    assert.equal(res.status, 409);
  });

  test('advogado não pode cadastrar usuários nem mudar o escritório', async () => {
    const res = await ctx.api().post('/usuarios').set(auth(advogado.token)).send({
      nome: 'X', email: 'x@x.com', senha: 'senha-qualquer',
    });
    assert.equal(res.status, 403);
    const esc = await ctx.api().put('/escritorio').set(auth(advogado.token)).send({ nome: 'Novo nome' });
    assert.equal(esc.status, 403);
  });

  test('todos veem a lista de usuários do escritório', async () => {
    const res = await ctx.api().get('/usuarios').set(auth(advogado.token));
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
  });

  test('o último administrador não pode deixar de ser admin', async () => {
    const res = await ctx.api().put(`/usuarios/${admin.usuario._id}`).set(auth(admin.token)).send({
      nome: admin.usuario.nome, email: admin.usuario.email, papel: 'advogado',
    });
    assert.equal(res.status, 400);
  });

  test('desativar um usuário derruba o login dele na hora', async () => {
    const res = await ctx.api().put(`/usuarios/${advogado.usuario._id}`).set(auth(admin.token)).send({
      nome: 'João Advogado', email: 'joao@escritorio.com', papel: 'advogado', ativo: false,
    });
    assert.equal(res.status, 200);
    assert.equal((await ctx.api().get('/clientes').set(auth(advogado.token))).status, 401);
    const login = await ctx.api().post('/auth/login').send({ email: 'joao@escritorio.com', senha: 'senha-do-joao' });
    assert.equal(login.status, 401);
  });

  test('admin redefine a senha de outro usuário', async () => {
    await ctx.api().put(`/usuarios/${advogado.usuario._id}`).set(auth(admin.token)).send({
      nome: 'João Advogado', email: 'joao@escritorio.com', papel: 'advogado', ativo: true,
    });
    const res = await ctx.api().post(`/usuarios/${advogado.usuario._id}/senha`).set(auth(admin.token))
      .send({ senha: 'senha-provisoria' });
    assert.equal(res.status, 200);
    const login = await ctx.api().post('/auth/login').send({ email: 'joao@escritorio.com', senha: 'senha-provisoria' });
    assert.equal(login.status, 200);
  });

  test('admin edita dados do escritório', async () => {
    const res = await ctx.api().put('/escritorio').set(auth(admin.token)).send({
      nome: 'Advocacia Silva & Souza', cnpj: '11.222.333/0001-81', uf: 'PI', cidade: 'Teresina',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.cnpj, '11222333000181');
    const ruim = await ctx.api().put('/escritorio').set(auth(admin.token)).send({ nome: 'X', cnpj: '123' });
    assert.equal(ruim.status, 400);
  });

  test('histórico de auditoria é só para admin', async () => {
    const res = await ctx.api().get('/painel/auditoria').set(auth(admin.token));
    assert.equal(res.status, 200);
    assert.ok(res.body.itens.some((i) => i.acao === 'setup'));
    assert.ok(res.body.itens.some((i) => i.acao === 'criar' && i.entidade === 'Usuario'));
    const login = await ctx.api().post('/auth/login').send({ email: 'joao@escritorio.com', senha: 'senha-provisoria' });
    assert.equal((await ctx.api().get('/painel/auditoria').set(auth(login.body.token))).status, 403);
  });
});
