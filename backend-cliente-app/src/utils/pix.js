// QR Code Pix "estático" (BR Code), no padrão do Banco Central (Manual de Padrões
// para Iniciação do Pix). O valor vai direto para a conta do dono da chave, sem
// intermediário. O app do banco do cliente mostra o nome do recebedor antes de pagar.
const { apenasDigitos, cpfValido, cnpjValido, normalizarTelefone } = require('./documentos');

// Remove acentos e caracteres fora do padrão (nome e cidade aceitam só ASCII).
function textoPix(valor, max) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .,\-/]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, max)
    .trim();
}

// Campo no formato ID + tamanho (2 dígitos) + valor.
function campo(id, valor) {
  const v = String(valor);
  if (v.length > 99) throw new Error(`Campo ${id} do Pix passou de 99 caracteres.`);
  return `${id}${String(v.length).padStart(2, '0')}${v}`;
}

// CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), exigido no final do código.
function crc16(texto) {
  let crc = 0xffff;
  for (const byte of Buffer.from(texto, 'utf8')) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Confere e coloca a chave no formato que o Pix espera. Devolve null se for inválida.
function normalizarChavePix(tipo, chave) {
  const bruto = String(chave ?? '').trim();
  switch (tipo) {
    case 'cpf': {
      const d = apenasDigitos(bruto);
      return cpfValido(d) ? d : null;
    }
    case 'cnpj': {
      const d = apenasDigitos(bruto);
      return cnpjValido(d) ? d : null;
    }
    case 'telefone':
      return normalizarTelefone(bruto);
    case 'email': {
      const e = bruto.toLowerCase();
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 77 ? e : null;
    }
    case 'aleatoria': {
      const a = bruto.toLowerCase();
      return UUID.test(a) ? a : null;
    }
    default:
      return null;
  }
}

// Esconde parte da chave para exibir na tela (ex.: ***.456.789-**).
function mascararChave(tipo, chave) {
  if (!chave) return '';
  if (tipo === 'cpf') return `***.${chave.slice(3, 6)}.${chave.slice(6, 9)}-**`;
  if (tipo === 'cnpj') return `**.${chave.slice(2, 5)}.${chave.slice(5, 8)}/${chave.slice(8, 12)}-**`;
  if (tipo === 'telefone') return `(${chave.slice(3, 5)}) *****-${chave.slice(-4)}`;
  if (tipo === 'email') {
    const [nome, dominio] = chave.split('@');
    return `${nome.slice(0, 2)}***@${dominio}`;
  }
  return `${chave.slice(0, 8)}-****-****-****-${chave.slice(-4)}`;
}

// Monta o "Pix copia e cola" (é o mesmo texto que vai dentro do QR Code).
//   chave: já normalizada; nome: até 25 letras; cidade: até 15 letras
//   valor: em reais (opcional); txid: identificador da cobrança (até 25 letras/números)
//   descricao: mensagem curta que alguns bancos mostram ao pagador
function gerarPix({ chave, nome, cidade, valor, txid, descricao }) {
  if (!chave) throw new Error('Chave Pix não informada.');
  const nomePix = textoPix(nome, 25);
  const cidadePix = textoPix(cidade, 15);
  if (!nomePix || !cidadePix) throw new Error('Nome e cidade do recebedor são obrigatórios.');

  const gui = campo('00', 'br.gov.bcb.pix');
  let conta = gui + campo('01', chave);
  const desc = textoPix(descricao, 99);
  // O campo 26 inteiro precisa caber em 99 caracteres; a descrição é cortada se preciso.
  const espaco = 99 - conta.length - 4;
  if (desc && espaco > 0) conta += campo('02', desc.slice(0, espaco).trim());

  const id = String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';

  let payload = campo('00', '01')
    + campo('26', conta)
    + campo('52', '0000')
    + campo('53', '986');
  if (valor && Number(valor) > 0) payload += campo('54', Number(valor).toFixed(2));
  payload += campo('58', 'BR')
    + campo('59', nomePix)
    + campo('60', cidadePix)
    + campo('62', campo('05', id))
    + '6304';
  return payload + crc16(payload);
}

module.exports = { gerarPix, crc16, normalizarChavePix, mascararChave, textoPix };
