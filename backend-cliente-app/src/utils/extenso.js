// Valor por extenso em reais, para o recibo: 1234.56 -> "mil duzentos e trinta e quatro reais e cinquenta e seis centavos".

const UNIDADES = [
  'zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez',
  'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove',
];
const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CENTENAS = [
  '', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos',
];
const ESCALAS = [null, ['mil', 'mil'], ['milhão', 'milhões'], ['bilhão', 'bilhões']];

function ate999(n) {
  if (n === 100) return 'cem';
  const partes = [];
  const c = Math.floor(n / 100);
  const r = n % 100;
  if (c) partes.push(CENTENAS[c]);
  if (r) {
    if (r < 20) partes.push(UNIDADES[r]);
    else {
      const d = Math.floor(r / 10);
      const u = r % 10;
      partes.push(u ? `${DEZENAS[d]} e ${UNIDADES[u]}` : DEZENAS[d]);
    }
  }
  return partes.join(' e ');
}

function inteiroPorExtenso(n) {
  if (n === 0) return 'zero';
  const grupos = [];
  for (let x = n; x > 0; x = Math.floor(x / 1000)) grupos.push(x % 1000);
  if (grupos.length > ESCALAS.length) throw new Error('Valor alto demais para escrever por extenso.');

  const partes = [];
  for (let i = grupos.length - 1; i >= 0; i--) {
    const g = grupos[i];
    if (!g) continue;
    let texto;
    if (i === 1 && g === 1) texto = 'mil';
    else {
      texto = ate999(g);
      if (i > 0) texto += ` ${ESCALAS[i][g === 1 ? 0 : 1]}`;
    }
    partes.push({ texto, g });
  }
  // "e" antes do último grupo quando ele é menor que cem ou uma centena redonda:
  // "mil e quinhentos", "mil e vinte", mas "mil duzentos e trinta".
  return partes
    .map((p, idx) => {
      const ultimo = idx === partes.length - 1 && idx > 0;
      return ultimo && (p.g < 100 || p.g % 100 === 0) ? `e ${p.texto}` : p.texto;
    })
    .join(' ');
}

function valorPorExtenso(valor) {
  const centavosTotais = Math.round(Number(valor) * 100);
  if (!Number.isFinite(centavosTotais) || centavosTotais < 0) throw new Error('Valor inválido.');
  const reais = Math.floor(centavosTotais / 100);
  const centavos = centavosTotais % 100;

  const partes = [];
  if (reais > 0) {
    // "um milhão de reais", mas "um milhão e cem mil reais"
    const de = reais >= 1e6 && reais % 1e6 === 0 ? ' de' : '';
    partes.push(`${inteiroPorExtenso(reais)}${de} ${reais === 1 ? 'real' : 'reais'}`);
  }
  if (centavos > 0) partes.push(`${ate999(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`);
  return partes.length ? partes.join(' e ') : 'zero reais';
}

module.exports = { valorPorExtenso, inteiroPorExtenso };
