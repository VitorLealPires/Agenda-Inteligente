const express = require('express');
const Processo = require('../models/Processo');
const Cliente = require('../models/Cliente');
const Usuario = require('../models/Usuario');
const Prazo = require('../models/Prazo');
const Lancamento = require('../models/Lancamento');
const Anotacao = require('../models/Anotacao');
const { permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar, diferencas } = require('../services/auditoria');
const { HttpError, naoEncontrado, regexBusca, buscaPorPalavras, paginacao } = require('../utils/http');
const { apenasDigitos } = require('../utils/documentos');

const router = express.Router();

const CAMPOS_CLIENTE = 'nome cpfCnpj tipoPessoa telefones email';

async function buscar(req) {
  const processo = await Processo.findOne({ _id: req.params.id, escritorio: req.escritorioId });
  if (!processo) throw naoEncontrado('Processo');
  return processo;
}

// O cliente e os advogados responsáveis precisam ser do mesmo escritório.
async function conferirReferencias(req, dados) {
  const cliente = await Cliente.exists({ _id: dados.cliente, escritorio: req.escritorioId });
  if (!cliente) {
    throw new HttpError(400, 'Cliente não encontrado.', [{ campo: 'cliente', mensagem: 'Cliente não encontrado.' }]);
  }
  const ids = (dados.responsaveis || []).map((r) => r.usuario).filter(Boolean);
  if (ids.length) {
    const encontrados = await Usuario.countDocuments({ _id: { $in: ids }, escritorio: req.escritorioId });
    if (encontrados !== new Set(ids.map(String)).size) {
      throw new HttpError(400, 'Advogado responsável não encontrado.', [
        { campo: 'responsaveis', mensagem: 'Advogado responsável não encontrado.' },
      ]);
    }
  }
}

// Busca por tipo de ação, parte contrária, número do processo ou nome do cliente.
async function filtroBusca(req, busca) {
  const regex = regexBusca(busca);
  const ou = [
    buscaPorPalavras('titulo', busca), buscaPorPalavras('parteContraria', busca), { tribunal: regex }, { comarca: regex },
  ];
  const digitos = apenasDigitos(busca);
  if (digitos.length >= 4) {
    // Número CNJ é guardado com pontuação; aceita a busca só com os dígitos.
    ou.push({ numeroCnj: new RegExp(digitos.split('').join('[-.]?')) });
  }
  const clientes = await Cliente.find({ escritorio: req.escritorioId, ...buscaPorPalavras('nome', busca) }).select('_id').limit(200);
  if (clientes.length) ou.push({ cliente: { $in: clientes.map((c) => c._id) } });
  return ou;
}

router.get('/', validar(v.filtroProcessos, 'query'), async (req, res) => {
  const { busca, cliente, status, area, responsavel } = req.filtros;
  const { pagina, limite, pular } = paginacao(req.filtros);

  const filtro = { escritorio: req.escritorioId };
  if (cliente) filtro.cliente = cliente;
  if (status) filtro.status = status;
  if (area) filtro.area = area;
  if (responsavel) filtro['responsaveis.usuario'] = responsavel;
  if (busca) filtro.$or = await filtroBusca(req, busca);

  const [itens, total] = await Promise.all([
    Processo.find(filtro).sort({ updatedAt: -1 }).skip(pular).limit(limite).populate('cliente', CAMPOS_CLIENTE),
    Processo.countDocuments(filtro),
  ]);
  res.json({ itens, total, pagina, limite });
});

router.get('/:id', async (req, res) => {
  const processo = await buscar(req);
  await processo.populate([
    { path: 'cliente', select: CAMPOS_CLIENTE },
    { path: 'responsaveis.usuario', select: 'nome email oab' },
  ]);
  res.json(processo);
});

router.post('/', validar(v.processo), async (req, res) => {
  await conferirReferencias(req, req.body);
  const processo = await Processo.create({
    ...req.body,
    escritorio: req.escritorioId,
    criadoPor: req.usuario._id,
    atualizadoPor: req.usuario._id,
  });
  await registrar(req, { acao: 'criar', entidade: 'Processo', entidadeId: processo._id, resumo: processo.titulo });
  res.status(201).json(processo);
});

router.put('/:id', validar(v.processo), async (req, res) => {
  const processo = await buscar(req);
  await conferirReferencias(req, req.body);
  const antes = processo.toJSON();
  processo.set({ ...req.body, atualizadoPor: req.usuario._id });
  await processo.save();
  await registrar(req, {
    acao: 'atualizar', entidade: 'Processo', entidadeId: processo._id, resumo: processo.titulo,
    alteracoes: diferencas(antes, processo.toJSON()),
  });
  res.json(processo);
});

router.delete('/:id', permitir('admin', 'advogado'), async (req, res) => {
  const processo = await buscar(req);
  const filtro = { escritorio: req.escritorioId, processo: processo._id };
  const [prazos, lancamentos] = await Promise.all([Prazo.countDocuments(filtro), Lancamento.countDocuments(filtro)]);
  if (prazos || lancamentos) {
    throw new HttpError(409, 'Este processo tem prazos ou lançamentos financeiros. Exclua-os antes ou arquive o processo.');
  }
  await Anotacao.deleteMany(filtro);
  await processo.deleteOne();
  await registrar(req, {
    acao: 'excluir', entidade: 'Processo', entidadeId: processo._id, resumo: processo.titulo,
    alteracoes: processo.toJSON(),
  });
  res.json({ message: 'Processo excluído.' });
});

module.exports = router;
