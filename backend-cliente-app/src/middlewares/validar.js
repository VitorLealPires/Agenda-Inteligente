const { HttpError } = require('../utils/http');

function formatarErros(erro) {
  return erro.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message }));
}

// Valida req.body com um schema zod e substitui pelo resultado limpo.
// Para query string (?busca=...), o resultado vai para req.filtros.
function validar(schema, origem = 'body') {
  return (req, _res, next) => {
    const resultado = schema.safeParse(req[origem] ?? {});
    if (!resultado.success) {
      throw new HttpError(400, 'Verifique os campos destacados.', formatarErros(resultado.error));
    }
    if (origem === 'body') req.body = resultado.data;
    else req.filtros = resultado.data;
    next();
  };
}

module.exports = { validar, formatarErros };
