// Números do painel inicial (dashboard) e histórico de auditoria.
const express = require('express');
const Cliente = require('../models/Cliente');
const Processo = require('../models/Processo');
const Auditoria = require('../models/Auditoria');
const { permitir } = require('../middlewares/auth');
const { paginacao } = require('../utils/http');

const router = express.Router();

const STATUS_ATIVOS = ['pre_processual', 'em_andamento', 'suspenso'];

router.get('/resumo', async (req, res) => {
  const esc = req.escritorioId;
  const [
    totalClientes, prospectos, processosAtivos, porArea, porStatus, honorarios, ultimosClientes, ultimosProcessos,
  ] = await Promise.all([
    Cliente.countDocuments({ escritorio: esc }),
    Cliente.countDocuments({ escritorio: esc, status: 'prospecto' }),
    Processo.countDocuments({ escritorio: esc, status: { $in: STATUS_ATIVOS } }),
    Processo.aggregate([
      { $match: { escritorio: esc, status: { $in: STATUS_ATIVOS } } },
      { $group: { _id: '$area', total: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]),
    Processo.aggregate([{ $match: { escritorio: esc } }, { $group: { _id: '$status', total: { $sum: 1 } } }]),
    Processo.aggregate([
      { $match: { escritorio: esc, status: { $in: STATUS_ATIVOS } } },
      { $group: { _id: null, total: { $sum: { $ifNull: ['$contrato.valorFixo', 0] } } } },
    ]),
    Cliente.find({ escritorio: esc }).sort({ createdAt: -1 }).limit(5).select('nome status createdAt'),
    Processo.find({ escritorio: esc }).sort({ updatedAt: -1 }).limit(5)
      .select('titulo status area numeroCnj cliente updatedAt').populate('cliente', 'nome'),
  ]);

  res.json({
    totalClientes,
    prospectos,
    processosAtivos,
    processosPorArea: porArea.map((a) => ({ area: a._id, total: a.total })),
    processosPorStatus: porStatus.map((s) => ({ status: s._id, total: s.total })),
    honorariosContratadosAtivos: honorarios[0]?.total || 0,
    ultimosClientes,
    ultimosProcessos,
  });
});

router.get('/auditoria', permitir('admin'), async (req, res) => {
  const { pagina, limite, pular } = paginacao(req.query, { limitePadrao: 50 });
  const filtro = { escritorio: req.escritorioId };
  const [itens, total] = await Promise.all([
    Auditoria.find(filtro).sort({ createdAt: -1 }).skip(pular).limit(limite).populate('usuario', 'nome'),
    Auditoria.countDocuments(filtro),
  ]);
  res.json({ itens, total, pagina, limite });
});

module.exports = router;
