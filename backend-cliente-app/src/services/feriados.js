const Escritorio = require('../models/Escritorio');
const Feriado = require('../models/Feriado');
const { criarCalendario } = require('./calendario');

// Calendário forense de um escritório: nacionais + opcionais marcados + feriados cadastrados.
async function calendarioDoEscritorio(escritorioId) {
  const [escritorio, personalizados] = await Promise.all([
    Escritorio.findById(escritorioId).select('feriadosOpcionais'),
    Feriado.find({ escritorio: escritorioId }).select('data descricao recorrente'),
  ]);
  return criarCalendario({ opcionais: escritorio?.feriadosOpcionais || [], personalizados });
}

module.exports = { calendarioDoEscritorio };
