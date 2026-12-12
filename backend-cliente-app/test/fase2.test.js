const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const {
  iniciar, encerrar, instalar, criarUsuario, auth, ADMIN, CPF_VALIDO_2, gerarCnj,
} = require('./ajuda');
const { gerarIcs, dobrar, escapar } = require('../src/utils/ics');
const { preencher, montarDados, LACUNA } = require('../src/services/modelos');
const { hojeIso } = require('../src/services/calendario');
const Usuario = require('../src/models/Usuario');

// ---------- Unidade: iCalendar ----------

describe('gerador de iCalendar', () => {
  test('escapa vírgula, ponto e vírgula, barra e quebra de linha', () => {
    assert.equal(escapar('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
  });

  test('dobra linhas longas sem partir letras acentuadas', () => {
    const linha = `SUMMARY:${'ação '.repeat(40)}`;
    const dobrada = dobrar(linha);
    for (const parte of dobrada.split('\r\n')) assert.ok(Buffer.byteLength(parte) <= 75);
    assert.equal(dobrada.split('\r\n').map((p, i) => (i ? p.slice(1) : p)).join(''), linha);
  });

  test('evento com hora e evento de dia inteiro', () => {
    const ics = gerarIcs({
      nome: 'Teste',
      agora: new Date('2026-12-01T12:00:00Z'),
      eventos: [
        { uid: 'a@x', titulo: 'Audiência', inicio: new Date('2026-12-13T17:30:00Z'), alarmeMinutos: 60 },
        { uid: 'b@x', titulo: 'Prazo', inicio: new Date('2026-12-31T00:00:00Z'), diaInteiro: true },
      ],
    });
    assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
    assert.match(ics, /DTSTART:20261213T173000Z\r\nDTEND:20261213T183000Z/);
    assert.match(ics, /TRIGGER:-PT60M/);
    assert.match(ics, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
    assert.match(ics, /END:VCALENDAR\r\n$/);
  });
});

// ---------- Unidade: modelos ----------

describe('preenchimento de modelos', () => {
  const dados = montarDados({
    cliente: { nome: 'Ana Souza', tipoPessoa: 'PF', cpfCnpj: '52998224725' },
    processo: { titulo: 'Ação de alimentos', contrato: { valorFixo: 1500.5 } },
    advogados: [{ nome: 'Maria', oab: { numero: '1234', uf: 'PI' } }],
    escritorio: { nome: 'Escritório', cidade: 'Teresina', uf: 'PI' },
    hoje: '2026-03-01',
  });

  test('troca variáveis e formata CPF, valores e datas', () => {
    const r = preencher('{{cliente.nome}} {{ cliente.cpf_cnpj }} {{contrato.valor}} ({{contrato.valor_extenso}}) {{data.local_e_data}}', dados);
    assert.equal(r.texto, 'Ana Souza 529.982.247-25 R$ 1.500,50 (mil e quinhentos reais e cinquenta centavos) Teresina/PI, 1º de março de 2026');
    assert.deepEqual(r.faltando, []);
  });

  test('variável vazia vira lacuna e é listada; desconhecida fica como está', () => {
    const r = preencher('RG {{cliente.rg}} {{cliente.inventada}}', dados);
    assert.equal(r.texto, `RG ${LACUNA} {{cliente.inventada}}`);
    assert.deepEqual(r.faltando.map((f) => f.chave), ['cliente.rg']);
    assert.deepEqual(r.desconhecidas, ['cliente.inventada']);
  });

  test('blocos condicionais, inclusive aninhados', () => {
    const modelo = '{{#se contrato.valor}}Valor {{contrato.valor}}{{#se contrato.forma_pagamento}} em {{contrato.forma_pagamento}}{{/se}}.{{/se}}'
      + '{{#sem contrato.percentual_exito}} Sem êxito.{{/sem}}{{#se cliente.rg}} RG.{{/se}}';
    const r = preencher(modelo, dados);
    assert.equal(r.texto, 'Valor R$ 1.500,50. Sem êxito.');
    assert.deepEqual(r.faltando, []);
  });

  test('qualificação de pessoa jurídica', () => {
    const pj = montarDados({
      cliente: {
        nome: 'Padaria Boa Ltda', tipoPessoa: 'PJ', cpfCnpj: '11222333000181', representanteLegal: 'Carlos',
        endereco: { logradouro: 'Rua B', numero: '5', cidade: 'Teresina', uf: 'PI' },
      },
      escritorio: {},
      hoje: '2026-03-01',
    });
    assert.equal(
      pj['cliente.qualificacao'],
      'Padaria Boa Ltda, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº 11.222.333/0001-81, com sede em Rua B, nº 5, Teresina/PI, neste ato representada por Carlos'
    );
  });
});

// ---------- Rotas ----------

describe('Fase 2: agenda no celular e modelos de documentos', () => {
  let ctx;
  let admin;
  let colega;
  let outro;
  let assistente;
  let cliente;
  let processo;

  before(async () => {
    ctx = await iniciar();
    admin = await instalar(ctx.app);
    colega = await criarUsuario(ctx.config, { escritorio: admin.escritorio._id, papel: 'advogado' });
    assistente = await criarUsuario(ctx.config, { escritorio: admin.escritorio._id, papel: 'assistente' });
    outro = await criarUsuario(ctx.config);
    await Usuario.updateOne({ _id: admin.usuario._id }, { oab: { numero: '1234', uf: 'PI' } });
    cliente = (await post('/clientes', {
      nome: 'João da Silva', cpfCnpj: CPF_VALIDO_2, nacionalidade: 'brasileiro', estadoCivil: 'casado',
      profissao: 'professor', rg: '123456',
      endereco: { logradouro: 'Rua A', numero: '10', bairro: 'Centro', cidade: 'Teresina', uf: 'PI', cep: '64000-000' },
    })).body;
    processo = (await post('/processos', {
      cliente: cliente._id, titulo: 'Ação de alimentos', parteContraria: 'Pedro', numeroCnj: gerarCnj(7),
      responsaveis: [{ usuario: admin.usuario._id, nome: ADMIN.nome }, { nome: 'Dr. Externo' }],
      contrato: { valorFixo: 3000, formaPagamento: 'entrada + 5x', tipoHonorario: 'fixo' },
    })).body;
    assert.ok(processo._id, JSON.stringify(processo));
  });
  after(encerrar);

  const post = (url, corpo, token = admin.token) => ctx.api().post(url).set(auth(token)).send(corpo);
  const put = (url, corpo, token = admin.token) => ctx.api().put(url).set(auth(token)).send(corpo);
  const patch = (url, corpo, token = admin.token) => ctx.api().patch(url).set(auth(token)).send(corpo);
  const get = (url, token = admin.token) => ctx.api().get(url).set(auth(token));
  const del = (url, token = admin.token) => ctx.api().delete(url).set(auth(token));
  const caminho = (url) => new URL(url).pathname;

  describe('link da agenda (.ics)', () => {
    let url;
    let amanha;

    before(async () => {
      const d = new Date(`${hojeIso()}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 10);
      amanha = d.toISOString().slice(0, 10);
      // Um compromisso meu, um do colega e um prazo meu.
      await post('/compromissos', {
        titulo: 'Audiência de conciliação', tipo: 'audiencia', inicio: `${amanha}T14:30:00-03:00`,
        processo: processo._id, local: 'Fórum, sala 3', participantes: [admin.usuario._id],
      });
      await post('/compromissos', {
        titulo: 'Reunião do colega', tipo: 'reuniao', inicio: `${amanha}T10:00:00-03:00`,
        participantes: [colega.usuario._id],
      });
      const prazo = await post('/prazos', {
        processo: processo._id, descricao: 'Contestação', vencimentoManual: true, dataFim: amanha,
        responsavel: admin.usuario._id, prioridade: 'alta',
      });
      assert.equal(prazo.status, 201, JSON.stringify(prazo.body));
    });

    test('começa desativado', async () => {
      const res = await get('/auth/agenda-feed');
      assert.equal(res.status, 200);
      assert.equal(res.body.ativo, false);
    });

    test('cria o link e só guarda o hash do código', async () => {
      const res = await post('/auth/agenda-feed', { escopo: 'meus' });
      assert.equal(res.status, 201);
      assert.equal(res.body.ativo, true);
      assert.match(res.body.url, /\/agenda\/feed\/[A-Za-z0-9_-]{43}\.ics$/);
      url = res.body.url;
      const codigo = caminho(url).split('/').pop().replace('.ics', '');
      const doBanco = await Usuario.findById(admin.usuario._id).select('+agendaFeed.tokenHash').lean();
      assert.ok(doBanco.agendaFeed.tokenHash);
      assert.notEqual(doBanco.agendaFeed.tokenHash, codigo);
      assert.equal(JSON.stringify(doBanco).includes(codigo), false);
    });

    test('o link funciona sem login e traz só os meus compromissos e prazos', async () => {
      const res = await ctx.api().get(caminho(url));
      assert.equal(res.status, 200);
      assert.match(res.headers['content-type'], /text\/calendar/);
      const ics = res.text;
      assert.match(ics, /SUMMARY:Audiência de conciliação/);
      assert.match(ics, /LOCATION:Fórum\\, sala 3/);
      assert.match(ics, /SUMMARY:❗ Prazo: Contestação — João da Silva/);
      assert.match(ics, new RegExp(`DTSTART;VALUE=DATE:${amanha.replace(/-/g, '')}`));
      assert.doesNotMatch(ics, /Reunião do colega/);
    });

    test('escopo do escritório mostra os compromissos dos colegas, mantendo o link', async () => {
      const res = await patch('/auth/agenda-feed', { escopo: 'escritorio' });
      assert.equal(res.status, 200);
      assert.equal(res.body.escopo, 'escritorio');
      const ics = (await ctx.api().get(caminho(url))).text;
      assert.match(ics, /Reunião do colega/);
    });

    test('prazo cumprido sai da agenda', async () => {
      const lista = await get('/prazos');
      const prazo = lista.body.itens.find((p) => p.descricao === 'Contestação');
      await post(`/prazos/${prazo._id}/cumprir`, {});
      const ics = (await ctx.api().get(caminho(url))).text;
      assert.doesNotMatch(ics, /Contestação/);
    });

    test('trocar o link invalida o antigo', async () => {
      const res = await post('/auth/agenda-feed', { escopo: 'meus' });
      assert.notEqual(res.body.url, url);
      assert.equal((await ctx.api().get(caminho(url))).status, 404);
      assert.equal((await ctx.api().get(caminho(res.body.url))).status, 200);
      url = res.body.url;
    });

    test('usuário desativado perde o link', async () => {
      const r = await post('/auth/agenda-feed', { escopo: 'meus' }, colega.token);
      await Usuario.updateOne({ _id: colega.usuario._id }, { ativo: false });
      assert.equal((await ctx.api().get(caminho(r.body.url))).status, 404);
      await Usuario.updateOne({ _id: colega.usuario._id }, { ativo: true });
    });

    test('desativar apaga o link', async () => {
      const res = await del('/auth/agenda-feed');
      assert.equal(res.body.ativo, false);
      assert.equal((await ctx.api().get(caminho(url))).status, 404);
    });

    test('código inválido ou inexistente dá 404', async () => {
      assert.equal((await ctx.api().get('/agenda/feed/curto.ics')).status, 404);
      assert.equal((await ctx.api().get(`/agenda/feed/${'a'.repeat(43)}.ics`)).status, 404);
    });

    test('exige login para criar o link', async () => {
      assert.equal((await ctx.api().post('/auth/agenda-feed').send({})).status, 401);
    });
  });

  describe('modelos de documentos', () => {
    let meuModelo;

    test('lista os modelos padrão, as categorias e as variáveis', async () => {
      const res = await get('/modelos');
      assert.equal(res.status, 200);
      assert.ok(res.body.padrao.some((m) => m._id === 'padrao-procuracao'));
      assert.ok(res.body.variaveis.some((v) => v.chave === 'cliente.qualificacao'));
      assert.equal(res.body.padrao[0].conteudo, undefined); // conteúdo só no detalhe
    });

    test('gera a procuração do processo com os advogados responsáveis', async () => {
      const res = await post('/modelos/padrao-procuracao/gerar', { processo: processo._id });
      assert.equal(res.status, 200, JSON.stringify(res.body));
      assert.match(res.body.texto, /OUTORGANTE:\*\* João da Silva, brasileiro, casado, professor, RG nº 123456, CPF nº 111\.444\.777-35, com endereço em Rua A, nº 10, Centro, Teresina\/PI, CEP 64000-000\./);
      assert.match(res.body.texto, /Maria Advogada, OAB\/PI nº 1234; e Dr\. Externo/);
      assert.match(res.body.texto, /FINALIDADE:\*\* Ação de alimentos, em face de Pedro, processo nº \d{7}-/);
      assert.equal(res.body.titulo, 'Procuração ad judicia et extra — João da Silva');
      assert.ok(res.body.avisos.some((a) => /OAB.*Dr\. Externo/.test(a)));
      assert.deepEqual(res.body.desconhecidas, []);
    });

    test('contrato de honorários usa o valor e a forma de pagamento', async () => {
      const res = await post('/modelos/padrao-contrato-honorarios/gerar', {
        processo: processo._id, advogados: [admin.usuario._id],
      });
      assert.equal(res.status, 200);
      assert.match(res.body.texto, /honorários de R\$ 3\.000,00 \(três mil reais\), da seguinte forma: entrada \+ 5x\./);
      assert.doesNotMatch(res.body.texto, /caso de êxito/);
      assert.doesNotMatch(res.body.texto, /\{\{/);
    });

    test('só com o cliente, os dados do processo viram lacunas', async () => {
      const res = await post('/modelos/padrao-procuracao/gerar', { cliente: cliente._id });
      assert.equal(res.status, 200);
      assert.match(res.body.texto, /FINALIDADE:\*\* _{10}\.\n/);
      assert.equal(res.body.advogados[0].nome, ADMIN.nome); // quem gerou
    });

    test('valida cliente, processo e advogados', async () => {
      assert.equal((await post('/modelos/padrao-procuracao/gerar', {})).status, 400);
      const outroCliente = (await post('/clientes', { nome: 'Outra Pessoa' })).body;
      const misturado = await post('/modelos/padrao-procuracao/gerar', { cliente: outroCliente._id, processo: processo._id });
      assert.equal(misturado.status, 400);
      const advDeFora = await post('/modelos/padrao-procuracao/gerar', { cliente: cliente._id, advogados: [outro.usuario._id] });
      assert.equal(advDeFora.status, 400);
    });

    test('cria, edita e gera um modelo do escritório', async () => {
      const criado = await post('/modelos', {
        nome: 'Declaração simples', categoria: 'declaracao', conteudo: '# DECLARAÇÃO\n\n{{cliente.nome}} declara {{cliente.profissao}}.',
      }, assistente.token);
      assert.equal(criado.status, 201);
      meuModelo = criado.body;
      const editado = await put(`/modelos/${meuModelo._id}`, { ...meuModelo, conteudo: 'Eu, {{cliente.nome_maiusculo}}.' });
      assert.equal(editado.status, 200);
      const gerado = await post(`/modelos/${meuModelo._id}/gerar`, { cliente: cliente._id });
      assert.equal(gerado.body.texto, 'Eu, JOÃO DA SILVA.');
      const detalhe = await get(`/modelos/${meuModelo._id}`);
      assert.equal(detalhe.body.conteudo, 'Eu, {{cliente.nome_maiusculo}}.');
    });

    test('modelo padrão não pode ser alterado nem excluído', async () => {
      const detalhe = await get('/modelos/padrao-procuracao');
      assert.ok(detalhe.body.conteudo.includes('{{cliente.qualificacao}}'));
      assert.equal((await put('/modelos/padrao-procuracao', { nome: 'x', conteudo: 'y' })).status, 400);
      assert.equal((await del('/modelos/padrao-procuracao')).status, 400);
    });

    test('outro escritório não vê nem usa o modelo', async () => {
      assert.equal((await get(`/modelos/${meuModelo._id}`, outro.token)).status, 404);
      const lista = await get('/modelos', outro.token);
      assert.equal(lista.body.escritorio.length, 0);
      assert.equal((await post('/modelos/padrao-procuracao/gerar', { cliente: cliente._id }, outro.token)).status, 400);
    });

    test('assistente não exclui; advogado exclui', async () => {
      assert.equal((await del(`/modelos/${meuModelo._id}`, assistente.token)).status, 403);
      assert.equal((await del(`/modelos/${meuModelo._id}`, colega.token)).status, 200);
      assert.equal((await get(`/modelos/${meuModelo._id}`)).status, 404);
    });
  });
});
