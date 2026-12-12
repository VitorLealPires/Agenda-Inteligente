const express = require('express');
const bcrypt = require('bcryptjs');
const Usuario = require('../models/Usuario');
const Escritorio = require('../models/Escritorio');
const { autenticar } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { gerarToken } = require('../services/tokens');
const { registrar } = require('../services/auditoria');
const { HttpError } = require('../utils/http');
const QRCode = require('qrcode');
const { gerarPix } = require('../utils/pix');

const CUSTO_BCRYPT = 11;
// Hash qualquer, usado quando o e-mail não existe: assim o tempo de resposta
// é parecido nos dois casos e ninguém descobre quais e-mails estão cadastrados.
const HASH_FALSO = bcrypt.hashSync('senha-que-nao-existe', CUSTO_BCRYPT);

const hashSenha = (senha) => bcrypt.hash(senha, CUSTO_BCRYPT);

async function perfil(usuario) {
  const escritorio = await Escritorio.findById(usuario.escritorio);
  const recebimento = usuario.recebimento?.toObject ? usuario.recebimento.toObject() : usuario.recebimento;
  return { usuario: { ...usuario.toJSON(), recebimento: recebimento || null }, escritorio };
}

function criarRotasAuth({ limiteLogin }) {
  const router = express.Router();

  router.post('/login', limiteLogin, validar(v.login), async (req, res) => {
    const { email, senha } = req.body;
    const usuario = await Usuario.findOne({ email }).select('+senhaHash +versaoToken');
    const senhaOk = await bcrypt.compare(senha, usuario?.senhaHash || HASH_FALSO);

    if (!usuario || !senhaOk || !usuario.ativo) {
      if (usuario) {
        await registrar(req, {
          acao: 'login_falhou', entidade: 'Usuario', entidadeId: usuario._id,
          escritorio: usuario.escritorio, usuario: usuario._id,
          resumo: usuario.ativo ? 'Senha incorreta' : 'Usuário desativado',
        });
      }
      throw new HttpError(401, 'E-mail ou senha incorretos.');
    }

    usuario.ultimoLoginEm = new Date();
    await usuario.save();
    await registrar(req, {
      acao: 'login', entidade: 'Usuario', entidadeId: usuario._id,
      escritorio: usuario.escritorio, usuario: usuario._id,
    });

    res.json({ token: gerarToken(usuario, req.app.locals.config), ...(await perfil(usuario)) });
  });

  router.get('/me', autenticar, async (req, res) => {
    res.json(await perfil(req.usuario));
  });

  // Troca a própria senha. Desconecta os outros aparelhos e devolve um token novo.
  router.post('/trocar-senha', autenticar, validar(v.trocarSenha), async (req, res) => {
    const usuario = await Usuario.findById(req.usuario._id).select('+senhaHash +versaoToken');
    if (!(await bcrypt.compare(req.body.senhaAtual, usuario.senhaHash))) {
      throw new HttpError(400, 'A senha atual está incorreta.', [
        { campo: 'senhaAtual', mensagem: 'Senha incorreta.' },
      ]);
    }
    usuario.senhaHash = await hashSenha(req.body.novaSenha);
    usuario.versaoToken = (usuario.versaoToken || 0) + 1;
    await usuario.save();
    await registrar(req, { acao: 'senha', entidade: 'Usuario', entidadeId: usuario._id, resumo: 'Trocou a própria senha' });
    res.json({ token: gerarToken(usuario, req.app.locals.config) });
  });

  // Dados para receber pagamentos (chave Pix e CPF do recibo). Exige a senha: quem trocar
  // a chave desvia os pagamentos, então ninguém além do próprio usuário pode alterá-la.
  router.put('/recebimento', autenticar, validar(v.recebimento), async (req, res) => {
    const usuario = await Usuario.findById(req.usuario._id).select('+senhaHash');
    if (!(await bcrypt.compare(req.body.senhaAtual, usuario.senhaHash))) {
      throw new HttpError(400, 'Senha incorreta.', [{ campo: 'senhaAtual', mensagem: 'Senha incorreta.' }]);
    }
    const { senhaAtual: _, ...dados } = req.body;
    const antes = usuario.recebimento?.toObject?.() || {};
    usuario.recebimento = { ...dados, atualizadoEm: new Date() };
    await usuario.save();
    const mudou = (campo) => (antes[campo] ?? null) !== (dados[campo] ?? null);
    await registrar(req, {
      acao: 'atualizar', entidade: 'Usuario', entidadeId: usuario._id,
      resumo: mudou('chave') ? 'Alterou a própria chave Pix' : 'Atualizou os dados de recebimento',
      alteracoes: Object.fromEntries(
        ['cpf', 'tipoChave', 'chave', 'nomeRecebedor', 'cidade'].filter(mudou).map((c) => [c, { de: antes[c] ?? null, para: dados[c] ?? null }])
      ),
    });
    res.json(await perfil(usuario));
  });

  // QR Code de teste com a própria chave (para conferir no app do banco antes de usar com clientes).
  router.get('/recebimento/pix-teste', autenticar, async (req, res) => {
    const usuario = await Usuario.findById(req.usuario._id).select('recebimento');
    const r = usuario.recebimento;
    if (!r?.chave) throw new HttpError(400, 'Cadastre a chave Pix primeiro.');
    const valor = Math.min(1000, Math.max(0.01, Number(req.query.valor) || 1));
    const payload = gerarPix({
      chave: r.chave, nome: r.nomeRecebedor, cidade: r.cidade, valor, txid: 'TESTE', descricao: 'Teste Agenda Inteligente',
    });
    const qrSvg = await QRCode.toString(payload, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    res.json({ payload, qrSvg, valor });
  });

  // Invalida todos os logins abertos do usuário, inclusive o atual.
  router.post('/sair-de-todos', autenticar, async (req, res) => {
    await Usuario.updateOne({ _id: req.usuario._id }, { $inc: { versaoToken: 1 } });
    await registrar(req, { acao: 'logout_geral', entidade: 'Usuario', entidadeId: req.usuario._id });
    res.json({ message: 'Você saiu de todos os dispositivos.' });
  });

  return router;
}

module.exports = { criarRotasAuth, hashSenha };
