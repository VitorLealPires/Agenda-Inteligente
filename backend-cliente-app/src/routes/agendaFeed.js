// Agenda no Google Agenda / iPhone / Outlook por "assinatura" de um link .ics.
//
// Cada usuário pode criar um link secreto. Quem tem o link vê os compromissos e
// prazos (é assim que os apps de calendário funcionam: eles não fazem login).
// Por isso guardamos só o hash do código, o link aparece uma única vez e pode
// ser desativado ou trocado a qualquer momento.
const crypto = require('crypto');
const express = require('express');
const Usuario = require('../models/Usuario');
const Compromisso = require('../models/Compromisso');
const Prazo = require('../models/Prazo');
const Escritorio = require('../models/Escritorio');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar } = require('../services/auditoria');
const { gerarIcs } = require('../utils/ics');
const { HttpError } = require('../utils/http');

const DIA = 24 * 60 * 60 * 1000;
const TIPOS = {
  audiencia: 'Audiência', reuniao: 'Reunião', pericia: 'Perícia',
  atendimento: 'Atendimento', diligencia: 'Diligência', outro: 'Compromisso',
};

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

function urlDoFeed(req, token) {
  return `${req.protocol}://${req.get('host')}/agenda/feed/${token}.ics`;
}

const descreverProcesso = (p) => (p ? [p.titulo, p.numeroCnj && `nº ${p.numeroCnj}`].filter(Boolean).join(' — ') : null);

// Monta os eventos de um usuário (só os dele ou do escritório inteiro).
async function eventosDoUsuario(usuario, { urlFrontend, agora = new Date() }) {
  const escopo = usuario.agendaFeed?.escopo || 'meus';
  const base = { escritorio: usuario.escritorio };

  const filtroCompromissos = {
    ...base,
    status: { $ne: 'cancelado' },
    inicio: { $gte: new Date(agora.getTime() - 90 * DIA), $lte: new Date(agora.getTime() + 400 * DIA) },
  };
  const filtroPrazos = {
    ...base,
    status: 'pendente',
    dataFim: { $gte: new Date(agora.getTime() - 30 * DIA), $lte: new Date(agora.getTime() + 400 * DIA) },
  };
  if (escopo === 'meus') {
    filtroCompromissos.$or = [
      { participantes: usuario._id },
      { participantes: { $size: 0 }, criadoPor: usuario._id },
    ];
    filtroPrazos.$or = [
      { responsavel: usuario._id },
      { responsavel: null, criadoPor: usuario._id },
    ];
  }

  const [compromissos, prazos] = await Promise.all([
    Compromisso.find(filtroCompromissos)
      .sort({ inicio: 1 })
      .limit(2000)
      .populate('processo', 'titulo numeroCnj')
      .populate('cliente', 'nome')
      .lean(),
    Prazo.find(filtroPrazos)
      .sort({ dataFim: 1 })
      .limit(2000)
      .populate('processo', 'titulo numeroCnj')
      .populate('cliente', 'nome')
      .lean(),
  ]);

  const link = (caminho) => (urlFrontend ? `${urlFrontend}${caminho}` : undefined);

  const eventos = [];
  for (const c of compromissos) {
    const descricao = [
      TIPOS[c.tipo] || 'Compromisso',
      c.processo && `Processo: ${descreverProcesso(c.processo)}`,
      c.cliente && `Cliente: ${c.cliente.nome}`,
      c.link && `Link da sala virtual: ${c.link}`,
      c.observacoes,
    ].filter(Boolean).join('\n');
    eventos.push({
      uid: `compromisso-${c._id}@agenda-inteligente`,
      titulo: c.status === 'realizado' ? `✓ ${c.titulo}` : c.titulo,
      inicio: c.inicio,
      fim: c.fim,
      diaInteiro: c.diaInteiro,
      local: c.local || c.link,
      descricao,
      url: c.processo ? link(`/processos/${c.processo._id}`) : link('/agenda'),
      alarmeMinutos: c.status === 'agendado' ? (c.tipo === 'audiencia' ? 120 : 60) : null,
    });
  }
  for (const p of prazos) {
    const descricao = [
      p.processo && `Processo: ${descreverProcesso(p.processo)}`,
      p.cliente && `Cliente: ${p.cliente.nome}`,
      p.dias && `${p.dias} dia(s) ${p.contagem === 'corridos' ? 'corridos' : 'úteis'}${p.emDobro ? ' (em dobro)' : ''}`,
      p.observacoes,
      'Confira o vencimento no sistema antes de protocolar.',
    ].filter(Boolean).join('\n');
    eventos.push({
      uid: `prazo-${p._id}@agenda-inteligente`,
      titulo: `${p.prioridade === 'alta' ? '❗ ' : ''}Prazo: ${p.descricao}${p.cliente ? ` — ${p.cliente.nome}` : ''}`,
      inicio: p.dataFim,
      diaInteiro: true,
      descricao,
      url: p.processo ? link(`/processos/${p.processo._id}`) : link('/prazos'),
      // Dia inteiro começa à meia-noite: 15 horas antes = 9h da véspera.
      alarmeMinutos: 15 * 60,
    });
  }
  return { eventos, escopo };
}

// ---------- Rota pública, lida pelo app de calendário ----------

const rotasPublicas = express.Router();

rotasPublicas.get('/:arquivo', async (req, res) => {
  const token = String(req.params.arquivo).replace(/\.ics$/i, '');
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) throw new HttpError(404, 'Agenda não encontrada.');

  const usuario = await Usuario.findOne({ 'agendaFeed.tokenHash': hashToken(token) });
  if (!usuario || !usuario.ativo) throw new HttpError(404, 'Agenda não encontrada.');

  const escritorio = await Escritorio.findById(usuario.escritorio).select('nome').lean();
  const { eventos, escopo } = await eventosDoUsuario(usuario, { urlFrontend: req.app.locals.config.urlFrontend });

  const nome = escopo === 'escritorio'
    ? `${escritorio?.nome || 'Escritório'} (Agenda Inteligente)`
    : `${usuario.nome.split(' ')[0]} — Agenda Inteligente`;

  res.set({
    'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': 'inline; filename="agenda.ics"',
    'Cache-Control': 'private, max-age=300',
    'X-Robots-Tag': 'noindex',
  });
  res.send(gerarIcs({ nome, descricao: 'Prazos e compromissos do escritório', eventos }));
});

// ---------- Rotas da conta (exigem login) ----------

const rotasConta = express.Router();

const situacao = (usuario) => ({
  ativo: Boolean(usuario.agendaFeed?.criadoEm),
  escopo: usuario.agendaFeed?.escopo || 'meus',
  criadoEm: usuario.agendaFeed?.criadoEm || null,
});

rotasConta.get('/', async (req, res) => {
  res.json(situacao(req.usuario));
});

// Cria um link novo. Se já existia, o antigo para de funcionar.
rotasConta.post('/', validar(v.agendaFeed), async (req, res) => {
  const token = crypto.randomBytes(32).toString('base64url');
  const usuario = req.usuario;
  const jaTinha = Boolean(usuario.agendaFeed?.criadoEm);
  usuario.agendaFeed = { tokenHash: hashToken(token), escopo: req.body.escopo, criadoEm: new Date() };
  await usuario.save();
  await registrar(req, {
    acao: 'atualizar',
    entidade: 'Usuario',
    entidadeId: usuario._id,
    resumo: jaTinha ? 'Trocou o link da agenda no celular' : 'Criou o link da agenda no celular',
  });
  res.status(201).json({ ...situacao(usuario), url: urlDoFeed(req, token) });
});

// Muda o que aparece (só meus / escritório inteiro) sem trocar o link.
rotasConta.patch('/', validar(v.agendaFeed), async (req, res) => {
  const usuario = req.usuario;
  if (!usuario.agendaFeed?.criadoEm) throw new HttpError(404, 'Você ainda não criou o link da agenda.');
  usuario.agendaFeed.escopo = req.body.escopo;
  await usuario.save();
  res.json(situacao(usuario));
});

rotasConta.delete('/', async (req, res) => {
  const usuario = req.usuario;
  await Usuario.updateOne({ _id: usuario._id }, { $unset: { agendaFeed: 1 } });
  await registrar(req, {
    acao: 'atualizar', entidade: 'Usuario', entidadeId: usuario._id, resumo: 'Desativou o link da agenda no celular',
  });
  res.json({ ativo: false, escopo: 'meus', criadoEm: null });
});

module.exports = { rotasPublicas, rotasConta, eventosDoUsuario, hashToken };
