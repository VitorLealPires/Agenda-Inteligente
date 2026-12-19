// Utilitários compartilhados pelos testes.
// Cada arquivo de teste usa um banco próprio, apagado no final.
const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { criarApp } = require('../src/app');
const { conectar, desconectar } = require('../src/db');
const { lerEnv } = require('../src/config/env');
const { gerarToken } = require('../src/services/tokens');
const Escritorio = require('../src/models/Escritorio');
const Usuario = require('../src/models/Usuario');

const BASE = process.env.MONGO_URI_TESTE || 'mongodb://127.0.0.1:27017';
const SETUP_TOKEN = 'codigo-de-instalacao-teste';

function configTeste(extra = {}) {
  return lerEnv({
    MONGO_URI: `${BASE}/agenda_teste_${crypto.randomBytes(4).toString('hex')}`,
    JWT_SECRET: crypto.randomBytes(32).toString('hex'),
    SETUP_TOKEN,
    ...extra,
  });
}

async function iniciar(opcoes = {}) {
  const config = configTeste(opcoes.env);
  await conectar(config.mongoUri, { log: () => {} });
  const app = criarApp(config, {
    limiteTentativasLogin: opcoes.limiteTentativasLogin ?? 1000,
    limiteAgendador: 1000,
    enviarEmail: opcoes.enviarEmail ?? null,
  });
  return { app, config, api: () => request(app) };
}

async function encerrar() {
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await desconectar();
}

const ADMIN = { nome: 'Maria Advogada', email: 'maria@escritorio.com', senha: 'senha-forte-123' };

// Instala o sistema pela rota /setup e devolve o token do admin.
async function instalar(app) {
  const res = await request(app).post('/setup').send({
    token: SETUP_TOKEN,
    escritorio: { nome: 'Escritório Teste', uf: 'PI', cidade: 'Teresina' },
    admin: ADMIN,
  });
  if (res.status !== 201) throw new Error(`setup falhou: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token, usuario: res.body.usuario, escritorio: res.body.escritorio };
}

// Cria um usuário direto no banco (útil para outros papéis e outros escritórios).
async function criarUsuario(config, { escritorio, papel = 'advogado', email, senha = 'senha-forte-123' } = {}) {
  const esc = escritorio || (await Escritorio.create({ nome: `Outro escritório ${Date.now()}` }))._id;
  const usuario = await Usuario.create({
    escritorio: esc,
    nome: `Usuário ${papel}`,
    email: email || `${papel}-${crypto.randomBytes(3).toString('hex')}@teste.com`,
    papel,
    senhaHash: await bcrypt.hash(senha, 4),
  });
  return { usuario, token: gerarToken(usuario, config), escritorio: esc };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

// Documentos válidos para testes.
const CPF_VALIDO = '52998224725';
const CPF_VALIDO_2 = '11144477735';
const CNPJ_VALIDO = '11222333000181';

// Gera um número CNJ válido (dígito verificador correto).
function gerarCnj(sequencial = 1, ano = 2024, j = '8', tr = '18', origem = '0001') {
  const n = String(sequencial).padStart(7, '0');
  const base = `${n}${ano}${j}${tr}${origem}00`;
  let resto = 0;
  for (const ch of base) resto = (resto * 10 + Number(ch)) % 97;
  const dv = String(98 - resto).padStart(2, '0');
  return `${n}-${dv}.${ano}.${j}.${tr}.${origem}`;
}

module.exports = {
  iniciar, encerrar, instalar, criarUsuario, auth, configTeste,
  ADMIN, SETUP_TOKEN, CPF_VALIDO, CPF_VALIDO_2, CNPJ_VALIDO, gerarCnj,
};
