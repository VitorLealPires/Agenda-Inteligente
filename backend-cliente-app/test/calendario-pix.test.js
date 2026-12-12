const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { criarCalendario, pascoa, iso, hojeIso } = require('../src/services/calendario');
const { gerarPix, crc16, normalizarChavePix, mascararChave, textoPix } = require('../src/utils/pix');
const { valorPorExtenso } = require('../src/utils/extenso');

describe('calendário forense', () => {
  const cal = criarCalendario();

  test('calcula a Páscoa e os feriados móveis', () => {
    assert.equal(iso(pascoa(2024)), '2024-03-31');
    assert.equal(iso(pascoa(2025)), '2025-04-20');
    assert.equal(iso(pascoa(2026)), '2026-04-05');
    assert.equal(cal.feriado('2026-02-16'), 'Carnaval (segunda-feira)');
    assert.equal(cal.feriado('2026-02-17'), 'Carnaval (terça-feira)');
    assert.equal(cal.feriado('2026-04-03'), 'Sexta-feira Santa');
    assert.equal(cal.feriado('2026-06-04'), 'Corpus Christi');
    assert.equal(cal.feriado('2026-11-20'), 'Dia Nacional de Zumbi e da Consciência Negra');
    assert.equal(cal.feriado('2026-03-10'), null);
  });

  test('fim de semana, recesso e feriado não são dias úteis', () => {
    assert.equal(cal.motivoNaoUtil('2026-03-07'), 'Sábado');
    assert.equal(cal.motivoNaoUtil('2026-03-08'), 'Domingo');
    assert.equal(cal.motivoNaoUtil('2027-01-05'), 'Recesso forense (CPC art. 220)');
    assert.equal(cal.motivoNaoUtil('2026-12-25'), 'Natal');
    assert.equal(cal.motivoNaoUtil('2026-03-09'), null);
  });

  test('15 dias úteis a partir de uma sexta-feira', () => {
    const r = cal.calcularPrazo({ dataPublicacao: '2026-03-06', dias: 15 });
    assert.equal(r.inicioContagem, '2026-03-09');
    assert.equal(r.dataFim, '2026-03-27');
    assert.ok(r.diasNaoUteis.some((d) => d.data === '2026-03-14' && d.motivo === 'Sábado'));
  });

  test('pula a Sexta-feira Santa e, se marcada, a Quinta-feira Santa', () => {
    assert.equal(cal.calcularPrazo({ dataPublicacao: '2026-03-30', dias: 5 }).dataFim, '2026-04-07');
    const comQuinta = criarCalendario({ opcionais: ['quinta_santa'] });
    assert.equal(comQuinta.calcularPrazo({ dataPublicacao: '2026-03-30', dias: 5 }).dataFim, '2026-04-08');
  });

  test('recesso de fim de ano suspende a contagem', () => {
    const r = cal.calcularPrazo({ dataPublicacao: '2026-12-18', dias: 5 });
    assert.equal(r.inicioContagem, '2027-01-21');
    assert.equal(r.dataFim, '2027-01-27');
  });

  test('disponibilização no DJe: publicação no dia útil seguinte', () => {
    const r = cal.calcularPrazo({ dataPublicacao: '2026-03-06', dias: 15, disponibilizacao: true });
    assert.equal(r.publicacao, '2026-03-09');
    assert.equal(r.inicioContagem, '2026-03-10');
    assert.equal(r.dataFim, '2026-03-30');
  });

  test('prazo em dobro', () => {
    const r = cal.calcularPrazo({ dataPublicacao: '2026-03-06', dias: 15, emDobro: true });
    assert.equal(r.diasContados, 30);
    assert.equal(r.dataFim, '2026-04-20'); // pula a Sexta-feira Santa (03/04)
  });

  test('dias corridos: vencimento no fim de semana passa para segunda', () => {
    assert.equal(cal.calcularPrazo({ dataPublicacao: '2026-03-06', dias: 10, contagem: 'corridos' }).dataFim, '2026-03-18');
    const r = cal.calcularPrazo({ dataPublicacao: '2026-03-03', dias: 5, contagem: 'corridos' });
    assert.equal(r.dataFim, '2026-03-09');
    assert.match(r.diasNaoUteis.at(-1).motivo, /prorrogado/);
  });

  test('feriados do escritório: avulsos e recorrentes', () => {
    const c = criarCalendario({
      personalizados: [
        { data: new Date('2026-08-16T00:00:00Z'), descricao: 'Aniversário da cidade', recorrente: true },
        { data: new Date('2026-03-10T00:00:00Z'), descricao: 'Suspensão do expediente', recorrente: false },
      ],
    });
    assert.equal(c.feriado('2027-08-16'), 'Aniversário da cidade');
    assert.equal(c.feriado('2026-03-10'), 'Suspensão do expediente');
    assert.equal(c.feriado('2027-03-10'), null);
    assert.equal(c.calcularPrazo({ dataPublicacao: '2026-03-06', dias: 15 }).dataFim, '2026-03-30');
    const lista = c.listarAno(2026);
    assert.ok(lista.find((f) => f.data === '2026-08-16' && f.origem === 'escritorio'));
    assert.ok(lista.find((f) => f.data === '2026-12-25' && f.origem === 'nacional'));
  });

  test('"hoje" segue o horário de Brasília', () => {
    // 01h UTC do dia 10 ainda é dia 9 em Brasília.
    assert.equal(hojeIso(new Date('2026-03-10T01:00:00Z')), '2026-03-09');
    assert.equal(hojeIso(new Date('2026-03-10T04:00:00Z')), '2026-03-10');
  });
});

describe('Pix copia e cola', () => {
  test('CRC16 confere com o exemplo do Banco Central', () => {
    const exemplo = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304';
    assert.equal(crc16(exemplo), '1D3D');
  });

  test('monta o código com chave, valor, nome sem acento e CRC válido', () => {
    const payload = gerarPix({
      chave: '52998224725', nome: 'José da Conceição Araújo Filho', cidade: 'São João do Piauí',
      valor: 100.5, txid: '65f0c0ffee0000000000abcd', descricao: 'Parcela 1 de 3',
    });
    assert.ok(payload.startsWith('000201'));
    assert.ok(payload.includes('0014br.gov.bcb.pix011152998224725'));
    assert.ok(payload.includes('5406100.50'));
    assert.ok(payload.includes('5924JOSE DA CONCEICAO ARAUJO6015'));
    assert.ok(payload.includes('6015SAO JOAO DO PIA6228'));
    assert.ok(payload.includes('0524' + '65f0c0ffee0000000000abcd'));
    assert.equal(payload.slice(-4), crc16(payload.slice(0, -4)));
  });

  test('sem valor e sem txid usa ***', () => {
    const payload = gerarPix({ chave: 'a@b.com', nome: 'Ana', cidade: 'Teresina' });
    assert.ok(!payload.includes('5406'));
    assert.ok(payload.includes('62070503***'));
  });

  test('normaliza e valida chaves', () => {
    assert.equal(normalizarChavePix('cpf', '529.982.247-25'), '52998224725');
    assert.equal(normalizarChavePix('cpf', '123.456.789-00'), null);
    assert.equal(normalizarChavePix('telefone', '(86) 99999-8888'), '+5586999998888');
    assert.equal(normalizarChavePix('email', 'Ana@Exemplo.com'), 'ana@exemplo.com');
    assert.equal(normalizarChavePix('aleatoria', '123E4567-E12B-12D1-A456-426655440000'), '123e4567-e12b-12d1-a456-426655440000');
    assert.equal(normalizarChavePix('aleatoria', 'xyz'), null);
    assert.equal(mascararChave('cpf', '52998224725'), '***.982.247-**');
    assert.equal(textoPix('Teresina - PI!', 15), 'TERESINA - PI');
  });
});

describe('valor por extenso', () => {
  const casos = [
    [1, 'um real'],
    [2.5, 'dois reais e cinquenta centavos'],
    [100, 'cem reais'],
    [101, 'cento e um reais'],
    [1000, 'mil reais'],
    [1001, 'mil e um reais'],
    [1100, 'mil e cem reais'],
    [1234.56, 'mil duzentos e trinta e quatro reais e cinquenta e seis centavos'],
    [21000, 'vinte e um mil reais'],
    [1e6, 'um milhão de reais'],
    [2500000, 'dois milhões e quinhentos mil reais'],
    [0.01, 'um centavo'],
    [333.33, 'trezentos e trinta e três reais e trinta e três centavos'],
  ];
  for (const [valor, texto] of casos) {
    test(`${valor} → ${texto}`, () => assert.equal(valorPorExtenso(valor), texto));
  }
});
