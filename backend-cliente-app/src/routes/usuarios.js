const express = require('express');
const Usuario = require('../models/Usuario');
const { permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { hashSenha } = require('./auth');
const { registrar, diferencas } = require('../services/auditoria');
const { HttpError, naoEncontrado } = require('../utils/http');

const router = express.Router();

async function buscar(req) {
  const usuario = await Usuario.findOne({ _id: req.params.id, escritorio: req.escritorioId }).select('+versaoToken');
  if (!usuario) throw naoEncontrado('Usuário');
  return usuario;
}

// Garante que o escritório nunca fique sem nenhum administrador ativo.
async function garantirOutroAdmin(req, usuario) {
  const outros = await Usuario.countDocuments({
    escritorio: req.escritorioId, papel: 'admin', ativo: true, _id: { $ne: usuario._id },
  });
  if (outros === 0) {
    throw new HttpError(400, 'O escritório precisa de pelo menos um administrador ativo.');
  }
}

// Todos os usuários do escritório veem a lista (para escolher responsáveis).
router.get('/', async (req, res) => {
  const usuarios = await Usuario.find({ escritorio: req.escritorioId }).sort({ ativo: -1, nome: 1 });
  res.json(usuarios);
});

router.post('/', permitir('admin'), validar(v.criarUsuario), async (req, res) => {
  const { senha, ...dados } = req.body;
  const usuario = await Usuario.create({
    ...dados,
    escritorio: req.escritorioId,
    senhaHash: await hashSenha(senha),
  });
  await registrar(req, {
    acao: 'criar', entidade: 'Usuario', entidadeId: usuario._id,
    resumo: `Cadastrou o usuário ${usuario.nome} (${usuario.papel})`,
  });
  res.status(201).json(usuario);
});

router.put('/:id', permitir('admin'), validar(v.atualizarUsuario), async (req, res) => {
  const usuario = await buscar(req);
  const antes = usuario.toJSON();
  const perdeAdmin = usuario.papel === 'admin' && (req.body.papel !== 'admin' || req.body.ativo === false);
  if (perdeAdmin && usuario.ativo) await garantirOutroAdmin(req, usuario);
  if (req.body.ativo === false && usuario._id.equals(req.usuario._id)) {
    throw new HttpError(400, 'Você não pode desativar o seu próprio usuário.');
  }

  usuario.set(req.body);
  // Desativar desconecta o usuário imediatamente.
  if (req.body.ativo === false && antes.ativo) usuario.versaoToken = (usuario.versaoToken || 0) + 1;
  await usuario.save();

  await registrar(req, {
    acao: 'atualizar', entidade: 'Usuario', entidadeId: usuario._id,
    alteracoes: diferencas(antes, usuario.toJSON()),
  });
  res.json(usuario);
});

// Admin define uma senha provisória para outro usuário (esqueceu a senha, por exemplo).
router.post('/:id/senha', permitir('admin'), validar(v.redefinirSenha), async (req, res) => {
  const usuario = await buscar(req);
  usuario.senhaHash = await hashSenha(req.body.senha);
  usuario.versaoToken = (usuario.versaoToken || 0) + 1;
  await usuario.save();
  await registrar(req, {
    acao: 'senha', entidade: 'Usuario', entidadeId: usuario._id,
    resumo: `Redefiniu a senha de ${usuario.nome}`,
  });
  res.json({ message: 'Senha redefinida. Informe a nova senha ao usuário.' });
});

module.exports = router;
