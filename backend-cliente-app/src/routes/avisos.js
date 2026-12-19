// Avisos de prazo por e-mail.
//  - POST /avisos/executar: chamado pelo agendador, com o AVISOS_TOKEN (sem login de usuário).
//  - /auth/avisos: preferências do próprio usuário e e-mail de teste.
const crypto = require('crypto');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const Usuario = require('../models/Usuario');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar } = require('../services/auditoria');
const { executarAvisos, avisoDoUsuario, escaparHtml, DIAS_PADRAO } = require('../services/avisos');
const { hojeIso } = require('../services/calendario');
const { HttpError } = require('../utils/http');

const mesmoCodigo = (a, b) => {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
};

// ---------- Agendador ----------

const rotasAgendador = express.Router();

rotasAgendador.post('/executar', async (req, res) => {
  const { avisosToken, urlFrontend } = req.app.locals.config;
  const [esquema, token] = (req.get('authorization') || '').split(' ');
  if (!avisosToken) throw new HttpError(503, 'Avisos por e-mail desligados: falta AVISOS_TOKEN no servidor.');
  if (!token || !/^Bearer$/i.test(esquema) || !mesmoCodigo(token, avisosToken)) {
    throw new HttpError(401, 'Código do agendador inválido.');
  }
  const enviar = req.app.locals.enviarEmail;
  if (!enviar) throw new HttpError(503, 'Avisos por e-mail desligados: falta BREVO_API_KEY no servidor.');

  const resultado = await executarAvisos({ enviar, urlFrontend });
  console.log(`📧 Avisos de prazo ${resultado.data}: ${JSON.stringify(resultado)}`);
  res.json(resultado);
});

// ---------- Preferências do usuário ----------

const rotasConta = express.Router();

const preferencias = (usuario, req) => ({
  email: usuario.avisos?.email !== false,
  diasAntes: usuario.avisos?.diasAntes || DIAS_PADRAO,
  enderecoEmail: usuario.email,
  servicoAtivo: Boolean(req.app.locals.enviarEmail),
});

rotasConta.get('/', async (req, res) => {
  res.json(preferencias(req.usuario, req));
});

rotasConta.put('/', validar(v.avisos), async (req, res) => {
  const antes = preferencias(req.usuario, req);
  const usuario = await Usuario.findByIdAndUpdate(
    req.usuario._id,
    { avisos: { email: req.body.email, diasAntes: req.body.diasAntes } },
    { new: true, runValidators: true }
  );
  await registrar(req, {
    acao: 'atualizar', entidade: 'Usuario', entidadeId: usuario._id,
    resumo: req.body.email ? `Avisos por e-mail ligados (${req.body.diasAntes} dias antes)` : 'Avisos por e-mail desligados',
    alteracoes: {
      ...(antes.email !== req.body.email && { 'avisos.email': { de: antes.email, para: req.body.email } }),
      ...(antes.diasAntes !== req.body.diasAntes && { 'avisos.diasAntes': { de: antes.diasAntes, para: req.body.diasAntes } }),
    },
  });
  res.json(preferencias(usuario, req));
});

// Manda agora, para o próprio usuário, o aviso que ele receberia hoje.
const limiteTeste = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => String(req.usuario._id),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Muitos e-mails de teste. Aguarde 15 minutos.' },
});

rotasConta.post('/teste', limiteTeste, async (req, res) => {
  const enviar = req.app.locals.enviarEmail;
  if (!enviar) throw new HttpError(503, 'O envio de e-mails ainda não foi configurado no servidor.');
  const { urlFrontend } = req.app.locals.config;
  const usuario = req.usuario;
  const aviso = await avisoDoUsuario(usuario, { hoje: hojeIso(), urlFrontend });
  const conteudo = aviso || {
    assunto: 'Teste: avisos de prazo da Agenda Inteligente',
    texto: `Olá, ${usuario.nome}.\n\nOs avisos por e-mail estão funcionando. Hoje você não tem prazos atrasados nem nos próximos ${usuario.avisos?.diasAntes || DIAS_PADRAO} dias.`,
    html: `<p>Olá, ${escaparHtml(usuario.nome)}.</p><p>Os avisos por e-mail estão funcionando. Hoje você não tem prazos atrasados nem nos próximos ${usuario.avisos?.diasAntes || DIAS_PADRAO} dias.</p>`,
  };
  try {
    await enviar({ para: usuario.email, nome: usuario.nome, assunto: `[Teste] ${conteudo.assunto}`, html: conteudo.html, texto: conteudo.texto });
  } catch (err) {
    console.error(`E-mail de teste falhou: ${err.message}`);
    throw new HttpError(502, 'O serviço de e-mail recusou o envio. Confira a configuração do Brevo.');
  }
  res.json({ message: `E-mail enviado para ${usuario.email}.`, prazos: aviso?.quantidade || 0 });
});

module.exports = { rotasAgendador, rotasConta };
