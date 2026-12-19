// Carrega todos os modelos de uma vez (usado para criar índices na inicialização).
module.exports = {
  Escritorio: require('./Escritorio'),
  Usuario: require('./Usuario'),
  Cliente: require('./Cliente'),
  Processo: require('./Processo'),
  Prazo: require('./Prazo'),
  Compromisso: require('./Compromisso'),
  Lancamento: require('./Lancamento'),
  Documento: require('./Documento'),
  Anotacao: require('./Anotacao'),
  Auditoria: require('./Auditoria'),
  Feriado: require('./Feriado'),
  Contador: require('./Contador'),
  ModeloDocumento: require('./ModeloDocumento'),
  AvisoEnviado: require('./AvisoEnviado'),
};
