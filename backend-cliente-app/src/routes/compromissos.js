// Agenda: audiências, reuniões, perícias, atendimentos.
const express = require('express');
const Compromisso = require('../models/Compromisso');
const { permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar, diferencas } = require('../services/auditoria');
const { conferirProcesso, conferirCliente, conferirUsuarios } = require('../services/referencias');
const { naoEncontrado } = require('../utils/http');

const router = express.Router();

const POPULAR = [
  { path: 'processo', select: 'titulo numeroCnj' },
  { path: 'cliente', select: 'nome telefones' },
  { path: 'participantes', select: 'nome' },
];

async function buscar(req) {
  const compromisso = await Compromisso.findOne({ _id: req.params.id, escritorio: req.escritorioId });
  if (!compromisso) throw naoEncontrado('Compromisso');
  return compromisso;
}

async function prepararDados(req, dados) {
  const processo = await conferirProcesso(req, dados.processo);
  await conferirCliente(req, dados.cliente);
  await conferirUsuarios(req, dados.participantes, 'participantes');
  // Compromisso de um processo fica ligado também ao cliente do processo.
  return { ...dados, cliente: dados.cliente || processo?.cliente || null };
}

// Compromissos de um período (a tela da agenda pede um mês por vez).
router.get('/', validar(v.filtroCompromissos, 'query'), async (req, res) => {
  const { de, ate, processo, cliente, participante, status } = req.filtros;
  const filtro = { escritorio: req.escritorioId };
  if (de || ate) filtro.inicio = { ...(de && { $gte: de }), ...(ate && { $lte: ate }) };
  if (processo) filtro.processo = processo;
  if (cliente) filtro.cliente = cliente;
  if (participante) filtro.participantes = participante;
  if (status) filtro.status = status;
  const limite = Math.min(1000, Math.max(1, parseInt(req.filtros.limite, 10) || 500));
  const itens = await Compromisso.find(filtro).sort({ inicio: 1 }).limit(limite).populate(POPULAR);
  res.json({ itens });
});

router.get('/:id', async (req, res) => {
  const compromisso = await buscar(req);
  await compromisso.populate(POPULAR);
  res.json(compromisso);
});

router.post('/', validar(v.compromisso), async (req, res) => {
  const dados = await prepararDados(req, req.body);
  const compromisso = await Compromisso.create({ ...dados, escritorio: req.escritorioId, criadoPor: req.usuario._id });
  await registrar(req, { acao: 'criar', entidade: 'Compromisso', entidadeId: compromisso._id, resumo: compromisso.titulo });
  await compromisso.populate(POPULAR);
  res.status(201).json(compromisso);
});

router.put('/:id', validar(v.compromisso), async (req, res) => {
  const compromisso = await buscar(req);
  const dados = await prepararDados(req, req.body);
  const antes = compromisso.toJSON();
  compromisso.set(dados);
  await compromisso.save();
  await registrar(req, {
    acao: 'atualizar', entidade: 'Compromisso', entidadeId: compromisso._id, resumo: compromisso.titulo,
    alteracoes: diferencas(antes, compromisso.toJSON()),
  });
  await compromisso.populate(POPULAR);
  res.json(compromisso);
});

router.delete('/:id', permitir('admin', 'advogado'), async (req, res) => {
  const compromisso = await buscar(req);
  await compromisso.deleteOne();
  await registrar(req, {
    acao: 'excluir', entidade: 'Compromisso', entidadeId: compromisso._id, resumo: compromisso.titulo,
    alteracoes: compromisso.toJSON(),
  });
  res.json({ message: 'Compromisso excluído.' });
});

module.exports = router;
