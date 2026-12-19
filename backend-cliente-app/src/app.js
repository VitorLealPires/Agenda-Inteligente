const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const { rateLimit } = require('express-rate-limit');

const { autenticar } = require('./middlewares/auth');
const { rotaNaoEncontrada, tratarErros } = require('./middlewares/erros');
const { criarRotasAuth } = require('./routes/auth');
const { criarRotasSetup } = require('./routes/setup');
const agendaFeed = require('./routes/agendaFeed');
const avisos = require('./routes/avisos');
const { criarEnviador } = require('./services/email');

// Monta o app Express. Separado do server.js para que os testes usem o app
// sem abrir porta de rede.
function criarApp(config, { limiteTentativasLogin = 10, limiteAgendador: maxAgendador = 5, enviarEmail } = {}) {
  const app = express();
  app.locals.config = config;
  // Função que envia e-mails (Brevo), ou null se não configurado. Os testes trocam por uma falsa.
  app.locals.enviarEmail = enviarEmail !== undefined ? enviarEmail : criarEnviador(config.email);

  // O Render coloca um proxy na frente do app; sem isto o IP de todos seria o mesmo.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(cors({ origin: config.origensCors }));
  app.use(express.json({ limit: '1mb' }));

  // Proteções contra força bruta e abuso.
  app.use(rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Muitas requisições. Aguarde um minuto.' },
  }));
  const limiteLogin = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: limiteTentativasLogin,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Muitas tentativas. Aguarde 15 minutos e tente novamente.' },
  });

  // Rota pública para o Render (e você) checarem se o servidor está de pé.
  app.get('/saude', (_req, res) => {
    res.json({ status: 'ok', banco: mongoose.connection.readyState === 1 ? 'conectado' : 'desconectado' });
  });

  // Link da agenda lido pelo Google Agenda / iPhone (sem login; o código do link é a senha).
  const limiteFeed = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Muitas requisições. Aguarde um minuto.' },
  });
  app.use('/agenda/feed', limiteFeed, agendaFeed.rotasPublicas);
  app.use('/auth/agenda-feed', autenticar, agendaFeed.rotasConta);

  // Disparo diário dos avisos de prazo (agendador, com AVISOS_TOKEN) e preferências do usuário.
  const limiteAgendador = rateLimit({
    windowMs: 60 * 1000,
    limit: maxAgendador,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Muitas requisições. Aguarde um minuto.' },
  });
  app.use('/avisos', limiteAgendador, avisos.rotasAgendador);
  app.use('/auth/avisos', autenticar, avisos.rotasConta);

  app.use('/auth', criarRotasAuth({ limiteLogin }));
  app.use('/setup', criarRotasSetup({ limiteLogin }));

  // Daqui para baixo, tudo exige login.
  app.use('/escritorio', autenticar, require('./routes/escritorio'));
  app.use('/usuarios', autenticar, require('./routes/usuarios'));
  app.use('/clientes', autenticar, require('./routes/clientes'));
  app.use('/processos', autenticar, require('./routes/processos'));
  app.use('/anotacoes', autenticar, require('./routes/anotacoes'));
  app.use('/painel', autenticar, require('./routes/painel'));
  app.use('/feriados', autenticar, require('./routes/feriados'));
  app.use('/prazos', autenticar, require('./routes/prazos'));
  app.use('/compromissos', autenticar, require('./routes/compromissos'));
  app.use('/lancamentos', autenticar, require('./routes/lancamentos'));
  app.use('/modelos', autenticar, require('./routes/modelos'));

  app.use(rotaNaoEncontrada);
  app.use(tratarErros);
  return app;
}

module.exports = { criarApp };
