// Feriados: os nacionais vêm do sistema; o escritório cadastra estaduais, municipais e suspensões.
const express = require('express');
const Feriado = require('../models/Feriado');
const { permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar } = require('../services/auditoria');
const { calendarioDoEscritorio } = require('../services/feriados');
const { OPCIONAIS, hojeIso } = require('../services/calendario');
const { naoEncontrado } = require('../utils/http');

const router = express.Router();

// Lista do ano (nacionais + opcionais marcados + do escritório) e os cadastrados.
router.get('/', async (req, res) => {
  const ano = Math.min(2100, Math.max(2000, parseInt(req.query.ano, 10) || Number(hojeIso().slice(0, 4))));
  const [calendario, cadastrados] = await Promise.all([
    calendarioDoEscritorio(req.escritorioId),
    Feriado.find({ escritorio: req.escritorioId }).sort({ data: 1 }),
  ]);
  res.json({
    ano,
    feriados: calendario.listarAno(ano),
    cadastrados,
    opcionais: Object.entries(OPCIONAIS).map(([chave, o]) => ({ chave, descricao: o.descricao })),
  });
});

router.post('/', permitir('admin', 'advogado'), validar(v.feriado), async (req, res) => {
  const feriado = await Feriado.create({ ...req.body, escritorio: req.escritorioId, criadoPor: req.usuario._id });
  await registrar(req, { acao: 'criar', entidade: 'Feriado', entidadeId: feriado._id, resumo: feriado.descricao });
  res.status(201).json(feriado);
});

router.delete('/:id', permitir('admin', 'advogado'), async (req, res) => {
  const feriado = await Feriado.findOne({ _id: req.params.id, escritorio: req.escritorioId });
  if (!feriado) throw naoEncontrado('Feriado');
  await feriado.deleteOne();
  await registrar(req, {
    acao: 'excluir', entidade: 'Feriado', entidadeId: feriado._id, resumo: feriado.descricao, alteracoes: feriado.toJSON(),
  });
  res.json({ message: 'Feriado excluído.' });
});

module.exports = router;
