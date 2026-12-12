const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const {
  iniciar, encerrar, instalar, criarUsuario, auth, ADMIN, CPF_VALIDO, CPF_VALIDO_2,
} = require('./ajuda');
const { crc16 } = require('../src/utils/pix');
const { hojeIso } = require('../src/services/calendario');

describe('Fase 1: prazos, agenda, financeiro, Pix e recibo', () => {
  let ctx;
  let admin;
  let cliente;
  let processo;
  let outro; // usuário de outro escritório
  let assistente;

  before(async () => {
    ctx = await iniciar();
    admin = await instalar(ctx.app);
    outro = await criarUsuario(ctx.config);
    assistente = await criarUsuario(ctx.config, { escritorio: admin.escritorio._id, papel: 'assistente' });
    cliente = (await post('/clientes', {
      nome: 'João da Silva', cpfCnpj: CPF_VALIDO_2, telefones: [{ numero: '(86) 99999-8888', whatsapp: true }],
    })).body;
    processo = (await post('/processos', {
      cliente: cliente._id, titulo: 'Ação de cobrança',
      responsaveis: [{ usuario: admin.usuario._id, nome: ADMIN.nome, percentual: 100 }],
    })).body;
  });
  after(encerrar);

  const post = (url, corpo, token = admin.token) => ctx.api().post(url).set(auth(token)).send(corpo);
  const put = (url, corpo, token = admin.token) => ctx.api().put(url).set(auth(token)).send(corpo);
  const get = (url, token = admin.token) => ctx.api().get(url).set(auth(token));
  const del = (url, token = admin.token) => ctx.api().delete(url).set(auth(token));

  // ---------- Dados de recebimento ----------

  describe('dados de recebimento (Pix)', () => {
    const dados = {
      senhaAtual: ADMIN.senha, cpf: CPF_VALIDO, tipoChave: 'cpf', chave: '529.982.247-25',
      nomeRecebedor: 'Maria Advogada', cidade: 'Teresina',
    };

    test('exige a senha correta', async () => {
      const res = await put('/auth/recebimento', { ...dados, senhaAtual: 'errada' });
      assert.equal(res.status, 400);
      assert.equal(res.body.detalhes[0].campo, 'senhaAtual');
    });

    test('recusa chave que não combina com o tipo', async () => {
      const res = await put('/auth/recebimento', { ...dados, chave: '123.456.789-00' });
      assert.equal(res.status, 400);
      assert.equal(res.body.detalhes[0].campo, 'chave');
    });

    test('salva a chave normalizada e registra no histórico', async () => {
      const res = await put('/auth/recebimento', dados);
      assert.equal(res.status, 200);
      assert.equal(res.body.usuario.recebimento.chave, '52998224725');
      const me = await get('/auth/me');
      assert.equal(me.body.usuario.recebimento.nomeRecebedor, 'Maria Advogada');
      const historico = await get('/painel/auditoria');
      assert.ok(historico.body.itens.some((i) => i.resumo === 'Alterou a própria chave Pix'));
    });

    test('gera QR de teste com a própria chave', async () => {
      const res = await get('/auth/recebimento/pix-teste?valor=1');
      assert.equal(res.status, 200);
      assert.ok(res.body.payload.includes('011152998224725'));
      assert.ok(res.body.payload.includes('54041.00'));
      assert.equal((await get('/auth/recebimento/pix-teste', assistente.token)).status, 400);
    });

    test('colegas não veem a chave nem o CPF, só se há Pix cadastrado', async () => {
      const res = await get('/usuarios', assistente.token);
      const maria = res.body.find((u) => u._id === admin.usuario._id);
      assert.equal(maria.temPix, true);
      assert.equal(maria.recebimento, undefined);
    });
  });

  // ---------- Feriados e prazos ----------

  describe('feriados e prazos', () => {
    let prazo;

    test('lista feriados nacionais do ano', async () => {
      const res = await get('/feriados?ano=2026');
      assert.equal(res.status, 200);
      assert.ok(res.body.feriados.find((f) => f.data === '2026-04-03' && f.descricao === 'Sexta-feira Santa'));
      assert.ok(res.body.opcionais.length >= 5);
    });

    test('simula o cálculo do prazo', async () => {
      const res = await get('/prazos/calcular?dataPublicacao=2026-03-06&dias=15');
      assert.equal(res.status, 200);
      assert.equal(res.body.dataFim, '2026-03-27');
    });

    test('feriado cadastrado pelo escritório entra no cálculo', async () => {
      const f = await post('/feriados', { data: '2026-03-10', descricao: 'Suspensão TJ', abrangencia: 'tribunal' });
      assert.equal(f.status, 201);
      const res = await get('/prazos/calcular?dataPublicacao=2026-03-06&dias=15');
      assert.equal(res.body.dataFim, '2026-03-30');
      assert.ok(res.body.diasNaoUteis.some((d) => d.motivo === 'Suspensão TJ'));
      await del(`/feriados/${f.body._id}`);
    });

    test('feriados opcionais do escritório entram no cálculo', async () => {
      const esc = (await get('/escritorio')).body;
      const res = await put('/escritorio', { nome: esc.nome, uf: esc.uf, cidade: esc.cidade, feriadosOpcionais: ['quinta_santa'] });
      assert.equal(res.status, 200);
      const calc = await get('/prazos/calcular?dataPublicacao=2026-03-30&dias=5');
      assert.equal(calc.body.dataFim, '2026-04-08');
      await put('/escritorio', { nome: esc.nome, uf: esc.uf, cidade: esc.cidade, feriadosOpcionais: [] });
    });

    test('cria prazo com vencimento calculado', async () => {
      const res = await post('/prazos', {
        processo: processo._id, descricao: 'Contestação', dataPublicacao: '2026-03-06', dias: 15,
        responsavel: admin.usuario._id,
      });
      assert.equal(res.status, 201);
      assert.equal(res.body.dataFim.slice(0, 10), '2026-03-27');
      assert.equal(res.body.cliente, cliente._id);
      assert.equal(res.body.processo.titulo, 'Ação de cobrança');
      prazo = res.body;
    });

    test('sem data de publicação nem vencimento manual dá erro no campo', async () => {
      const res = await post('/prazos', { processo: processo._id, descricao: 'Réplica', dias: 15 });
      assert.equal(res.status, 400);
      assert.deepEqual(res.body.detalhes.map((d) => d.campo), ['dataPublicacao']);
    });

    test('aceita vencimento manual', async () => {
      const res = await post('/prazos', {
        processo: processo._id, descricao: 'Manifestação', vencimentoManual: true, dataFim: hojeIso(),
      });
      assert.equal(res.status, 201);
      assert.equal(res.body.situacao, 'hoje');
    });

    test('lista pendentes, cumpre e reabre', async () => {
      let lista = await get('/prazos');
      assert.equal(lista.body.total, 2);
      assert.equal(lista.body.itens[0].descricao, 'Contestação'); // ordenado por vencimento
      assert.equal(lista.body.itens[0].situacao, 'atrasado');

      const cumprido = await post(`/prazos/${prazo._id}/cumprir`);
      assert.equal(cumprido.body.status, 'cumprido');
      assert.equal(cumprido.body.cumpridoPor.nome, ADMIN.nome);
      lista = await get('/prazos');
      assert.equal(lista.body.total, 1);
      assert.equal((await get('/prazos?status=todos')).body.total, 2);

      const reaberto = await post(`/prazos/${prazo._id}/reabrir`);
      assert.equal(reaberto.body.status, 'pendente');
      assert.equal(reaberto.body.cumpridoEm, undefined);
    });

    test('não aceita processo de outro escritório', async () => {
      const res = await post('/prazos', { processo: processo._id, descricao: 'X', dataPublicacao: '2026-03-06', dias: 5 }, outro.token);
      assert.equal(res.status, 400);
      assert.equal(res.body.detalhes[0].campo, 'processo');
    });

    test('assistente não exclui prazo', async () => {
      assert.equal((await del(`/prazos/${prazo._id}`, assistente.token)).status, 403);
    });
  });

  // ---------- Agenda ----------

  describe('agenda', () => {
    test('cria audiência ligada ao processo e ao cliente', async () => {
      const res = await post('/compromissos', {
        titulo: 'Audiência de conciliação', tipo: 'audiencia', inicio: '2026-04-15T13:00:00.000Z',
        fim: '2026-04-15T14:00:00.000Z', processo: processo._id, participantes: [admin.usuario._id],
        link: 'https://meet.exemplo.com/abc',
      });
      assert.equal(res.status, 201);
      assert.equal(res.body.cliente.nome, 'João da Silva');
      assert.equal(res.body.participantes[0].nome, ADMIN.nome);
    });

    test('recusa fim antes do início e link inválido', async () => {
      const res = await post('/compromissos', {
        titulo: 'X', inicio: '2026-04-15T13:00:00.000Z', fim: '2026-04-15T12:00:00.000Z', link: 'nao-e-link',
      });
      assert.equal(res.status, 400);
      assert.deepEqual(res.body.detalhes.map((d) => d.campo).sort(), ['fim', 'link']);
    });

    test('filtra por período', async () => {
      const abril = await get('/compromissos?de=2026-04-01T00:00:00Z&ate=2026-04-30T23:59:59Z');
      assert.equal(abril.body.itens.length, 1);
      const maio = await get('/compromissos?de=2026-05-01T00:00:00Z&ate=2026-05-31T23:59:59Z');
      assert.equal(maio.body.itens.length, 0);
    });

    test('outro escritório não vê a agenda', async () => {
      const res = await get('/compromissos', outro.token);
      assert.equal(res.body.itens.length, 0);
    });
  });

  // ---------- Financeiro ----------

  describe('financeiro, Pix e recibo', () => {
    let parcelas;

    test('parcela honorários dividindo os centavos e ajustando o fim do mês', async () => {
      const res = await post('/lancamentos/parcelar', {
        processo: processo._id, valorTotal: 1000, parcelas: 3, primeiroVencimento: '2027-01-31',
      });
      assert.equal(res.status, 201);
      parcelas = res.body.itens;
      assert.deepEqual(parcelas.map((p) => p.valor), [333.34, 333.33, 333.33]);
      assert.deepEqual(parcelas.map((p) => p.vencimento.slice(0, 10)), ['2027-01-31', '2027-02-28', '2027-03-31']);
      assert.deepEqual(parcelas.map((p) => p.parcela.numero), [1, 2, 3]);
      assert.ok(parcelas.every((p) => p.recebedor === admin.usuario._id && p.cliente === cliente._id));
      assert.equal(parcelas[0].descricao, 'Honorários — Ação de cobrança');
    });

    test('parcelamento com entrada', async () => {
      const res = await post('/lancamentos/parcelar', {
        processo: processo._id, valorTotal: 500, entrada: 200, vencimentoEntrada: '2026-01-10', parcelas: 2,
        primeiroVencimento: '2026-02-10', descricao: 'Consulta e acompanhamento', categoria: 'consulta',
      });
      assert.equal(res.status, 201);
      assert.deepEqual(res.body.itens.map((p) => p.valor), [200, 150, 150]);
      assert.equal(res.body.itens[0].descricao, 'Consulta e acompanhamento — entrada');
    });

    test('gera o Pix com a chave do advogado e mensagem para o WhatsApp', async () => {
      const res = await get(`/lancamentos/${parcelas[0]._id}/pix`);
      assert.equal(res.status, 200);
      assert.ok(res.body.payload.includes('011152998224725'));
      assert.ok(res.body.payload.includes('5406333.34'));
      assert.equal(res.body.payload.slice(-4), crc16(res.body.payload.slice(0, -4)));
      assert.ok(res.body.qrSvg.startsWith('<svg'));
      assert.equal(res.body.recebedor.chaveMascarada, '***.982.247-**');
      assert.equal(res.body.telefoneWhatsapp, '+5586999998888');
      assert.match(res.body.mensagem, /Olá, João!/);
      assert.ok(res.body.mensagem.includes(res.body.payload));
    });

    test('Pix explica quando o advogado não cadastrou a chave', async () => {
      const l = await post('/lancamentos', {
        tipo: 'receita', descricao: 'Consulta', valor: 150, vencimento: '2026-05-01', recebedor: assistente.usuario._id,
      });
      const res = await get(`/lancamentos/${l.body._id}/pix`);
      assert.equal(res.status, 400);
      assert.match(res.body.message, /ainda não cadastrou a chave Pix/);
      await del(`/lancamentos/${l.body._id}`);
    });

    test('registra pagamento em espécie e numera o recibo', async () => {
      const res = await post(`/lancamentos/${parcelas[0]._id}/pagar`, { pagoEm: '2027-01-30', formaPagamento: 'especie' });
      assert.equal(res.status, 200);
      assert.equal(res.body.situacao, 'pago');
      assert.equal(res.body.valorPago, 333.34);
      assert.deepEqual([res.body.recibo.numero, res.body.recibo.ano], [1, 2027]);

      const outra = await post(`/lancamentos/${parcelas[1]._id}/pagar`, {
        pagoEm: '2027-02-27', formaPagamento: 'pix', valorPago: 333.33,
      }, assistente.token);
      assert.equal(outra.body.recibo.numero, 2);
    });

    test('não paga duas vezes nem gera Pix de parcela paga', async () => {
      assert.equal((await post(`/lancamentos/${parcelas[0]._id}/pagar`, { pagoEm: '2027-01-30', formaPagamento: 'pix' })).status, 409);
      assert.equal((await get(`/lancamentos/${parcelas[0]._id}/pix`)).status, 400);
    });

    test('recibo com valor por extenso e dados do recebedor', async () => {
      const res = await get(`/lancamentos/${parcelas[0]._id}/recibo`);
      assert.equal(res.status, 200);
      assert.equal(res.body.numero, 1);
      assert.equal(res.body.valorExtenso, 'trezentos e trinta e três reais e trinta e quatro centavos');
      assert.equal(res.body.recebedor.cpf, CPF_VALIDO);
      assert.equal(res.body.cliente.nome, 'João da Silva');
      assert.equal(res.body.parcela.numero, 1);
      assert.equal(res.body.formaPagamento, 'especie');
      assert.equal(res.body.escritorio.nome, 'Escritório Teste');
    });

    test('parcela paga não é editada nem excluída', async () => {
      const editar = await put(`/lancamentos/${parcelas[0]._id}`, {
        tipo: 'receita', descricao: 'Outra', valor: 1, vencimento: '2027-01-31',
      });
      assert.equal(editar.status, 409);
      assert.equal((await del(`/lancamentos/${parcelas[0]._id}`)).status, 409);
    });

    test('assistente não desfaz pagamento; advogado desfaz e o número não se repete', async () => {
      assert.equal((await post(`/lancamentos/${parcelas[0]._id}/estornar`, {}, assistente.token)).status, 403);
      const estorno = await post(`/lancamentos/${parcelas[0]._id}/estornar`);
      assert.equal(estorno.status, 200);
      assert.equal(estorno.body.recibo, undefined);
      assert.equal((await get(`/lancamentos/${parcelas[0]._id}/recibo`)).status, 400);
      const novo = await post(`/lancamentos/${parcelas[0]._id}/pagar`, { pagoEm: '2027-01-31', formaPagamento: 'transferencia' });
      assert.equal(novo.body.recibo.numero, 3);
    });

    test('lista com filtros e totais', async () => {
      const res = await get(`/lancamentos?processo=${processo._id}`);
      assert.equal(res.status, 200);
      assert.equal(res.body.total, 6);
      assert.equal(res.body.totais.receita.pago, 666.67);
      const pendentes = await get(`/lancamentos?processo=${processo._id}&situacao=pendente`);
      assert.equal(pendentes.body.total, 4);
      const busca = await get('/lancamentos?busca=joao silva');
      assert.equal(busca.body.total, 6);
      const pagosFev = await get('/lancamentos?situacao=pago&campoData=pagoEm&de=2027-02-01&ate=2027-02-28');
      assert.equal(pagosFev.body.total, 1);
    });

    test('exclui as parcelas em aberto de um parcelamento de uma vez', async () => {
      const res = await del(`/lancamentos/${parcelas[2]._id}?grupo=true`);
      assert.equal(res.status, 200);
      assert.match(res.body.message, /1 parcela/);
      const restantes = await get(`/lancamentos?processo=${processo._id}`);
      assert.equal(restantes.body.total, 5);
    });

    test('outro escritório não acessa o lançamento', async () => {
      assert.equal((await get(`/lancamentos/${parcelas[0]._id}`, outro.token)).status, 404);
      assert.equal((await get(`/lancamentos/${parcelas[0]._id}/recibo`, outro.token)).status, 404);
    });

    test('processo com lançamentos não pode ser excluído', async () => {
      assert.equal((await del(`/processos/${processo._id}`)).status, 409);
    });
  });

  test('painel mostra prazos, compromissos e financeiro', async () => {
    const res = await get('/painel/resumo');
    assert.equal(res.status, 200);
    assert.ok(res.body.prazosAtrasados >= 1);
    assert.equal(res.body.prazosHoje, 1);
    assert.ok(Array.isArray(res.body.proximosPrazos));
    assert.ok(Array.isArray(res.body.proximosCompromissos));
    assert.ok(res.body.financeiro.atrasado >= 300);
  });
});
