// Calendário forense: dias úteis, feriados e contagem de prazos (CPC arts. 219, 220 e 224).
//
// Todas as datas "sem hora" (vencimento, publicação...) são tratadas como meia-noite UTC
// e manipuladas como texto AAAA-MM-DD, para não haver erro de fuso horário.
//
// Regra de segurança: se faltar algum feriado no cadastro, o prazo calculado fica MAIS
// CEDO, nunca mais tarde. Mesmo assim o sistema mostra a memória de cálculo para conferência.

const DIA_MS = 24 * 60 * 60 * 1000;

// ---------- Datas ----------

function paraData(valor) {
  if (valor instanceof Date) {
    return new Date(Date.UTC(valor.getUTCFullYear(), valor.getUTCMonth(), valor.getUTCDate()));
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor));
  if (!m) throw new Error(`Data inválida: ${valor}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

const iso = (data) => paraData(data).toISOString().slice(0, 10);
const somarDias = (data, n) => new Date(paraData(data).getTime() + n * DIA_MS);

// "Hoje" no horário de Brasília (o servidor roda em UTC).
function hojeIso(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(agora);
}
const hoje = (agora) => paraData(hojeIso(agora));

// Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher).
function pascoa(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

// ---------- Feriados ----------

// Feriados nacionais e dias sem expediente forense em todo o país.
const NACIONAIS_FIXOS = [
  ['01-01', 'Confraternização Universal'],
  ['04-21', 'Tiradentes'],
  ['05-01', 'Dia do Trabalho'],
  ['09-07', 'Independência do Brasil'],
  ['10-12', 'Nossa Senhora Aparecida'],
  ['11-02', 'Finados'],
  ['11-15', 'Proclamação da República'],
  ['11-20', 'Dia Nacional de Zumbi e da Consciência Negra'],
  ['12-25', 'Natal'],
];
const NACIONAIS_MOVEIS = [
  [-48, 'Carnaval (segunda-feira)'],
  [-47, 'Carnaval (terça-feira)'],
  [-2, 'Sexta-feira Santa'],
  [60, 'Corpus Christi'],
];

// Dias que muitos tribunais não têm expediente, mas não todos.
// Cada escritório marca os que valem para os tribunais onde atua.
const OPCIONAIS = {
  quarta_cinzas: { descricao: 'Quarta-feira de Cinzas', pascoa: -46 },
  quinta_santa: { descricao: 'Quinta-feira Santa', pascoa: -3 },
  dia_advogado: { descricao: 'Dia do Advogado (11/08)', fixo: '08-11' },
  dia_servidor: { descricao: 'Dia do Servidor Público (28/10)', fixo: '10-28' },
  todos_santos: { descricao: 'Todos os Santos (01/11)', fixo: '11-01' },
  dia_justica: { descricao: 'Dia da Justiça (08/12)', fixo: '12-08' },
};
const CHAVES_OPCIONAIS = Object.keys(OPCIONAIS);

// Recesso forense: 20/12 a 20/01, prazos suspensos (CPC art. 220).
const RECESSO = 'Recesso forense (CPC art. 220)';
const noRecesso = (dataIso) => {
  const md = dataIso.slice(5);
  return md >= '12-20' || md <= '01-20';
};

const NOMES_DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

// Monta o calendário de um escritório.
//   opcionais: chaves de OPCIONAIS ativadas
//   personalizados: [{ data, descricao, recorrente }] (feriados estaduais, municipais, suspensões)
function criarCalendario({ opcionais = [], personalizados = [] } = {}) {
  const porAno = new Map();
  const recorrentes = new Map(); // 'MM-DD' -> descrição
  const avulsos = new Map(); // 'AAAA-MM-DD' -> descrição
  for (const f of personalizados) {
    const d = iso(f.data);
    if (f.recorrente) recorrentes.set(d.slice(5), f.descricao);
    else avulsos.set(d, f.descricao);
  }

  function feriadosDoAno(ano) {
    if (porAno.has(ano)) return porAno.get(ano);
    const mapa = new Map();
    const p = pascoa(ano);
    for (const [md, nome] of NACIONAIS_FIXOS) mapa.set(`${ano}-${md}`, nome);
    for (const [desloc, nome] of NACIONAIS_MOVEIS) mapa.set(iso(somarDias(p, desloc)), nome);
    for (const chave of opcionais) {
      const o = OPCIONAIS[chave];
      if (!o) continue;
      const d = o.fixo ? `${ano}-${o.fixo}` : iso(somarDias(p, o.pascoa));
      if (!mapa.has(d)) mapa.set(d, o.descricao);
    }
    porAno.set(ano, mapa);
    return mapa;
  }

  // Nome do feriado na data, ou null.
  function feriado(data) {
    const d = iso(data);
    return avulsos.get(d) || feriadosDoAno(Number(d.slice(0, 4))).get(d) || recorrentes.get(d.slice(5)) || null;
  }

  // Motivo de a data não ser dia útil (ou null se for dia útil).
  function motivoNaoUtil(data, { considerarRecesso = true } = {}) {
    const d = iso(data);
    const nome = feriado(d);
    if (nome) return nome;
    if (considerarRecesso && noRecesso(d)) return RECESSO;
    const semana = paraData(d).getUTCDay();
    if (semana === 0 || semana === 6) return NOMES_DIAS[semana];
    return null;
  }

  const diaUtil = (data, opcoes) => motivoNaoUtil(data, opcoes) === null;

  function proximoDiaUtil(data, opcoes) {
    let d = paraData(data);
    for (let i = 0; i < 400 && !diaUtil(d, opcoes); i++) d = somarDias(d, 1);
    return d;
  }

  // Lista de feriados do ano (para a tela de configurações).
  function listarAno(ano) {
    const itens = [...feriadosDoAno(ano)].map(([data, descricao]) => ({ data, descricao, origem: 'nacional' }));
    for (const chave of opcionais) {
      const o = OPCIONAIS[chave];
      if (!o) continue;
      const data = o.fixo ? `${ano}-${o.fixo}` : iso(somarDias(pascoa(ano), o.pascoa));
      const item = itens.find((i) => i.data === data);
      if (item && item.descricao === o.descricao) item.origem = 'opcional';
    }
    for (const [md, descricao] of recorrentes) itens.push({ data: `${ano}-${md}`, descricao, origem: 'escritorio' });
    for (const [data, descricao] of avulsos) {
      if (data.startsWith(String(ano))) itens.push({ data, descricao, origem: 'escritorio' });
    }
    return itens.sort((a, b) => a.data.localeCompare(b.data));
  }

  // Calcula o vencimento de um prazo.
  //   dataPublicacao: data da intimação/publicação (ou da disponibilização no DJe, se disponibilizacao=true)
  //   dias: quantidade de dias do prazo
  //   contagem: 'uteis' (regra do CPC) ou 'corridos'
  //   emDobro: prazo em dobro (Fazenda Pública, Defensoria, litisconsortes com advogados diferentes)
  //   suspenderRecesso: para prazos em dias corridos, se o recesso suspende a contagem
  function calcularPrazo({
    dataPublicacao, dias, contagem = 'uteis', emDobro = false, disponibilizacao = false, suspenderRecesso = true,
  }) {
    const total = Number(dias) * (emDobro ? 2 : 1);
    if (!Number.isInteger(total) || total < 1 || total > 3650) throw new Error('Quantidade de dias inválida.');

    // Prazo corrido que não para no recesso (ex.: réu preso): o recesso não conta como dia sem expediente.
    const opc = contagem === 'corridos' && !suspenderRecesso ? { considerarRecesso: false } : undefined;
    const diasNaoUteis = [];
    const anotar = (data, motivo) => { if (diasNaoUteis.length < 500) diasNaoUteis.push({ data: iso(data), motivo }); };

    // Disponibilização no Diário eletrônico: considera-se publicada no primeiro dia útil seguinte
    // (Lei 11.419/2006, art. 4º, § 3º).
    const publicacao = disponibilizacao ? proximoDiaUtil(somarDias(dataPublicacao, 1), opc) : paraData(dataPublicacao);

    // A contagem começa no primeiro dia útil seguinte à publicação (CPC art. 224, § 3º).
    let atual = somarDias(publicacao, 1);
    while (!diaUtil(atual, opc)) { anotar(atual, motivoNaoUtil(atual, opc)); atual = somarDias(atual, 1); }
    const inicioContagem = atual;

    if (contagem === 'uteis') {
      let contados = 1;
      while (contados < total) {
        atual = somarDias(atual, 1);
        const motivo = motivoNaoUtil(atual);
        if (motivo) anotar(atual, motivo);
        else contados++;
      }
    } else {
      let contados = 1;
      while (contados < total) {
        atual = somarDias(atual, 1);
        if (suspenderRecesso && noRecesso(iso(atual))) anotar(atual, RECESSO);
        else contados++;
      }
      // Vencimento em dia sem expediente passa para o próximo dia útil (CPC art. 224, § 1º).
      while (!diaUtil(atual, opc)) {
        anotar(atual, `${motivoNaoUtil(atual, opc)} (vencimento prorrogado)`);
        atual = somarDias(atual, 1);
      }
    }

    return {
      publicacao: iso(publicacao),
      inicioContagem: iso(inicioContagem),
      dataFim: iso(atual),
      diasContados: total,
      diasNaoUteis,
    };
  }

  return { feriado, motivoNaoUtil, diaUtil, proximoDiaUtil, listarAno, calcularPrazo };
}

module.exports = {
  criarCalendario, pascoa, paraData, iso, somarDias, hoje, hojeIso, noRecesso, OPCIONAIS, CHAVES_OPCIONAIS,
};
