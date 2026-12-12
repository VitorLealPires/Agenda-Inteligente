const express = require('express');
const Anotacao = require('../models/Anotacao');
const Cliente = require('../models/Cliente');
const Processo = require('../models/Processo');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar, diferencas } = require('../services/auditoria');
const { HttpError, naoEncontrado } = require('../utils/http');

const router = express.Router();

async function buscar(req) {
  const anotacao = await Anotacao.findOne({ _id: req.params.id, escritorio: req.escritorioId });
  if (!anotacao) throw naoEncontrado('Anotação');
  // Só quem escreveu (ou um admin) pode editar/apagar.
  if (!anotacao.autor.equals(req.usuario._id) && req.usuario.papel !== 'admin') {
    throw new HttpError(403, 'Só o autor ou um administrador pode alterar esta anotação.');
  }
  return anotacao;
}

// Linha do tempo de um cliente (inclui as anotações dos processos dele) ou de um processo.
router.get('/', validar(v.filtroAnotacoes, 'query'), async (req, res) => {
  const filtro = { escritorio: req.escritorioId };
  if (req.filtros.processo) filtro.processo = req.filtros.processo;
  else filtro.cliente = req.filtros.cliente;

  const anotacoes = await Anotacao.find(filtro)
    .sort({ data: -1, createdAt: -1 })
    .limit(500)
    .populate('autor', 'nome')
    .populate('processo', 'titulo numeroCnj');
  res.json(anotacoes);
});

router.post('/', validar(v.anotacao), async (req, res) => {
  const dados = { ...req.body, escritorio: req.escritorioId, autor: req.usuario._id };
  if (dados.processo) {
    const processo = await Processo.findOne({ _id: dados.processo, escritorio: req.escritorioId }).select('cliente');
    if (!processo) throw naoEncontrado('Processo');
    dados.cliente = processo.cliente; // aparece também na linha do tempo do cliente
  } else if (!(await Cliente.exists({ _id: dados.cliente, escritorio: req.escritorioId }))) {
    throw naoEncontrado('Cliente');
  }
  if (!dados.data) delete dados.data;

  const anotacao = await Anotacao.create(dados);
  await anotacao.populate('autor', 'nome');
  await registrar(req, { acao: 'criar', entidade: 'Anotacao', entidadeId: anotacao._id });
  res.status(201).json(anotacao);
});

router.put('/:id', validar(v.editarAnotacao), async (req, res) => {
  const anotacao = await buscar(req);
  const antes = anotacao.toJSON();
  const dados = { ...req.body };
  if (!dados.data) delete dados.data;
  anotacao.set(dados);
  await anotacao.save();
  await registrar(req, {
    acao: 'atualizar', entidade: 'Anotacao', entidadeId: anotacao._id,
    alteracoes: diferencas(antes, anotacao.toJSON()),
  });
  res.json(anotacao);
});

router.delete('/:id', async (req, res) => {
  const anotacao = await buscar(req);
  await anotacao.deleteOne();
  await registrar(req, {
    acao: 'excluir', entidade: 'Anotacao', entidadeId: anotacao._id, alteracoes: anotacao.toJSON(),
  });
  res.json({ message: 'Anotação excluída.' });
});

module.exports = router;
