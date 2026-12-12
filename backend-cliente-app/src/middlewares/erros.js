const mongoose = require('mongoose');
const { HttpError } = require('../utils/http');

const NOMES_CAMPOS_UNICOS = {
  cpfCnpj: 'Já existe um cliente com este CPF/CNPJ.',
  numeroCnj: 'Já existe um processo com este número.',
  email: 'Já existe um usuário com este e-mail.',
};

function rotaNaoEncontrada(req, _res, next) {
  next(new HttpError(404, `Rota não encontrada: ${req.method} ${req.path}`));
}

// Converte qualquer erro numa resposta JSON padronizada: { message, detalhes? }.
// Erros inesperados (500) não expõem detalhes internos ao navegador.
// eslint-disable-next-line no-unused-vars
function tratarErros(err, req, res, _next) {
  let status = 500;
  let corpo = { message: 'Erro interno. Tente novamente em instantes.' };

  if (err instanceof HttpError) {
    status = err.status;
    corpo = { message: err.message, ...(err.detalhes && { detalhes: err.detalhes }) };
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    corpo = {
      message: 'Verifique os campos destacados.',
      detalhes: Object.values(err.errors).map((e) => ({ campo: e.path, mensagem: e.message })),
    };
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    corpo = { message: `Valor inválido para "${err.path}".` };
  } else if (err?.code === 11000) {
    status = 409;
    const campo = Object.keys(err.keyPattern || {}).find((k) => k !== 'escritorio');
    corpo = { message: NOMES_CAMPOS_UNICOS[campo] || 'Registro duplicado.' };
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    corpo = { message: 'Corpo da requisição não é um JSON válido.' };
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    corpo = { message: 'Requisição grande demais.' };
  }

  if (status >= 500) console.error(`[erro] ${req.method} ${req.originalUrl}`, err);
  res.status(status).json(corpo);
}

module.exports = { rotaNaoEncontrada, tratarErros };
