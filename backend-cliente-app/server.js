// Ponto de entrada (o Render roda "node server.js").
const { lerEnv } = require('./src/config/env');
const { criarApp } = require('./src/app');
const { conectar } = require('./src/db');

async function iniciar() {
  let config;
  try {
    config = lerEnv();
  } catch (err) {
    console.error(`\n❌ ${err.message}\n\nVeja o arquivo .env.example e o README.\n`);
    process.exit(1);
  }

  try {
    await conectar(config.mongoUri);
    console.log('✅ MongoDB conectado');
  } catch (err) {
    console.error('❌ Não foi possível conectar ao MongoDB:', err.message);
    process.exit(1);
  }

  const app = criarApp(config);
  app.listen(config.porta, () => console.log(`🚀 Servidor rodando na porta ${config.porta}`));
}

iniciar();
