// Financeiro: parcelas de honorários, pagamentos (Pix, espécie...), QR Code Pix e recibos.
const express = require('express');
const mongoose = require('mongoose');
const QRCode = require('qrcode');
const Lancamento = require('../models/Lancamento');
const Usuario = require('../models/Usuario');
const Cliente = require('../models/Cliente');
const Escritorio = require('../models/Escritorio');
const Contador = require('../models/Contador');
const { permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar, diferencas } = require('../services/auditoria');
const { conferirProcesso, conferirCliente, conferirUsuarios } = require('../services/referencias');
const { hoje, paraData, iso } = require('../services/calendario');
const { gerarPix, mascararChave } = require('../utils/pix');
const { valorPorExtenso } = require('../utils/extenso');
const { HttpError, naoEncontrado, paginacao, buscaPorPalavras } = require('../utils/http');

const router = express.Router();

const POPULAR = [
  { path: 'cliente', select: 'nome cpfCnpj tipoPessoa telefones' },
  { path: 'processo', select: 'titulo numeroCnj' },
  { path: 'recebedor', select: 'nome recebimento.chave' },
];

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBr = (d) => paraData(d).toLocaleDateString('pt-BR', { timeZone: 'UTC' });

async function buscar(req) {
  const lancamento = await Lancamento.findOne({ _id: req.params.id, escritorio: req.escritorioId });
  if (!lancamento) throw naoEncontrado('Lançamento');
  return lancamento;
}

// Quem recebe, se não foi informado: o primeiro advogado responsável do processo
// que usa o sistema; senão, quem está cadastrando (se não for assistente).
function recebedorPadrao(req, processo) {
  const doProcesso = processo?.responsaveis?.find((r) => r.usuario)?.usuario;
  if (doProcesso) return doProcesso;
  return req.usuario.papel === 'assistente' ? undefined : req.usuario._id;
}

async function prepararDados(req, dados) {
  const processo = await conferirProcesso(req, dados.processo);
  await conferirCliente(req, dados.cliente);
  await conferirUsuarios(req, [dados.recebedor], 'recebedor');
  const pronto = { ...dados, cliente: dados.cliente || processo?.cliente || null };
  if (pronto.tipo === 'receita' && !pronto.recebedor) pronto.recebedor = recebedorPadrao(req, processo);
  return pronto;
}

function filtroSituacao(situacao) {
  const h = hoje();
  if (situacao === 'pago') return { pagoEm: { $ne: null } };
  if (situacao === 'pendente') return { pagoEm: null };
  if (situacao === 'atrasado') return { pagoEm: null, vencimento: { $lt: h } };
  if (situacao === 'aberto') return { pagoEm: null, vencimento: { $gte: h } };
  return {};
}

// Mesmo dia nos meses seguintes; 31/01 + 1 mês = 28 ou 29/02.
function somarMeses(data, meses) {
  const d = paraData(data);
  const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + meses, 1));
  const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d.getUTCDate(), ultimoDia));
  return alvo;
}

function telefoneWhatsapp(cliente) {
  const tels = cliente?.telefones || [];
  return (tels.find((t) => t.whatsapp) || tels.find((t) => t.tipo === 'celular'))?.numero || null;
}

const descricaoCompleta = (l) => (l.parcela?.numero ? `${l.descricao} (parcela ${l.parcela.numero}/${l.parcela.total})` : l.descricao);

router.get('/', validar(v.filtroLancamentos, 'query'), async (req, res) => {
  const { tipo, situacao, processo, cliente, recebedor, de, ate, campoData, busca } = req.filtros;
  const { pagina, limite, pular } = paginacao(req.filtros, { limitePadrao: 50, limiteMaximo: 500 });

  const base = { escritorio: req.escritorioId };
  if (tipo) base.tipo = tipo;
  if (processo) base.processo = new mongoose.Types.ObjectId(processo);
  if (cliente) base.cliente = new mongoose.Types.ObjectId(cliente);
  if (recebedor) base.recebedor = new mongoose.Types.ObjectId(recebedor);
  if (de || ate) base[campoData] = { ...(de && { $gte: de }), ...(ate && { $lte: ate }) };
  if (busca) {
    const clientes = await Cliente.find({ escritorio: req.escritorioId, ...buscaPorPalavras('nome', busca) }).select('_id').limit(200);
    base.$or = [buscaPorPalavras('descricao', busca), { cliente: { $in: clientes.map((c) => c._id) } }];
  }
  // $and para não perder o filtro de período quando ele também usa pagoEm/vencimento.
  const filtro = situacao ? { $and: [base, filtroSituacao(situacao)] } : base;
  const h = hoje();
  const pago = { $ifNull: ['$pagoEm', false] };

  const [itens, total, totais] = await Promise.all([
    Lancamento.find(filtro)
      .sort(situacao === 'pago' ? { pagoEm: -1 } : { vencimento: 1, 'parcela.numero': 1 })
      .skip(pular).limit(limite).populate(POPULAR),
    Lancamento.countDocuments(filtro),
    // Totais do período por tipo, independentes do filtro de situação (para os cartões do topo).
    Lancamento.aggregate([
      { $match: base },
      {
        $group: {
          _id: '$tipo',
          pago: { $sum: { $cond: [pago, { $ifNull: ['$valorPago', '$valor'] }, 0] } },
          atrasado: { $sum: { $cond: [{ $and: [{ $not: [pago] }, { $lt: ['$vencimento', h] }] }, '$valor', 0] } },
          aberto: { $sum: { $cond: [{ $and: [{ $not: [pago] }, { $gte: ['$vencimento', h] }] }, '$valor', 0] } },
          quantidade: { $sum: 1 },
        },
      },
    ]),
  ]);

  const resumo = {};
  for (const t of totais) {
    resumo[t._id] = {
      pago: Math.round(t.pago * 100) / 100,
      atrasado: Math.round(t.atrasado * 100) / 100,
      aberto: Math.round(t.aberto * 100) / 100,
      quantidade: t.quantidade,
    };
  }
  res.json({ itens, total, pagina, limite, totais: resumo });
});

router.get('/:id', async (req, res) => {
  const lancamento = await buscar(req);
  await lancamento.populate(POPULAR);
  res.json(lancamento);
});

router.post('/', validar(v.lancamento), async (req, res) => {
  const dados = await prepararDados(req, req.body);
  const lancamento = await Lancamento.create({ ...dados, escritorio: req.escritorioId, criadoPor: req.usuario._id });
  await registrar(req, {
    acao: 'criar', entidade: 'Lancamento', entidadeId: lancamento._id,
    resumo: `${lancamento.descricao} — ${moeda.format(lancamento.valor)}`,
  });
  await lancamento.populate(POPULAR);
  res.status(201).json(lancamento);
});

// Gera as parcelas de honorários de um processo de uma vez.
router.post('/parcelar', validar(v.parcelamento), async (req, res) => {
  const d = req.body;
  const processo = await conferirProcesso(req, d.processo);
  await conferirUsuarios(req, [d.recebedor], 'recebedor');
  const recebedor = d.recebedor || recebedorPadrao(req, processo);
  const descricao = d.descricao || `Honorários — ${processo.titulo}`;
  const grupoParcelas = new mongoose.Types.ObjectId();
  const comum = {
    escritorio: req.escritorioId, tipo: 'receita', categoria: d.categoria, descricao, processo: processo._id,
    cliente: processo.cliente, recebedor, grupoParcelas, criadoPor: req.usuario._id,
  };

  const novos = [];
  if (d.entrada) {
    novos.push({ ...comum, descricao: `${descricao} — entrada`, valor: d.entrada, vencimento: d.vencimentoEntrada || hoje() });
  }
  // Divide em centavos; a diferença do arredondamento fica na primeira parcela.
  const centavos = Math.round((d.valorTotal - (d.entrada || 0)) * 100);
  const base = Math.floor(centavos / d.parcelas);
  const sobra = centavos - base * d.parcelas;
  for (let i = 0; i < d.parcelas; i++) {
    novos.push({
      ...comum,
      valor: (base + (i === 0 ? sobra : 0)) / 100,
      vencimento: somarMeses(d.primeiroVencimento, i),
      parcela: { numero: i + 1, total: d.parcelas },
    });
  }

  const criados = await Lancamento.insertMany(novos);
  await registrar(req, {
    acao: 'criar', entidade: 'Lancamento', entidadeId: criados[0]._id,
    resumo: `Parcelamento: ${descricao} — ${moeda.format(d.valorTotal)} em ${d.parcelas}x${d.entrada ? ' + entrada' : ''}`,
  });
  res.status(201).json({ itens: criados, grupoParcelas });
});

router.put('/:id', validar(v.lancamento), async (req, res) => {
  const lancamento = await buscar(req);
  if (lancamento.pagoEm) throw new HttpError(409, 'Este lançamento já foi pago. Desfaça o pagamento antes de editar.');
  const dados = await prepararDados(req, req.body);
  const antes = lancamento.toJSON();
  lancamento.set(dados);
  await lancamento.save();
  await registrar(req, {
    acao: 'atualizar', entidade: 'Lancamento', entidadeId: lancamento._id, resumo: lancamento.descricao,
    alteracoes: diferencas(antes, lancamento.toJSON()),
  });
  await lancamento.populate(POPULAR);
  res.json(lancamento);
});

// Registra o pagamento (Pix, espécie, transferência...). Receitas ganham número de recibo.
router.post('/:id/pagar', validar(v.pagamento), async (req, res) => {
  const lancamento = await buscar(req);
  if (lancamento.pagoEm) throw new HttpError(409, 'Este lançamento já está pago.');
  const { pagoEm, valorPago, formaPagamento, observacoes } = req.body;
  lancamento.pagoEm = pagoEm;
  lancamento.valorPago = valorPago ?? lancamento.valor;
  lancamento.formaPagamento = formaPagamento;
  if (observacoes) lancamento.observacoes = [lancamento.observacoes, observacoes].filter(Boolean).join('\n');
  if (lancamento.tipo === 'receita') {
    const ano = pagoEm.getUTCFullYear();
    const numero = await Contador.proximo(req.escritorioId, `recibo-${ano}`);
    lancamento.recibo = { numero, ano, emitidoEm: new Date() };
  }
  await lancamento.save();
  await registrar(req, {
    acao: 'pagar', entidade: 'Lancamento', entidadeId: lancamento._id,
    resumo: `${descricaoCompleta(lancamento)} — ${moeda.format(lancamento.valorPago)} (${formaPagamento})`
      + (lancamento.recibo?.numero ? ` · recibo ${lancamento.recibo.numero}/${lancamento.recibo.ano}` : ''),
  });
  await lancamento.populate(POPULAR);
  res.json(lancamento);
});

// Desfaz um pagamento registrado por engano. O número do recibo não é reaproveitado.
router.post('/:id/estornar', permitir('admin', 'advogado'), async (req, res) => {
  const lancamento = await buscar(req);
  if (!lancamento.pagoEm) throw new HttpError(400, 'Este lançamento não está pago.');
  const antes = lancamento.toJSON();
  lancamento.pagoEm = undefined;
  lancamento.valorPago = undefined;
  lancamento.formaPagamento = undefined;
  lancamento.recibo = undefined;
  await lancamento.save();
  await registrar(req, {
    acao: 'estornar', entidade: 'Lancamento', entidadeId: lancamento._id,
    resumo: `Pagamento desfeito: ${descricaoCompleta(lancamento)}`
      + (antes.recibo?.numero ? ` · recibo ${antes.recibo.numero}/${antes.recibo.ano} cancelado` : ''),
    alteracoes: { pagoEm: antes.pagoEm, valorPago: antes.valorPago, formaPagamento: antes.formaPagamento, recibo: antes.recibo },
  });
  await lancamento.populate(POPULAR);
  res.json(lancamento);
});

// Exclui um lançamento em aberto (ou todas as parcelas em aberto do mesmo parcelamento).
router.delete('/:id', permitir('admin', 'advogado'), async (req, res) => {
  const lancamento = await buscar(req);
  if (lancamento.pagoEm) throw new HttpError(409, 'Lançamento pago não pode ser excluído. Desfaça o pagamento antes.');
  if (req.query.grupo === 'true' && lancamento.grupoParcelas) {
    const filtro = { escritorio: req.escritorioId, grupoParcelas: lancamento.grupoParcelas, pagoEm: null };
    const { deletedCount } = await Lancamento.deleteMany(filtro);
    await registrar(req, {
      acao: 'excluir', entidade: 'Lancamento', entidadeId: lancamento._id,
      resumo: `${deletedCount} parcela(s) em aberto de: ${lancamento.descricao}`,
    });
    return res.json({ message: `${deletedCount} parcela(s) excluída(s).` });
  }
  await lancamento.deleteOne();
  await registrar(req, {
    acao: 'excluir', entidade: 'Lancamento', entidadeId: lancamento._id, resumo: descricaoCompleta(lancamento),
    alteracoes: lancamento.toJSON(),
  });
  res.json({ message: 'Lançamento excluído.' });
});

// QR Code Pix da parcela, com a chave do advogado que recebe.
router.get('/:id/pix', async (req, res) => {
  const lancamento = await buscar(req);
  await lancamento.populate({ path: 'cliente', select: 'nome telefones' });
  if (lancamento.tipo !== 'receita') throw new HttpError(400, 'Só é possível gerar Pix de receitas.');
  if (lancamento.pagoEm) throw new HttpError(400, 'Este lançamento já está pago.');
  if (!lancamento.recebedor) {
    throw new HttpError(400, 'Escolha o advogado que vai receber este pagamento (edite o lançamento).');
  }
  const usuario = await Usuario.findOne({ _id: lancamento.recebedor, escritorio: req.escritorioId }).select('nome recebimento');
  const r = usuario?.recebimento;
  if (!r?.chave) {
    throw new HttpError(400, `${usuario?.nome || 'O advogado'} ainda não cadastrou a chave Pix. Isso é feito em Configurações → Minha conta.`);
  }

  const payload = gerarPix({
    chave: r.chave,
    nome: r.nomeRecebedor,
    cidade: r.cidade,
    valor: lancamento.valor,
    txid: lancamento._id.toString(),
    descricao: lancamento.parcela?.numero ? `Parcela ${lancamento.parcela.numero} de ${lancamento.parcela.total}` : undefined,
  });
  const qrSvg = await QRCode.toString(payload, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });

  const primeiroNome = lancamento.cliente?.nome?.split(' ')[0];
  const mensagem = [
    `Olá${primeiroNome ? `, ${primeiroNome}` : ''}! Segue o Pix para pagamento de ${descricaoCompleta(lancamento)}`
      + ` no valor de ${moeda.format(lancamento.valor)}, com vencimento em ${dataBr(lancamento.vencimento)}.`,
    '',
    'Pix copia e cola:',
    payload,
    '',
    `Recebedor: ${r.nomeRecebedor}`,
  ].join('\n');

  res.json({
    payload,
    qrSvg,
    valor: lancamento.valor,
    vencimento: lancamento.vencimento,
    descricao: descricaoCompleta(lancamento),
    recebedor: {
      nome: usuario.nome, nomeRecebedor: r.nomeRecebedor, cidade: r.cidade,
      tipoChave: r.tipoChave, chaveMascarada: mascararChave(r.tipoChave, r.chave),
    },
    mensagem,
    telefoneWhatsapp: telefoneWhatsapp(lancamento.cliente),
  });
});

// Dados do recibo (a tela monta a versão para imprimir ou salvar em PDF).
router.get('/:id/recibo', async (req, res) => {
  const lancamento = await buscar(req);
  if (!lancamento.pagoEm || !lancamento.recibo?.numero) throw new HttpError(400, 'Este lançamento ainda não tem recibo (registre o pagamento).');
  await lancamento.populate([
    { path: 'cliente', select: 'nome cpfCnpj tipoPessoa endereco' },
    { path: 'processo', select: 'titulo numeroCnj' },
  ]);
  const [escritorio, recebedor] = await Promise.all([
    Escritorio.findById(req.escritorioId),
    lancamento.recebedor ? Usuario.findOne({ _id: lancamento.recebedor, escritorio: req.escritorioId }).select('nome oab recebimento.cpf') : null,
  ]);
  res.json({
    numero: lancamento.recibo.numero,
    ano: lancamento.recibo.ano,
    emitidoEm: lancamento.recibo.emitidoEm,
    valor: lancamento.valorPago,
    valorExtenso: valorPorExtenso(lancamento.valorPago),
    pagoEm: iso(lancamento.pagoEm),
    formaPagamento: lancamento.formaPagamento,
    descricao: lancamento.descricao,
    parcela: lancamento.parcela?.numero ? lancamento.parcela : null,
    categoria: lancamento.categoria,
    cliente: lancamento.cliente,
    processo: lancamento.processo,
    recebedor: recebedor && { nome: recebedor.nome, oab: recebedor.oab, cpf: recebedor.recebimento?.cpf || null },
    escritorio: {
      nome: escritorio.nome, cnpj: escritorio.cnpj, telefone: escritorio.telefone, email: escritorio.email,
      endereco: escritorio.endereco, cidade: escritorio.cidade, uf: escritorio.uf,
    },
  });
});

module.exports = router;
