const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const {
  iniciar, encerrar, instalar, criarUsuario, auth, CPF_VALIDO, CPF_VALIDO_2, CNPJ_VALIDO, gerarCnj,
} = require('./ajuda');

describe('clientes, processos e anotações', () => {
  let ctx;
  let admin;
  let cliente;
  let processo;
  before(async () => {
    ctx = await iniciar();
    admin = await instalar(ctx.app);
  });
  after(encerrar);

  const post = (url, corpo, token = admin.token) => ctx.api().post(url).set(auth(token)).send(corpo);
  const get = (url, token = admin.token) => ctx.api().get(url).set(auth(token));

  // ---------- Clientes ----------

  test('recusa CPF inválido apontando o campo', async () => {
    const res = await post('/clientes', { nome: 'Fulano', cpfCnpj: '123.456.789-00' });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.detalhes.map((d) => d.campo), ['cpfCnpj']);
  });

  test('cadastra cliente normalizando CPF e telefones', async () => {
    const res = await post('/clientes', {
      nome: '  João da Conceição ',
      cpfCnpj: '529.982.247-25',
      email: 'JOAO@EMAIL.COM',
      telefones: [{ numero: '(86) 99999-8888', whatsapp: true }, { numero: '86 3222-1111', tipo: 'fixo' }],
      endereco: { cep: '64000-000', cidade: 'Teresina', uf: 'PI' },
      dataNascimento: '1980-05-20',
      rg: '',
    });
    assert.equal(res.status, 201);
    cliente = res.body;
    assert.equal(cliente.nome, 'João da Conceição');
    assert.equal(cliente.cpfCnpj, CPF_VALIDO);
    assert.equal(cliente.email, 'joao@email.com');
    assert.deepEqual(cliente.telefones.map((t) => t.numero), ['+5586999998888', '+558632221111']);
    assert.equal(cliente.endereco.cep, '64000000');
    assert.equal(cliente.status, 'ativo');
    assert.equal(cliente.rg, null);
  });

  test('recusa telefone sem DDD', async () => {
    const res = await post('/clientes', { nome: 'X', telefones: [{ numero: '9999-8888' }] });
    assert.equal(res.status, 400);
    assert.equal(res.body.detalhes[0].campo, 'telefones.0.numero');
  });

  test('não deixa cadastrar o mesmo CPF duas vezes', async () => {
    const res = await post('/clientes', { nome: 'Outro', cpfCnpj: CPF_VALIDO });
    assert.equal(res.status, 409);
    assert.match(res.body.message, /CPF/);
  });

  test('prospectos podem ficar sem CPF (vários)', async () => {
    assert.equal((await post('/clientes', { nome: 'Ana Prospecto', status: 'prospecto' })).status, 201);
    assert.equal((await post('/clientes', { nome: 'Bruno Prospecto', status: 'prospecto', cpfCnpj: '' })).status, 201);
  });

  test('cadastra pessoa jurídica com CNPJ', async () => {
    const res = await post('/clientes', { tipoPessoa: 'PJ', nome: 'Empresa LTDA', cpfCnpj: CNPJ_VALIDO });
    assert.equal(res.status, 201);
    const ruim = await post('/clientes', { tipoPessoa: 'PJ', nome: 'Empresa 2', cpfCnpj: CPF_VALIDO_2 });
    assert.equal(ruim.status, 400, 'CPF não serve como CNPJ');
  });

  test('busca ignora acentos e acha por CPF ou telefone', async () => {
    const porNome = await get('/clientes?busca=joao conceicao');
    assert.equal(porNome.body.total, 1);
    const porCpf = await get('/clientes?busca=529.982');
    assert.equal(porCpf.body.itens[0].nome, 'João da Conceição');
    const porTelefone = await get('/clientes?busca=99999-8888');
    assert.equal(porTelefone.body.total, 1);
    const prospectos = await get('/clientes?status=prospecto');
    assert.equal(prospectos.body.total, 2);
  });

  test('lista em ordem alfabética com paginação', async () => {
    const res = await get('/clientes?limite=2');
    assert.equal(res.body.total, 4);
    assert.equal(res.body.itens.length, 2);
    assert.deepEqual(res.body.itens.map((c) => c.nome), ['Ana Prospecto', 'Bruno Prospecto']);
  });

  test('edita cliente e apaga campo enviado vazio', async () => {
    const res = await ctx.api().put(`/clientes/${cliente._id}`).set(auth(admin.token)).send({
      ...cliente, profissao: 'Professor', email: '',
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.profissao, 'Professor');
    assert.equal(res.body.email, null);
  });

  test('outro escritório não enxerga nem altera os clientes', async () => {
    const intruso = await criarUsuario(ctx.config, { papel: 'admin' });
    assert.equal((await get('/clientes', intruso.token)).body.total, 0);
    assert.equal((await get(`/clientes/${cliente._id}`, intruso.token)).status, 404);
    const del = await ctx.api().delete(`/clientes/${cliente._id}`).set(auth(intruso.token));
    assert.equal(del.status, 404);
    // O mesmo CPF pode existir em outro escritório.
    assert.equal((await post('/clientes', { nome: 'Mesmo CPF', cpfCnpj: CPF_VALIDO }, intruso.token)).status, 201);
  });

  test('ID malformado devolve 400', async () => {
    assert.equal((await get('/clientes/abc')).status, 400);
  });

  // ---------- Processos ----------

  test('recusa número de processo com dígito verificador errado', async () => {
    const res = await post('/processos', { cliente: cliente._id, titulo: 'Ação', numeroCnj: '0001234-00.2024.8.18.0001' });
    assert.equal(res.status, 400);
    assert.equal(res.body.detalhes[0].campo, 'numeroCnj');
  });

  test('recusa cliente de outro escritório', async () => {
    const intruso = await criarUsuario(ctx.config, { papel: 'admin' });
    const res = await post('/processos', { cliente: cliente._id, titulo: 'Ação' }, intruso.token);
    assert.equal(res.status, 400);
  });

  test('recusa percentuais que somam mais de 100%', async () => {
    const res = await post('/processos', {
      cliente: cliente._id,
      titulo: 'Ação',
      responsaveis: [{ nome: 'A', percentual: 60 }, { nome: 'B', percentual: 50 }],
    });
    assert.equal(res.status, 400);
  });

  test('cadastra processo com contrato e responsáveis', async () => {
    const cnj = gerarCnj(1234, 2024);
    const res = await post('/processos', {
      cliente: cliente._id,
      titulo: 'Ação de alimentos',
      area: 'familia',
      parteContraria: 'Fulano de Tal',
      numeroCnj: cnj.replace(/\D/g, ''),
      tribunal: 'tjpi',
      comarca: 'Teresina',
      uf: 'PI',
      valorCausa: '15000.555',
      responsaveis: [{ usuario: admin.usuario._id, nome: 'Maria Advogada', percentual: 30 }, { nome: 'Dr. Externo', percentual: 20 }],
      contrato: { dataFechamento: '2026-01-10', tipoHonorario: 'misto', valorFixo: 3000, percentualExito: 20, formaPagamento: 'entrada + 5x' },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    processo = res.body;
    assert.equal(processo.numeroCnj, cnj);
    assert.equal(processo.tribunal, 'TJPI');
    assert.equal(processo.valorCausa, 15000.56);
    assert.equal(processo.status, 'em_andamento');
  });

  test('número de processo não pode repetir', async () => {
    const res = await post('/processos', { cliente: cliente._id, titulo: 'Outra', numeroCnj: processo.numeroCnj });
    assert.equal(res.status, 409);
  });

  test('busca processo pelo número (só dígitos), parte contrária ou nome do cliente', async () => {
    const digitos = processo.numeroCnj.replace(/\D/g, '').slice(0, 9);
    assert.equal((await get(`/processos?busca=${digitos}`)).body.total, 1);
    assert.equal((await get('/processos?busca=fulano')).body.total, 1);
    const porCliente = await get('/processos?busca=conceicao');
    assert.equal(porCliente.body.total, 1);
    assert.equal(porCliente.body.itens[0].cliente.nome, 'João da Conceição');
    assert.equal((await get(`/processos?cliente=${cliente._id}`)).body.total, 1);
    assert.equal((await get(`/processos?responsavel=${admin.usuario._id}`)).body.total, 1);
    assert.equal((await get('/processos?area=trabalhista')).body.total, 0);
  });

  test('detalhe do processo traz cliente e responsáveis', async () => {
    const res = await get(`/processos/${processo._id}`);
    assert.equal(res.body.cliente.nome, 'João da Conceição');
    assert.equal(res.body.responsaveis[0].usuario.nome, 'Maria Advogada');
  });

  test('lista de clientes mostra quantos processos cada um tem', async () => {
    const res = await get('/clientes?busca=joao');
    assert.equal(res.body.itens[0].totalProcessos, 1);
  });

  test('não exclui cliente que tem processo', async () => {
    const res = await ctx.api().delete(`/clientes/${cliente._id}`).set(auth(admin.token));
    assert.equal(res.status, 409);
  });

  // ---------- Anotações ----------

  test('anotação no processo aparece na linha do tempo do cliente', async () => {
    const res = await post('/anotacoes', { processo: processo._id, tipo: 'ligacao', texto: 'Cliente ligou pedindo notícias.' });
    assert.equal(res.status, 201);
    assert.equal(res.body.autor.nome, 'Maria Advogada');
    const doCliente = await get(`/anotacoes?cliente=${cliente._id}`);
    assert.equal(doCliente.body.length, 1);
    assert.equal(doCliente.body[0].processo.titulo, 'Ação de alimentos');
  });

  test('só o autor ou um admin altera a anotação', async () => {
    const assistente = await criarUsuario(ctx.config, { papel: 'assistente', escritorio: admin.escritorio._id });
    const nota = await post('/anotacoes', { cliente: cliente._id, texto: 'Nota da secretária' }, assistente.token);
    assert.equal(nota.status, 201);
    const advogado = await criarUsuario(ctx.config, { papel: 'advogado', escritorio: admin.escritorio._id });
    const editaOutro = await ctx.api().put(`/anotacoes/${nota.body._id}`).set(auth(advogado.token)).send({ texto: 'x' });
    assert.equal(editaOutro.status, 403);
    const editaAdmin = await ctx.api().put(`/anotacoes/${nota.body._id}`).set(auth(admin.token)).send({ texto: 'corrigido' });
    assert.equal(editaAdmin.status, 200);
    assert.equal(editaAdmin.body.texto, 'corrigido');
  });

  test('assistente não exclui clientes nem processos', async () => {
    const assistente = await criarUsuario(ctx.config, { papel: 'assistente', escritorio: admin.escritorio._id });
    assert.equal((await ctx.api().delete(`/processos/${processo._id}`).set(auth(assistente.token))).status, 403);
  });

  // ---------- Painel ----------

  test('painel resume os números do escritório', async () => {
    const res = await get('/painel/resumo');
    assert.equal(res.status, 200);
    assert.equal(res.body.totalClientes, 4);
    assert.equal(res.body.prospectos, 2);
    assert.equal(res.body.processosAtivos, 1);
    assert.equal(res.body.honorariosContratadosAtivos, 3000);
    assert.deepEqual(res.body.processosPorArea, [{ area: 'familia', total: 1 }]);
  });

  // ---------- Exclusões ----------

  test('excluir processo apaga as anotações dele e guarda cópia na auditoria', async () => {
    const res = await ctx.api().delete(`/processos/${processo._id}`).set(auth(admin.token));
    assert.equal(res.status, 200);
    const restantes = await get(`/anotacoes?cliente=${cliente._id}`);
    assert.equal(restantes.body.length, 1, 'sobra só a nota do cliente');
    const auditoria = await get('/painel/auditoria');
    const exclusao = auditoria.body.itens.find((i) => i.acao === 'excluir' && i.entidade === 'Processo');
    assert.equal(exclusao.alteracoes.titulo, 'Ação de alimentos');
  });

  test('sem processos, o cliente pode ser excluído', async () => {
    const res = await ctx.api().delete(`/clientes/${cliente._id}`).set(auth(admin.token));
    assert.equal(res.status, 200);
    assert.equal((await get(`/clientes/${cliente._id}`)).status, 404);
  });
});
