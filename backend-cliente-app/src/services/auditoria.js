const Auditoria = require('../models/Auditoria');

const IGNORAR = new Set(['_id', '__v', 'createdAt', 'updatedAt', 'atualizadoPor', 'senhaHash', 'versaoToken']);

const comparavel = (v) => JSON.stringify(v ?? null);

// Compara dois objetos (antes/depois) campo a campo, no primeiro nível.
function diferencas(antes = {}, depois = {}) {
  const alteracoes = {};
  for (const campo of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    if (IGNORAR.has(campo)) continue;
    if (comparavel(antes[campo]) !== comparavel(depois[campo])) {
      alteracoes[campo] = { de: antes[campo] ?? null, para: depois[campo] ?? null };
    }
  }
  return alteracoes;
}

// Grava um evento de auditoria. Nunca derruba a requisição se falhar.
async function registrar(req, { acao, entidade, entidadeId, resumo, alteracoes, escritorio, usuario }) {
  try {
    await Auditoria.create({
      escritorio: escritorio ?? req.escritorioId,
      usuario: usuario ?? req.usuario?._id,
      acao,
      entidade,
      entidadeId,
      resumo,
      alteracoes,
      ip: req.ip,
      userAgent: (req.get('user-agent') || '').slice(0, 300),
    });
  } catch (err) {
    console.error('[auditoria] falha ao registrar evento', err);
  }
}

module.exports = { registrar, diferencas };
