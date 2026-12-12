// Erro com status HTTP: lance `new HttpError(404, 'Cliente não encontrado')`
// em qualquer rota e o middleware de erros responde com o status certo.
class HttpError extends Error {
  constructor(status, message, detalhes) {
    super(message);
    this.status = status;
    if (detalhes) this.detalhes = detalhes;
  }
}

const naoEncontrado = (entidade = 'Registro') => new HttpError(404, `${entidade} não encontrado`);

// Escapa texto do usuário antes de usar em RegExp (evita ReDoS e buscas quebradas).
function escaparRegex(texto) {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// RegExp que ignora maiúsculas e acentos: "joao" encontra "João".
const VARIANTES = {
  a: '[aáàâãä]', e: '[eéèêë]', i: '[iíìîï]', o: '[oóòôõö]', u: '[uúùûü]', c: '[cç]',
};
function regexBusca(texto) {
  const semAcento = String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const padrao = escaparRegex(semAcento).replace(/[aeiouc]/g, (ch) => VARIANTES[ch]);
  return new RegExp(padrao, 'i');
}

// Condição de busca por palavras: "joao conceicao" encontra "João da Conceição"
// (cada palavra precisa aparecer no campo, em qualquer ordem).
function buscaPorPalavras(campo, texto) {
  const palavras = String(texto).trim().split(/\s+/).filter(Boolean).slice(0, 8);
  if (palavras.length <= 1) return { [campo]: regexBusca(texto.trim()) };
  return { $and: palavras.map((p) => ({ [campo]: regexBusca(p) })) };
}

// Lê ?pagina=&limite= com limites seguros.
function paginacao(query, { limitePadrao = 20, limiteMaximo = 100 } = {}) {
  const pagina = Math.max(1, parseInt(query.pagina, 10) || 1);
  const limite = Math.min(limiteMaximo, Math.max(1, parseInt(query.limite, 10) || limitePadrao));
  return { pagina, limite, pular: (pagina - 1) * limite };
}

module.exports = { HttpError, naoEncontrado, escaparRegex, regexBusca, buscaPorPalavras, paginacao };
