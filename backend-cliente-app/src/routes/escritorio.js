const express = require('express');
const Escritorio = require('../models/Escritorio');
const { permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar, diferencas } = require('../services/auditoria');
const { naoEncontrado } = require('../utils/http');

const router = express.Router();

router.get('/', async (req, res) => {
  const escritorio = await Escritorio.findById(req.escritorioId);
  if (!escritorio) throw naoEncontrado('Escritório');
  res.json(escritorio);
});

router.put('/', permitir('admin'), validar(v.escritorio), async (req, res) => {
  const escritorio = await Escritorio.findById(req.escritorioId);
  if (!escritorio) throw naoEncontrado('Escritório');
  const antes = escritorio.toJSON();
  escritorio.set(req.body);
  await escritorio.save();
  await registrar(req, {
    acao: 'atualizar', entidade: 'Escritorio', entidadeId: escritorio._id,
    alteracoes: diferencas(antes, escritorio.toJSON()),
  });
  res.json(escritorio);
});

module.exports = router;
