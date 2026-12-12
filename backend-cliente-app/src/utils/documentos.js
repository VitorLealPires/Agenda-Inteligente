// Validações de documentos brasileiros: CPF, CNPJ, telefone e número de processo (CNJ).

const apenasDigitos = (v) => String(v ?? '').replace(/\D/g, '');

function cpfValido(valor) {
  const cpf = apenasDigitos(valor);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const calc = (fim) => {
    let soma = 0;
    for (let i = 0; i < fim; i++) soma += Number(cpf[i]) * (fim + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return calc(9) === Number(cpf[9]) && calc(10) === Number(cpf[10]);
}

function cnpjValido(valor) {
  const cnpj = apenasDigitos(valor);
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;
  const calc = (fim) => {
    const pesos = fim === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let soma = 0;
    for (let i = 0; i < fim; i++) soma += Number(cnpj[i]) * pesos[i];
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return calc(12) === Number(cnpj[12]) && calc(13) === Number(cnpj[13]);
}

// Normaliza para o formato internacional +55DDNNNNNNNNN.
// Aceita "(86) 99999-9999", "86999999999", "086999999999", "+55 86 99999-9999" e fixos de 10 dígitos.
function normalizarTelefone(valor) {
  let d = apenasDigitos(valor);
  if (!d) return null;
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 12 && d.startsWith('0')) d = d.slice(1);
  if (d.length !== 10 && d.length !== 11) return null;
  if (d.startsWith('0')) return null;
  return `+55${d}`;
}

// Número único do CNJ (Resolução 65/2008): NNNNNNN-DD.AAAA.J.TR.OOOO
// Os dígitos verificadores DD são calculados por módulo 97 (ISO 7064).
function mod97(numeroStr) {
  let resto = 0;
  for (const ch of numeroStr) resto = (resto * 10 + Number(ch)) % 97;
  return resto;
}

function normalizarCnj(valor) {
  const d = apenasDigitos(valor);
  if (d.length !== 20) return null;
  const n = d.slice(0, 7);
  const dv = d.slice(7, 9);
  const ano = d.slice(9, 13);
  const j = d.slice(13, 14);
  const tr = d.slice(14, 16);
  const origem = d.slice(16, 20);
  const esperado = 98 - mod97(`${n}${ano}${j}${tr}${origem}00`);
  if (Number(dv) !== esperado) return null;
  return `${n}-${dv}.${ano}.${j}.${tr}.${origem}`;
}

module.exports = { apenasDigitos, cpfValido, cnpjValido, normalizarTelefone, normalizarCnj };
