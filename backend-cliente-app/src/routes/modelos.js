// Modelos de documentos e geração de documentos preenchidos.
const express = require('express');
const ModeloDocumento = require('../models/ModeloDocumento');
const Cliente = require('../models/Cliente');
const Processo = require('../models/Processo');
const Usuario = require('../models/Usuario');
const Escritorio = require('../models/Escritorio');
const { CATEGORIAS_MODELO } = require('../models/ModeloDocumento');
const { permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar } = require('../services/auditoria');
const { erroCampo } = require('../services/referencias');
const {
  VARIAVEIS, montarDados, preencher, usaVariavel, avisosQualificacao,
} = require('../services/modelos');
const { MODELOS_PADRAO, modeloPadrao } = require('../services/modelosPadrao');
const { HttpError, naoEncontrado } = require('../utils/http');

const router = express.Router();

const ehObjectId = (id) => /^[a-f\d]{24}$/i.test(String(id));

// Busca um modelo padrão (id "padrao-...") ou do escritório.
async function buscarModelo(req, id) {
  const padrao = modeloPadrao(id);
  if (padrao) return padrao;
  if (!ehObjectId(id)) throw naoEncontrado('Modelo');
  const modelo = await ModeloDocumento.findOne({ _id: id, escritorio: req.escritorioId });
  if (!modelo) throw naoEncontrado('Modelo');
  return modelo;
}

router.get('/', async (req, res) => {
  const doEscritorio = await ModeloDocumento.find({ escritorio: req.escritorioId })
    .sort({ nome: 1 })
    .select('-conteudo')
    .populate('atualizadoPor', 'nome');
  res.json({
    padrao: MODELOS_PADRAO.map(({ conteudo, ...m }) => m),
    escritorio: doEscritorio,
    categorias: CATEGORIAS_MODELO,
    variaveis: VARIAVEIS,
  });
});

router.get('/:id', async (req, res) => {
  const modelo = await buscarModelo(req, req.params.id);
  res.json(modelo.padrao ? modelo : modelo.toJSON());
});

router.post('/', validar(v.modeloDocumento), async (req, res) => {
  const modelo = await ModeloDocumento.create({
    ...req.body,
    escritorio: req.escritorioId,
    criadoPor: req.usuario._id,
    atualizadoPor: req.usuario._id,
  });
  await registrar(req, { acao: 'criar', entidade: 'ModeloDocumento', entidadeId: modelo._id, resumo: modelo.nome });
  res.status(201).json(modelo);
});

router.put('/:id', validar(v.modeloDocumento), async (req, res) => {
  if (modeloPadrao(req.params.id)) {
    throw new HttpError(400, 'Os modelos padrão não podem ser alterados. Use "Copiar para editar".');
  }
  const modelo = await buscarModelo(req, req.params.id);
  Object.assign(modelo, req.body, { atualizadoPor: req.usuario._id });
  await modelo.save();
  await registrar(req, { acao: 'atualizar', entidade: 'ModeloDocumento', entidadeId: modelo._id, resumo: modelo.nome });
  res.json(modelo);
});

router.delete('/:id', permitir('admin', 'advogado'), async (req, res) => {
  if (modeloPadrao(req.params.id)) throw new HttpError(400, 'Os modelos padrão não podem ser excluídos.');
  const modelo = await buscarModelo(req, req.params.id);
  await modelo.deleteOne();
  await registrar(req, {
    acao: 'excluir', entidade: 'ModeloDocumento', entidadeId: modelo._id, resumo: modelo.nome, alteracoes: modelo.toJSON(),
  });
  res.json({ message: 'Modelo excluído.' });
});

// Advogados que assinam: os escolhidos; senão os responsáveis pelo processo;
// senão quem está gerando (se for advogado).
async function escolherAdvogados(req, idsEscolhidos, processo) {
  if (idsEscolhidos?.length) {
    const lista = [...new Set(idsEscolhidos.map(String))];
    const usuarios = await Usuario.find({ _id: { $in: lista }, escritorio: req.escritorioId }).select('nome oab');
    if (usuarios.length !== lista.length) throw erroCampo('advogados', 'Advogado não encontrado.');
    const porId = new Map(usuarios.map((u) => [String(u._id), u]));
    return lista.map((id) => porId.get(id));
  }
  if (processo?.responsaveis?.length) {
    const ids = processo.responsaveis.map((r) => r.usuario).filter(Boolean);
    const usuarios = await Usuario.find({ _id: { $in: ids }, escritorio: req.escritorioId }).select('nome oab');
    const porId = new Map(usuarios.map((u) => [String(u._id), u]));
    return processo.responsaveis.map((r) => porId.get(String(r.usuario)) || { nome: r.nome });
  }
  return req.usuario.papel === 'assistente' ? [] : [req.usuario];
}

router.post('/:id/gerar', validar(v.gerarDocumento), async (req, res) => {
  const modelo = await buscarModelo(req, req.params.id);

  let processo = null;
  if (req.body.processo) {
    processo = await Processo.findOne({ _id: req.body.processo, escritorio: req.escritorioId }).lean();
    if (!processo) throw erroCampo('processo', 'Processo não encontrado.');
  }
  const idCliente = req.body.cliente || processo?.cliente;
  if (processo && req.body.cliente && String(processo.cliente) !== String(req.body.cliente)) {
    throw erroCampo('processo', 'Este processo é de outro cliente.');
  }
  const cliente = await Cliente.findOne({ _id: idCliente, escritorio: req.escritorioId }).lean();
  if (!cliente) throw erroCampo('cliente', 'Cliente não encontrado.');

  const [advogados, escritorio] = await Promise.all([
    escolherAdvogados(req, req.body.advogados, processo),
    Escritorio.findById(req.escritorioId).lean(),
  ]);

  const dados = montarDados({ cliente, processo, advogados, escritorio });
  const resultado = preencher(modelo.conteudo, dados);

  const avisos = [];
  if (usaVariavel(modelo.conteudo, 'cliente.qualificacao')) avisos.push(...avisosQualificacao(cliente));
  const semOab = advogados.filter((a) => !a.oab?.numero).map((a) => a.nome);
  if (semOab.length && /\{\{\s*advogad/i.test(modelo.conteudo)) {
    avisos.push(`Sem número da OAB cadastrado: ${semOab.join(', ')}. Cada advogado pode informar em Configurações → Usuários.`);
  }

  await registrar(req, {
    acao: 'gerar_documento',
    entidade: 'Cliente',
    entidadeId: cliente._id,
    resumo: `Gerou "${modelo.nome}" para ${cliente.nome}`,
  });

  res.json({
    titulo: `${modelo.nome} — ${cliente.nome}`,
    modelo: { _id: modelo._id, nome: modelo.nome },
    cliente: { _id: cliente._id, nome: cliente.nome },
    processo: processo ? { _id: processo._id, titulo: processo.titulo } : null,
    advogados: advogados.map((a) => ({ _id: a._id || null, nome: a.nome })),
    ...resultado,
    avisos,
  });
});

module.exports = router;
