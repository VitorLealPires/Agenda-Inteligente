const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const {
  iniciar, encerrar, instalar, criarUsuario, auth, ADMIN, CPF_VALIDO_2,
} = require('./ajuda');
const { hojeIso, somarDias, iso } = require('../src/services/calendario');
const { criarEnviador, URL_BREVO } = require('../src/services/email');
const { lerEnv } = require('../src/config/env');
const AvisoEnviado = require('../src/models/AvisoEnviado');
const Usuario = require('../src/models/Usuario');

const AVISOS_TOKEN = crypto.randomBytes(24).toString('hex');
const diaRel = (n) => iso(somarDias(hojeIso(), n));

describe('configuração dos avisos', () => {
  const base = { MONGO_URI: 'mongodb://x', JWT_SECRET: 'x'.repeat(40) };

  test('sem chave do Brevo o e-mail fica desligado', () => {
    const c = lerEnv(base);
    assert.equal(c.email.brevoApiKey, null);
    assert.equal(criarEnviador(c.email), null);
  });

  test('chave do Brevo exige o remetente', () => {
    assert.throws(() => lerEnv({ ...base, BREVO_API_KEY: 'k' }), /EMAIL_REMETENTE/);
  });

  test('AVISOS_TOKEN curto é recusado', () => {
    assert.throws(() => lerEnv({ ...base, AVISOS_TOKEN: 'curto' }), /AVISOS_TOKEN/);
  });

  test('enviador chama a API do Brevo com a chave e o remetente', async () => {
    const chamadas = [];
    const enviar = criarEnviador(
      { brevoApiKey: 'chave', remetente: 'esc@gmail.com', nomeRemetente: 'Escritório' },
      { fetch: async (url, opcoes) => { chamadas.push({ url, opcoes }); return { ok: true, json: async () => ({ messageId: '1' }) }; } }
    );
    await enviar({ para: 'a@b.com', nome: 'Ana', assunto: 'Oi', html: '<p>Oi</p>', texto: 'Oi' });
    assert.equal(chamadas[0].url, URL_BREVO);
    assert.equal(chamadas[0].opcoes.headers['api-key'], 'chave');
    const corpo = JSON.parse(chamadas[0].opcoes.body);
    assert.deepEqual(corpo.sender, { email: 'esc@gmail.com', name: 'Escritório' });
    assert.deepEqual(corpo.to, [{ email: 'a@b.com', name: 'Ana' }]);
  });

  test('erro do Brevo vira exceção', async () => {
    const enviar = criarEnviador(
      { brevoApiKey: 'chave', remetente: 'esc@gmail.com' },
      { fetch: async () => ({ ok: false, status: 401, text: async () => 'unauthorized' }) }
    );
    await assert.rejects(enviar({ para: 'a@b.com', assunto: 'x', html: 'x', texto: 'x' }), /401/);
  });
});

describe('avisos de prazo por e-mail', () => {
  let ctx;
  let admin;
  let colega;
  let processo;
  let enviados;
  let falhar;

  const enviarEmail = async (msg) => {
    if (falhar) throw new Error('Brevo fora do ar');
    enviados.push(msg);
  };

  before(async () => {
    ctx = await iniciar({ env: { AVISOS_TOKEN }, enviarEmail });
    admin = await instalar(ctx.app);
    colega = await criarUsuario(ctx.config, { escritorio: admin.escritorio._id, papel: 'advogado' });
    const cliente = (await post('/clientes', { nome: 'João <Silva>', cpfCnpj: CPF_VALIDO_2 })).body;
    processo = (await post('/processos', {
      cliente: cliente._id, titulo: 'Ação de cobrança',
      responsaveis: [{ usuario: admin.usuario._id, nome: ADMIN.nome, percentual: 100 }],
    })).body;

    const prazo = (descricao, dias, extra = {}) => post('/prazos', {
      processo: processo._id, descricao, vencimentoManual: true, dataFim: diaRel(dias), ...extra,
    });
    await prazo('Contestação', 0, { responsavel: admin.usuario._id, prioridade: 'alta' });
    await prazo('Réplica', -2, { responsavel: admin.usuario._id });
    await prazo('Recurso', 2); // sem responsável: vai para quem cadastrou (admin)
    await prazo('Memoriais', 10, { responsavel: admin.usuario._id }); // longe demais
    await prazo('Embargos', 1, { responsavel: colega.usuario._id });
    const cumprido = (await prazo('Cumprido', 0, { responsavel: admin.usuario._id })).body;
    await ctx.api().post(`/prazos/${cumprido._id}/cumprir`).set(auth(admin.token)).send({});
  });
  after(encerrar);

  beforeEach(async () => {
    enviados = [];
    falhar = false;
    await AvisoEnviado.deleteMany({});
  });

  const post = (url, corpo, token = admin.token) => ctx.api().post(url).set(auth(token)).send(corpo);
  const executar = (token = AVISOS_TOKEN) => ctx.api().post('/avisos/executar').set(auth(token)).send();

  test('o agendador precisa do código certo', async () => {
    assert.equal((await ctx.api().post('/avisos/executar').send()).status, 401);
    assert.equal((await executar('x'.repeat(48))).status, 401);
    assert.equal((await executar(admin.token)).status, 401);
    assert.equal(enviados.length, 0);
  });

  test('cada um recebe só os próprios prazos: atrasados, de hoje e dos próximos dias', async () => {
    const res = await executar();
    assert.equal(res.status, 200);
    assert.equal(res.body.enviados, 2);
    assert.equal(res.body.data, hojeIso());

    const doAdmin = enviados.find((e) => e.para === ADMIN.email);
    assert.match(doAdmin.assunto, /1 atrasado, 1 vence hoje, 1 nos próximos dias/);
    assert.match(doAdmin.texto, /Contestação \[prioridade alta\]: vence hoje/);
    assert.match(doAdmin.texto, /Réplica: venceu .* \(há 2 dias\)/);
    assert.match(doAdmin.texto, /Recurso: vence .* \(em 2 dias\)/);
    assert.doesNotMatch(doAdmin.texto, /Memoriais|Embargos|Cumprido/);
    // Texto do usuário é escapado no HTML.
    assert.match(doAdmin.html, /João &lt;Silva&gt;/);
    assert.match(doAdmin.html, new RegExp(`/processos/${processo._id}`));

    const doColega = enviados.find((e) => e.para === colega.usuario.email);
    assert.match(doColega.texto, /Embargos: vence amanhã/);
    assert.doesNotMatch(doColega.texto, /Contestação/);
  });

  test('rodar de novo no mesmo dia não repete o e-mail', async () => {
    await executar();
    const res = await executar();
    assert.equal(res.body.enviados, 0);
    assert.equal(res.body.jaEnviados, 2);
    assert.equal(enviados.length, 2);
  });

  test('se o envio falhar, a próxima execução tenta de novo', async () => {
    falhar = true;
    const r1 = await executar();
    assert.equal(r1.body.falhas, 2);
    assert.equal(await AvisoEnviado.countDocuments(), 0);
    falhar = false;
    const r2 = await executar();
    assert.equal(r2.body.enviados, 2);
  });

  test('preferências: desligar, mudar os dias e validar', async () => {
    const get = await ctx.api().get('/auth/avisos').set(auth(admin.token));
    assert.deepEqual(get.body, { email: true, diasAntes: 3, enderecoEmail: ADMIN.email, servicoAtivo: true });

    const invalido = await ctx.api().put('/auth/avisos').set(auth(admin.token)).send({ email: true, diasAntes: 40 });
    assert.equal(invalido.status, 400);

    const desliga = await ctx.api().put('/auth/avisos').set(auth(colega.token)).send({ email: false, diasAntes: 3 });
    assert.equal(desliga.status, 200);
    assert.equal(desliga.body.email, false);

    const mais = await ctx.api().put('/auth/avisos').set(auth(admin.token)).send({ email: true, diasAntes: 15 });
    assert.equal(mais.body.diasAntes, 15);

    const res = await executar();
    assert.equal(res.body.enviados, 1);
    assert.equal(res.body.desativados, 1);
    assert.match(enviados[0].texto, /Memoriais/);

    await Usuario.updateMany({}, { $unset: { avisos: 1 } });
  });

  test('usuário sem prazos não recebe e-mail', async () => {
    await criarUsuario(ctx.config, { escritorio: admin.escritorio._id });
    const res = await executar();
    assert.equal(res.body.enviados, 2);
    assert.ok(res.body.semPrazos >= 1);
  });

  test('e-mail de teste vai só para o próprio usuário', async () => {
    const res = await post('/auth/avisos/teste', {}, colega.token);
    assert.equal(res.status, 200);
    assert.equal(enviados.length, 1);
    assert.equal(enviados[0].para, colega.usuario.email);
    assert.match(enviados[0].assunto, /^\[Teste\]/);
    // Teste não conta como o aviso do dia.
    assert.equal(await AvisoEnviado.countDocuments(), 0);
  });
});

describe('avisos sem configuração', () => {
  let ctx;
  let admin;
  before(async () => {
    ctx = await iniciar();
    admin = await instalar(ctx.app);
  });
  after(encerrar);

  test('sem AVISOS_TOKEN o disparo fica desligado', async () => {
    const res = await ctx.api().post('/avisos/executar').set(auth(AVISOS_TOKEN)).send();
    assert.equal(res.status, 503);
  });

  test('sem Brevo, a tela avisa e o teste é recusado', async () => {
    const get = await ctx.api().get('/auth/avisos').set(auth(admin.token));
    assert.equal(get.body.servicoAtivo, false);
    const res = await ctx.api().post('/auth/avisos/teste').set(auth(admin.token)).send();
    assert.equal(res.status, 503);
  });
});
