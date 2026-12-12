const express = require('express');
const Cliente = require('../models/Cliente');
const Processo = require('../models/Processo');
const Anotacao = require('../models/Anotacao');
const { permitir } = require('../middlewares/auth');
const { validar } = require('../middlewares/validar');
const v = require('../validators');
const { registrar, diferencas } = require('../services/auditoria');
const { HttpError, naoEncontrado, buscaPorPalavras, paginacao } = require('../utils/http');
const { apenasDigitos } = require('../utils/documentos');

const router = express.Router();

async function buscar(req) {
  const cliente = await Cliente.findOne({ _id: req.params.id, escritorio: req.escritorioId });
  if (!cliente) throw naoEncontrado('Cliente');
  return cliente;
}

// Lista com busca por nome, CPF/CNPJ ou telefone.
router.get('/', validar(v.filtroClientes, 'query'), async (req, res) => {
  const { busca, status, tipoPessoa, ordenar } = req.filtros;
  const { pagina, limite, pular } = paginacao(req.filtros);

  const filtro = { escritorio: req.escritorioId };
  if (status) filtro.status = status;
  if (tipoPessoa) filtro.tipoPessoa = tipoPessoa;
  if (busca) {
    const ou = [buscaPorPalavras('nome', busca)];
    const digitos = apenasDigitos(busca);
    if (digitos.length >= 3) {
      ou.push({ cpfCnpj: new RegExp(digitos) }, { 'telefones.numero': new RegExp(digitos) });
    }
    filtro.$or = ou;
  }

  const ordem = ordenar === 'recentes' ? { createdAt: -1 } : { nome: 1 };
  const [itens, total] = await Promise.all([
    Cliente.find(filtro).sort(ordem).skip(pular).limit(limite).collation({ locale: 'pt', strength: 1 }),
    Cliente.countDocuments(filtro),
  ]);

  // Quantidade de processos de cada cliente da página.
  const contagem = await Processo.aggregate([
    { $match: { escritorio: req.escritorioId, cliente: { $in: itens.map((c) => c._id) } } },
    { $group: { _id: '$cliente', total: { $sum: 1 } } },
  ]);
  const porCliente = new Map(contagem.map((c) => [String(c._id), c.total]));

  res.json({
    itens: itens.map((c) => ({ ...c.toJSON(), totalProcessos: porCliente.get(String(c._id)) || 0 })),
    total,
    pagina,
    limite,
  });
});

router.get('/:id', async (req, res) => {
  res.json(await buscar(req));
});

router.post('/', validar(v.cliente), async (req, res) => {
  const cliente = await Cliente.create({
    ...req.body,
    escritorio: req.escritorioId,
    criadoPor: req.usuario._id,
    atualizadoPor: req.usuario._id,
  });
  await registrar(req, { acao: 'criar', entidade: 'Cliente', entidadeId: cliente._id, resumo: cliente.nome });
  res.status(201).json(cliente);
});

router.put('/:id', validar(v.cliente), async (req, res) => {
  const cliente = await buscar(req);
  const antes = cliente.toJSON();
  cliente.set({ ...req.body, atualizadoPor: req.usuario._id });
  await cliente.save();
  await registrar(req, {
    acao: 'atualizar', entidade: 'Cliente', entidadeId: cliente._id, resumo: cliente.nome,
    alteracoes: diferencas(antes, cliente.toJSON()),
  });
  res.json(cliente);
});

router.delete('/:id', permitir('admin', 'advogado'), async (req, res) => {
  const cliente = await buscar(req);
  const processos = await Processo.countDocuments({ escritorio: req.escritorioId, cliente: cliente._id });
  if (processos > 0) {
    throw new HttpError(409, `Este cliente tem ${processos} processo(s). Exclua ou transfira os processos antes.`);
  }
  await Anotacao.deleteMany({ escritorio: req.escritorioId, cliente: cliente._id });
  await cliente.deleteOne();
  // Guarda uma cópia do que foi excluído na auditoria.
  await registrar(req, {
    acao: 'excluir', entidade: 'Cliente', entidadeId: cliente._id, resumo: cliente.nome,
    alteracoes: cliente.toJSON(),
  });
  res.json({ message: 'Cliente excluído.' });
});

module.exports = router;
