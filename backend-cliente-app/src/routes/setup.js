// Instalação inicial: cria o escritório e o primeiro administrador.
// Só funciona enquanto não existir nenhum usuário E se a variável SETUP_TOKEN
// estiver configurada no servidor (o código precisa ser informado na tela).
const crypto = require('crypto');
const express = require('express');
const Usuario = require('../models/Usuario');
const Escritorio = require('../models/Escritorio');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { gerarToken } = require('../services/tokens');
const { registrar } = require('../services/auditoria');
const { hashSenha } = require('./auth');
const { HttpError } = require('../utils/http');

function tokensIguais(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function criarRotasSetup({ limiteLogin }) {
  const router = express.Router();

  router.get('/status', async (req, res) => {
    const usuarios = await Usuario.estimatedDocumentCount();
    res.json({ necessario: usuarios === 0, habilitado: Boolean(req.app.locals.config.setupToken) });
  });

  router.post('/', limiteLogin, validar(v.setup), async (req, res) => {
    const { setupToken } = req.app.locals.config;
    if (!setupToken) {
      throw new HttpError(403, 'Instalação desabilitada: configure SETUP_TOKEN no servidor.');
    }
    if (!tokensIguais(req.body.token, setupToken)) {
      throw new HttpError(403, 'Código de instalação incorreto.');
    }
    if ((await Usuario.countDocuments()) > 0) {
      throw new HttpError(409, 'O sistema já foi instalado. Faça login.');
    }

    const escritorio = await Escritorio.create(req.body.escritorio);
    const { senha, ...dadosAdmin } = req.body.admin;
    const admin = await Usuario.create({
      ...dadosAdmin,
      escritorio: escritorio._id,
      papel: 'admin',
      senhaHash: await hashSenha(senha),
      ultimoLoginEm: new Date(),
    });

    await registrar(req, {
      acao: 'setup', entidade: 'Escritorio', entidadeId: escritorio._id,
      escritorio: escritorio._id, usuario: admin._id, resumo: 'Instalação inicial do sistema',
    });

    res.status(201).json({ token: gerarToken(admin, req.app.locals.config), usuario: admin, escritorio });
  });

  return router;
}

module.exports = { criarRotasSetup };
