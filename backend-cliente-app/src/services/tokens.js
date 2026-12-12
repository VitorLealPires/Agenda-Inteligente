const jwt = require('jsonwebtoken');

// O token carrega: id do usuário (sub), escritório (esc) e a "versão" do login (v).
// Se a versão no banco mudar (troca de senha, "sair de todos"), o token deixa de valer.
function gerarToken(usuario, config) {
  return jwt.sign(
    { sub: String(usuario._id), esc: String(usuario.escritorio), v: usuario.versaoToken || 0 },
    config.jwtSecret,
    { expiresIn: config.jwtExpiraEm, algorithm: 'HS256' }
  );
}

function verificarToken(token, config) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
}

module.exports = { gerarToken, verificarToken };
