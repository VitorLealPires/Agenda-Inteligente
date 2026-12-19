// Aviso diário por e-mail: cada usuário recebe a lista dos prazos pendentes sob a
// responsabilidade dele que estão atrasados, vencem hoje ou nos próximos dias.
//
// Quem dispara é o agendador (GitHub Actions, de segunda a sexta às 7h), chamando
// POST /avisos/executar. Rodar de novo no mesmo dia não manda e-mail repetido.
const Usuario = require('../models/Usuario');
const Prazo = require('../models/Prazo');
const Escritorio = require('../models/Escritorio');
const AvisoEnviado = require('../models/AvisoEnviado');
const { hojeIso, somarDias, paraData, iso } = require('./calendario');

const DIAS_PADRAO = 3;
const LIMITE_POR_EMAIL = 100;
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const escaparHtml = (t) => String(t ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function dataCurta(dataIso) {
  const d = paraData(dataIso);
  return `${DIAS_SEMANA[d.getUTCDay()]}, ${dataIso.slice(8, 10)}/${dataIso.slice(5, 7)}`;
}

const diasEntre = (a, b) => Math.round((paraData(b) - paraData(a)) / 86400000);

// Prazos que entram no aviso de um usuário (mesma regra do "só os meus" da agenda no celular).
async function prazosDoUsuario(usuario, hoje) {
  const dias = usuario.avisos?.diasAntes || DIAS_PADRAO;
  return Prazo.find({
    escritorio: usuario.escritorio,
    status: 'pendente',
    dataFim: { $lte: somarDias(hoje, dias) },
    $or: [{ responsavel: usuario._id }, { responsavel: null, criadoPor: usuario._id }],
  })
    .sort({ dataFim: 1, prioridade: -1 })
    .limit(LIMITE_POR_EMAIL)
    .populate({ path: 'processo', select: 'titulo numeroCnj' })
    .populate({ path: 'cliente', select: 'nome' })
    .lean();
}

// Separa em atrasados, hoje e próximos dias.
function agrupar(prazos, hoje) {
  const grupos = { atrasados: [], hoje: [], proximos: [] };
  for (const p of prazos) {
    const fim = iso(p.dataFim);
    if (fim < hoje) grupos.atrasados.push(p);
    else if (fim === hoje) grupos.hoje.push(p);
    else grupos.proximos.push(p);
  }
  return grupos;
}

function assunto(grupos) {
  const partes = [];
  if (grupos.atrasados.length) partes.push(`${grupos.atrasados.length} atrasado${grupos.atrasados.length > 1 ? 's' : ''}`);
  if (grupos.hoje.length) partes.push(`${grupos.hoje.length} vence${grupos.hoje.length > 1 ? 'm' : ''} hoje`);
  if (grupos.proximos.length) partes.push(`${grupos.proximos.length} nos próximos dias`);
  const urgente = grupos.atrasados.length || grupos.hoje.length;
  return `${urgente ? '⚠️ ' : ''}Prazos: ${partes.join(', ')}`;
}

function quando(p, hoje) {
  const fim = iso(p.dataFim);
  const n = diasEntre(hoje, fim);
  if (n < 0) return `venceu ${dataCurta(fim)} (há ${-n} dia${n < -1 ? 's' : ''})`;
  if (n === 0) return 'vence hoje';
  if (n === 1) return `vence amanhã (${dataCurta(fim)})`;
  return `vence ${dataCurta(fim)} (em ${n} dias)`;
}

// Monta o e-mail (HTML e texto simples).
function montarEmail({ usuario, escritorio, prazos, hoje, urlFrontend }) {
  const grupos = agrupar(prazos, hoje);
  const link = (caminho) => (urlFrontend ? `${urlFrontend}${caminho}` : null);
  const secoes = [
    ['Atrasados', grupos.atrasados, '#b91c1c'],
    ['Vencem hoje', grupos.hoje, '#c2410c'],
    ['Próximos dias', grupos.proximos, '#1d4ed8'],
  ].filter(([, lista]) => lista.length);

  const linhaTexto = (p) => {
    const proc = p.processo ? ` — ${p.processo.titulo}${p.processo.numeroCnj ? ` (nº ${p.processo.numeroCnj})` : ''}` : '';
    const cli = p.cliente?.nome ? ` — ${p.cliente.nome}` : '';
    return `• ${p.descricao}${p.prioridade === 'alta' ? ' [prioridade alta]' : ''}: ${quando(p, hoje)}${proc}${cli}`;
  };

  const texto = [
    `Olá, ${usuario.nome}.`,
    '',
    'Estes são os seus prazos pendentes:',
    ...secoes.flatMap(([titulo, lista]) => ['', `${titulo.toUpperCase()}`, ...lista.map(linhaTexto)]),
    '',
    link('/prazos') ? `Ver no sistema: ${link('/prazos')}` : '',
    '',
    'O cálculo ajuda, mas confira sempre: a responsabilidade pelo prazo continua sendo do advogado.',
    'Para deixar de receber, vá em Configurações → Minha conta → Avisos por e-mail.',
  ].join('\n');

  const itemHtml = (p) => {
    const urlProc = p.processo?._id ? link(`/processos/${p.processo._id}`) : null;
    const proc = p.processo
      ? `${escaparHtml(p.processo.titulo)}${p.processo.numeroCnj ? ` · nº ${escaparHtml(p.processo.numeroCnj)}` : ''}`
      : '';
    return `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e7eb">
      <div style="font-weight:600">${escaparHtml(p.descricao)}${p.prioridade === 'alta' ? ' <span style="color:#b91c1c;font-size:12px">● prioridade alta</span>' : ''}</div>
      <div style="font-size:13px;color:#374151">${escaparHtml(quando(p, hoje))}</div>
      ${proc ? `<div style="font-size:13px;color:#6b7280">${urlProc ? `<a href="${escaparHtml(urlProc)}" style="color:#6b7280">${proc}</a>` : proc}${p.cliente?.nome ? ` · ${escaparHtml(p.cliente.nome)}` : ''}</div>` : ''}
    </td></tr>`;
  };

  const html = `<!DOCTYPE html><html lang="pt-BR"><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827">
<div style="max-width:600px;margin:0 auto;padding:24px 16px">
  <div style="background:#fff;border-radius:8px;padding:24px">
    <p style="margin:0 0 4px;font-size:13px;color:#6b7280">${escaparHtml(escritorio?.nome || 'Agenda Inteligente')}</p>
    <h1 style="margin:0 0 16px;font-size:20px">Olá, ${escaparHtml(usuario.nome)}</h1>
    <p style="margin:0 0 16px">Estes são os seus prazos pendentes:</p>
    ${secoes.map(([titulo, lista, cor]) => `
    <h2 style="margin:20px 0 4px;font-size:15px;color:${cor}">${titulo} (${lista.length})</h2>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${lista.map(itemHtml).join('')}</table>`).join('')}
    ${link('/prazos') ? `<p style="margin:24px 0 0"><a href="${escaparHtml(link('/prazos'))}" style="background:#1d4ed8;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;display:inline-block">Abrir prazos no sistema</a></p>` : ''}
  </div>
  <p style="font-size:12px;color:#6b7280;margin:16px 4px 0">O cálculo ajuda, mas confira sempre: a responsabilidade pelo prazo continua sendo do advogado.
  Para deixar de receber, vá em Configurações → Minha conta → Avisos por e-mail.</p>
</div></body></html>`;

  return { assunto: assunto(grupos), html, texto, grupos };
}

// Monta o aviso de um usuário. Devolve null se não houver prazo para avisar.
async function avisoDoUsuario(usuario, { hoje, urlFrontend, escritorio }) {
  const prazos = await prazosDoUsuario(usuario, hoje);
  if (!prazos.length) return null;
  const esc = escritorio || (await Escritorio.findById(usuario.escritorio).lean());
  return { ...montarEmail({ usuario, escritorio: esc, prazos, hoje, urlFrontend }), quantidade: prazos.length };
}

// Envia os avisos do dia para todos os usuários ativos que querem receber.
async function executarAvisos({ enviar, urlFrontend, agora = new Date(), log = console }) {
  const hoje = hojeIso(agora);
  const r = { data: hoje, enviados: 0, semPrazos: 0, desativados: 0, jaEnviados: 0, falhas: 0 };

  const usuarios = await Usuario.find({ ativo: true }).lean();
  const escritorios = new Map(
    (await Escritorio.find({ _id: { $in: [...new Set(usuarios.map((u) => String(u.escritorio)))] } }).lean())
      .map((e) => [String(e._id), e])
  );

  for (const usuario of usuarios) {
    if (usuario.avisos?.email === false) { r.desativados += 1; continue; }
    if (await AvisoEnviado.exists({ usuario: usuario._id, tipo: 'prazos', data: hoje })) { r.jaEnviados += 1; continue; }

    const aviso = await avisoDoUsuario(usuario, { hoje, urlFrontend, escritorio: escritorios.get(String(usuario.escritorio)) });
    if (!aviso) { r.semPrazos += 1; continue; }

    // Reserva antes de enviar: se duas execuções rodarem juntas, só uma envia.
    let reserva;
    try {
      reserva = await AvisoEnviado.create({
        escritorio: usuario.escritorio, usuario: usuario._id, data: hoje, email: usuario.email, quantidade: aviso.quantidade,
      });
    } catch (err) {
      if (err.code === 11000) { r.jaEnviados += 1; continue; }
      throw err;
    }

    try {
      await enviar({ para: usuario.email, nome: usuario.nome, assunto: aviso.assunto, html: aviso.html, texto: aviso.texto });
      r.enviados += 1;
    } catch (err) {
      // Libera a reserva para a próxima execução tentar de novo.
      await AvisoEnviado.deleteOne({ _id: reserva._id });
      r.falhas += 1;
      log.error?.(`Aviso de prazos para o usuário ${usuario._id} falhou: ${err.message}`);
    }
  }
  return r;
}

module.exports = { executarAvisos, avisoDoUsuario, montarEmail, agrupar, escaparHtml, DIAS_PADRAO };
