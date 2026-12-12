const express = require('express');
const Prazo = require('../models/Prazo');
const { permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar, diferencas } = require('../services/auditoria');
const { calendarioDoEscritorio } = require('../services/feriados');
const { paraData } = require('../services/calendario');
const { conferirProcesso, conferirUsuarios } = require('../services/referencias');
const { naoEncontrado, paginacao, HttpError } = require('../utils/http');

const router = express.Router();

const POPULAR = [
  { path: 'processo', select: 'titulo numeroCnj cliente', populate: { path: 'cliente', select: 'nome' } },
  { path: 'responsavel', select: 'nome' },
  { path: 'cumpridoPor', select: 'nome' },
];

async function buscar(req) {
  const prazo = await Prazo.findOne({ _id: req.params.id, escritorio: req.escritorioId });
  if (!prazo) throw naoEncontrado('Prazo');
  return prazo;
}

// Calcula o vencimento (quando não é manual) e devolve os dados prontos para salvar.
async function prepararDados(req, dados) {
  const processo = await conferirProcesso(req, dados.processo);
  await conferirUsuarios(req, [dados.responsavel], 'responsavel');
  const pronto = { ...dados, cliente: processo.cliente };
  if (!dados.vencimentoManual) {
    const calendario = await calendarioDoEscritorio(req.escritorioId);
    pronto.dataFim = paraData(calendario.calcularPrazo(dados).dataFim);
  }
  return pronto;
}

// Simula o cálculo sem salvar (a tela mostra o vencimento enquanto o usuário digita).
router.get('/calcular', validar(v.simularPrazo, 'query'), async (req, res) => {
  const calendario = await calendarioDoEscritorio(req.escritorioId);
  res.json(calendario.calcularPrazo(req.filtros));
});

router.get('/', validar(v.filtroPrazos, 'query'), async (req, res) => {
  const { status, processo, cliente, responsavel, de, ate } = req.filtros;
  const { pagina, limite, pular } = paginacao(req.filtros, { limitePadrao: 50, limiteMaximo: 500 });
  const filtro = { escritorio: req.escritorioId };
  if (status !== 'todos') filtro.status = status || 'pendente';
  if (processo) filtro.processo = processo;
  if (cliente) filtro.cliente = cliente;
  if (responsavel) filtro.responsavel = responsavel;
  if (de || ate) filtro.dataFim = { ...(de && { $gte: de }), ...(ate && { $lte: ate }) };

  const [itens, total] = await Promise.all([
    Prazo.find(filtro).sort({ dataFim: 1, prioridade: 1 }).skip(pular).limit(limite).populate(POPULAR),
    Prazo.countDocuments(filtro),
  ]);
  res.json({ itens, total, pagina, limite });
});

router.get('/:id', async (req, res) => {
  const prazo = await buscar(req);
  await prazo.populate(POPULAR);
  res.json(prazo);
});

router.post('/', validar(v.prazo), async (req, res) => {
  const dados = await prepararDados(req, req.body);
  const prazo = await Prazo.create({ ...dados, escritorio: req.escritorioId, criadoPor: req.usuario._id });
  await registrar(req, { acao: 'criar', entidade: 'Prazo', entidadeId: prazo._id, resumo: prazo.descricao });
  await prazo.populate(POPULAR);
  res.status(201).json(prazo);
});

router.put('/:id', validar(v.prazo), async (req, res) => {
  const prazo = await buscar(req);
  const dados = await prepararDados(req, req.body);
  const antes = prazo.toJSON();
  prazo.set(dados);
  await prazo.save();
  await registrar(req, {
    acao: 'atualizar', entidade: 'Prazo', entidadeId: prazo._id, resumo: prazo.descricao,
    alteracoes: diferencas(antes, prazo.toJSON()),
  });
  await prazo.populate(POPULAR);
  res.json(prazo);
});

// Marca como cumprido, cancela ou reabre.
async function mudarStatus(req, res, status) {
  const prazo = await buscar(req);
  if (prazo.status === status) throw new HttpError(400, 'O prazo já está nessa situação.');
  const antes = prazo.status;
  prazo.status = status;
  prazo.cumpridoEm = status === 'cumprido' ? new Date() : undefined;
  prazo.cumpridoPor = status === 'cumprido' ? req.usuario._id : undefined;
  await prazo.save();
  await registrar(req, {
    acao: 'atualizar', entidade: 'Prazo', entidadeId: prazo._id, resumo: `${prazo.descricao}: ${antes} → ${status}`,
  });
  await prazo.populate(POPULAR);
  res.json(prazo);
}

router.post('/:id/cumprir', (req, res) => mudarStatus(req, res, 'cumprido'));
router.post('/:id/cancelar', (req, res) => mudarStatus(req, res, 'cancelado'));
router.post('/:id/reabrir', (req, res) => mudarStatus(req, res, 'pendente'));

router.delete('/:id', permitir('admin', 'advogado'), async (req, res) => {
  const prazo = await buscar(req);
  await prazo.deleteOne();
  await registrar(req, {
    acao: 'excluir', entidade: 'Prazo', entidadeId: prazo._id, resumo: prazo.descricao, alteracoes: prazo.toJSON(),
  });
  res.json({ message: 'Prazo excluído.' });
});

module.exports = router;
