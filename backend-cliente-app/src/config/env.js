// Lê e valida as variáveis de ambiente uma única vez.
// Se algo obrigatório estiver faltando, o servidor NÃO sobe: é melhor falhar
// na hora do deploy do que rodar com uma configuração insegura.
require('dotenv').config({ quiet: true });

const ORIGENS_PADRAO = 'https://agenda-inteligente.vercel.app,http://localhost:3000';

function lerEnv(origem = process.env) {
  const erros = [];

  const mongoUri = origem.MONGO_URI;
  if (!mongoUri) erros.push('MONGO_URI não definida (endereço do banco MongoDB).');

  const jwtSecret = origem.JWT_SECRET;
  if (!jwtSecret) {
    erros.push('JWT_SECRET não definida (chave que assina os logins).');
  } else if (jwtSecret.length < 32) {
    erros.push('JWT_SECRET muito curta: use pelo menos 32 caracteres aleatórios.');
  } else if (jwtSecret === 'sua_chave_secreta') {
    erros.push('JWT_SECRET está com o valor de exemplo; gere uma chave nova.');
  }

  const setupToken = origem.SETUP_TOKEN || null;
  if (setupToken && setupToken.length < 16) {
    erros.push('SETUP_TOKEN muito curto: use pelo menos 16 caracteres.');
  }

  if (erros.length) {
    const msg = ['Configuração inválida:', ...erros.map((e) => `  - ${e}`)].join('\n');
    const err = new Error(msg);
    err.code = 'CONFIG_INVALIDA';
    throw err;
  }

  const origensCors = (origem.CORS_ORIGINS || ORIGENS_PADRAO)
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return {
    nodeEnv: origem.NODE_ENV || 'development',
    porta: Number(origem.PORT) || 5000,
    mongoUri,
    jwtSecret,
    jwtExpiraEm: origem.JWT_EXPIRES_IN || '12h',
    setupToken,
    origensCors,
    // Endereço das telas, usado em links que saem do sistema (ex.: eventos da agenda).
    urlFrontend: (origem.FRONTEND_URL || origensCors[0] || '').replace(/\/$/, ''),
  };
}

module.exports = { lerEnv };
