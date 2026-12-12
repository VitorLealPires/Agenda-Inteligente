const Usuario = require('../models/Usuario');
const { verificarToken } = require('../services/tokens');
const { HttpError } = require('../utils/http');

// Exige um login válido. Coloca o usuário em req.usuario e o escritório em req.escritorioId.
async function autenticar(req, _res, next) {
  const [esquema, token] = (req.get('authorization') || '').split(' ');
  if (!token || !/^Bearer$/i.test(esquema)) {
    throw new HttpError(401, 'Faça login para continuar.');
  }

  let payload;
  try {
    payload = verificarToken(token, req.app.locals.config);
  } catch {
    throw new HttpError(401, 'Sua sessão expirou. Faça login novamente.');
  }

  // Confere no banco a cada requisição: usuário desativado ou com senha trocada
  // perde o acesso na hora, sem esperar o token expirar.
  const usuario = await Usuario.findById(payload.sub).select('+versaoToken');
  if (!usuario || !usuario.ativo || (usuario.versaoToken || 0) !== payload.v) {
    throw new HttpError(401, 'Sua sessão expirou. Faça login novamente.');
  }

  req.usuario = usuario;
  req.escritorioId = usuario.escritorio;
  next();
}

// Restringe a rota a alguns papéis: router.delete('/:id', permitir('admin', 'advogado'), ...)
function permitir(...papeis) {
  return (req, _res, next) => {
    if (!papeis.includes(req.usuario?.papel)) {
      throw new HttpError(403, 'Você não tem permissão para esta ação.');
    }
    next();
  };
}

module.exports = { autenticar, permitir };
