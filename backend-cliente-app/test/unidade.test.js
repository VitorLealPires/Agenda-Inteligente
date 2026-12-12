// Testes que não precisam de banco: configuração e validadores de documentos.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { lerEnv } = require('../src/config/env');
const {
  cpfValido, cnpjValido, normalizarTelefone, normalizarCnj,
} = require('../src/utils/documentos');
const { regexBusca } = require('../src/utils/http');
const { gerarCnj, CPF_VALIDO, CNPJ_VALIDO } = require('./ajuda');

const SEGREDO = 'x'.repeat(40);

describe('configuração (lerEnv)', () => {
  test('recusa subir sem JWT_SECRET', () => {
    assert.throws(() => lerEnv({ MONGO_URI: 'mongodb://x' }), /JWT_SECRET não definida/);
  });

  test('recusa a chave de exemplo antiga e chaves curtas', () => {
    assert.throws(() => lerEnv({ MONGO_URI: 'mongodb://x', JWT_SECRET: 'sua_chave_secreta' }), /muito curta/);
    assert.throws(() => lerEnv({ MONGO_URI: 'mongodb://x', JWT_SECRET: 'curta' }), /muito curta/);
  });

  test('recusa subir sem MONGO_URI', () => {
    assert.throws(() => lerEnv({ JWT_SECRET: SEGREDO }), /MONGO_URI/);
  });

  test('recusa SETUP_TOKEN curto', () => {
    assert.throws(() => lerEnv({ MONGO_URI: 'm', JWT_SECRET: SEGREDO, SETUP_TOKEN: 'abc' }), /SETUP_TOKEN/);
  });

  test('lê configuração válida com padrões', () => {
    const c = lerEnv({ MONGO_URI: 'mongodb://x', JWT_SECRET: SEGREDO });
    assert.equal(c.porta, 5000);
    assert.equal(c.setupToken, null);
    assert.ok(c.origensCors.includes('https://agenda-inteligente.vercel.app'));
  });

  test('CORS_ORIGINS aceita lista separada por vírgula', () => {
    const c = lerEnv({ MONGO_URI: 'm', JWT_SECRET: SEGREDO, CORS_ORIGINS: 'https://a.com, https://b.com' });
    assert.deepEqual(c.origensCors, ['https://a.com', 'https://b.com']);
  });
});

describe('documentos', () => {
  test('CPF', () => {
    assert.equal(cpfValido(CPF_VALIDO), true);
    assert.equal(cpfValido('529.982.247-25'), true);
    assert.equal(cpfValido('529.982.247-24'), false);
    assert.equal(cpfValido('111.111.111-11'), false);
    assert.equal(cpfValido('123'), false);
  });

  test('CNPJ', () => {
    assert.equal(cnpjValido(CNPJ_VALIDO), true);
    assert.equal(cnpjValido('11.222.333/0001-81'), true);
    assert.equal(cnpjValido('11.222.333/0001-80'), false);
    assert.equal(cnpjValido('00000000000000'), false);
  });

  test('telefone vira +55DDNNNNNNNNN', () => {
    assert.equal(normalizarTelefone('(86) 99999-8888'), '+5586999998888');
    assert.equal(normalizarTelefone('086999998888'), '+5586999998888');
    assert.equal(normalizarTelefone('+55 86 99999-8888'), '+5586999998888');
    assert.equal(normalizarTelefone('86 3222-1111'), '+558632221111');
    assert.equal(normalizarTelefone('99999-8888'), null);
    assert.equal(normalizarTelefone(''), null);
  });

  test('número CNJ: valida dígito verificador e formata', () => {
    const cnj = gerarCnj(1234, 2023);
    assert.equal(normalizarCnj(cnj), cnj);
    assert.equal(normalizarCnj(cnj.replace(/\D/g, '')), cnj);
    const errado = `${cnj.slice(0, 8)}${(Number(cnj[8]) + 1) % 10}${cnj.slice(9)}`;
    assert.equal(normalizarCnj(errado), null);
    assert.equal(normalizarCnj('123'), null);
  });
});

describe('busca', () => {
  test('ignora acentos e maiúsculas', () => {
    assert.ok(regexBusca('joao').test('João Silva'));
    assert.ok(regexBusca('JOSÉ').test('jose'));
    assert.ok(regexBusca('conceição').test('Maria da Conceicao'));
    assert.ok(!regexBusca('pedro').test('Paulo'));
  });

  test('escapa caracteres especiais', () => {
    assert.doesNotThrow(() => regexBusca('(a+)+$['));
    assert.ok(regexBusca('a.b').test('a.b'));
    assert.ok(!regexBusca('a.b').test('axb'));
  });
});
