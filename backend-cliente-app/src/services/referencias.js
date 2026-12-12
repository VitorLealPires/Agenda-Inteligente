// Confere se cliente, processo e usuários informados pertencem ao escritório de quem pede.
const Cliente = require('../models/Cliente');
const Processo = require('../models/Processo');
const Usuario = require('../models/Usuario');
const { HttpError } = require('../utils/http');

const erroCampo = (campo, mensagem) => new HttpError(400, mensagem, [{ campo, mensagem }]);

async function conferirProcesso(req, id, campo = 'processo') {
  if (!id) return null;
  const processo = await Processo.findOne({ _id: id, escritorio: req.escritorioId }).select('cliente titulo numeroCnj responsaveis');
  if (!processo) throw erroCampo(campo, 'Processo não encontrado.');
  return processo;
}

async function conferirCliente(req, id, campo = 'cliente') {
  if (!id) return null;
  const cliente = await Cliente.exists({ _id: id, escritorio: req.escritorioId });
  if (!cliente) throw erroCampo(campo, 'Cliente não encontrado.');
  return cliente;
}

async function conferirUsuarios(req, ids, campo) {
  const lista = [...new Set((ids || []).filter(Boolean).map(String))];
  if (!lista.length) return;
  const encontrados = await Usuario.countDocuments({ _id: { $in: lista }, escritorio: req.escritorioId });
  if (encontrados !== lista.length) throw erroCampo(campo, 'Usuário não encontrado.');
}

module.exports = { conferirProcesso, conferirCliente, conferirUsuarios, erroCampo };
