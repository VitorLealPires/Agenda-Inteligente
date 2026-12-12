// Números do painel inicial (dashboard) e histórico de auditoria.
const express = require('express');
const Cliente = require('../models/Cliente');
const Processo = require('../models/Processo');
const Auditoria = require('../models/Auditoria');
const Prazo = require('../models/Prazo');
const Compromisso = require('../models/Compromisso');
const Lancamento = require('../models/Lancamento');
const { hoje, somarDias } = require('../services/calendario');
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

  const agenda = await resumoAgendaEFinanceiro(req);

  res.json({
    ...agenda,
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

// Prazos, compromissos e dinheiro: o que precisa de atenção agora.
async function resumoAgendaEFinanceiro(req) {
  const esc = req.escritorioId;
  const h = hoje();
  const em7 = somarDias(h, 7);
  const inicioMes = new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth(), 1));
  const fimMes = new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth() + 1, 0));
  const pendente = { escritorio: esc, status: 'pendente' };
  const agora = new Date();

  const [prazosAtrasados, prazosHoje, proximosPrazos, proximosCompromissos, financeiro] = await Promise.all([
    Prazo.countDocuments({ ...pendente, dataFim: { $lt: h } }),
    Prazo.countDocuments({ ...pendente, dataFim: h }),
    Prazo.find({ ...pendente, dataFim: { $lte: em7 } })
      .sort({ dataFim: 1 }).limit(10)
      .populate([{ path: 'processo', select: 'titulo numeroCnj' }, { path: 'responsavel', select: 'nome' }]),
    Compromisso.find({
      escritorio: esc, status: 'agendado',
      // Inclui os de hoje que já começaram (audiência das 9h ainda aparece às 10h).
      inicio: { $gte: new Date(agora.getTime() - 12 * 60 * 60 * 1000), $lte: new Date(em7.getTime() + 24 * 60 * 60 * 1000) },
    }).sort({ inicio: 1 }).limit(10).populate([{ path: 'processo', select: 'titulo' }, { path: 'cliente', select: 'nome' }]),
    Lancamento.aggregate([
      { $match: { escritorio: esc, tipo: 'receita' } },
      {
        $group: {
          _id: null,
          recebidoMes: {
            $sum: { $cond: [{ $and: [{ $gte: ['$pagoEm', inicioMes] }, { $lte: ['$pagoEm', fimMes] }] }, { $ifNull: ['$valorPago', '$valor'] }, 0] },
          },
          aReceberMes: {
            $sum: {
              $cond: [
                { $and: [{ $not: [{ $ifNull: ['$pagoEm', false] }] }, { $gte: ['$vencimento', h] }, { $lte: ['$vencimento', fimMes] }] },
                '$valor', 0,
              ],
            },
          },
          atrasado: { $sum: { $cond: [{ $and: [{ $not: [{ $ifNull: ['$pagoEm', false] }] }, { $lt: ['$vencimento', h] }] }, '$valor', 0] } },
          parcelasAtrasadas: { $sum: { $cond: [{ $and: [{ $not: [{ $ifNull: ['$pagoEm', false] }] }, { $lt: ['$vencimento', h] }] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const f = financeiro[0] || {};
  const arred = (n) => Math.round((n || 0) * 100) / 100;
  return {
    prazosAtrasados,
    prazosHoje,
    proximosPrazos,
    proximosCompromissos,
    financeiro: {
      recebidoMes: arred(f.recebidoMes),
      aReceberMes: arred(f.aReceberMes),
      atrasado: arred(f.atrasado),
      parcelasAtrasadas: f.parcelasAtrasadas || 0,
    },
  };
}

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
