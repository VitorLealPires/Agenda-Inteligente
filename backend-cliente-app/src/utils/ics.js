// Geração de calendário no formato iCalendar (RFC 5545), lido pelo Google Agenda,
// pelo app Calendário do iPhone e pelo Outlook quando "assinados" por um link.

// Escapa texto conforme a RFC: barra invertida, ponto e vírgula, vírgula e quebras de linha.
function escapar(texto) {
  return String(texto ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

// Linhas com mais de 75 bytes são "dobradas": continuam na linha seguinte começando com espaço.
// Corta só entre caracteres, para não partir letras acentuadas (UTF-8) ao meio.
function dobrar(linha) {
  const partes = [];
  let atual = '';
  let bytes = 0;
  for (const ch of linha) {
    const tamanho = Buffer.byteLength(ch);
    const limite = partes.length === 0 ? 75 : 74; // continuação perde 1 byte para o espaço
    if (bytes + tamanho > limite) {
      partes.push(atual);
      atual = '';
      bytes = 0;
    }
    atual += ch;
    bytes += tamanho;
  }
  partes.push(atual);
  return partes.join('\r\n ');
}

const doisDigitos = (n) => String(n).padStart(2, '0');

// 2026-12-13T17:30:00Z → 20261213T173000Z
function dataHoraUtc(data) {
  const d = new Date(data);
  return `${d.getUTCFullYear()}${doisDigitos(d.getUTCMonth() + 1)}${doisDigitos(d.getUTCDate())}`
    + `T${doisDigitos(d.getUTCHours())}${doisDigitos(d.getUTCMinutes())}${doisDigitos(d.getUTCSeconds())}Z`;
}

// Datas sem hora (prazos) ficam guardadas como meia-noite UTC: 2026-12-13 → 20261213
function dataSemHora(data) {
  const d = new Date(data);
  return `${d.getUTCFullYear()}${doisDigitos(d.getUTCMonth() + 1)}${doisDigitos(d.getUTCDate())}`;
}

function diaSeguinte(data) {
  const d = new Date(data);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1));
}

// eventos: [{ uid, titulo, inicio, fim?, diaInteiro?, local?, descricao?, url?, alarmeMinutos?, cancelado? }]
function gerarIcs({ nome, descricao, eventos, agora = new Date() }) {
  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Agenda Inteligente//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapar(nome)}`,
    'X-WR-TIMEZONE:America/Sao_Paulo',
    // Sugestão de atualização a cada hora (o Google decide sozinho; costuma levar algumas horas).
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];
  if (descricao) linhas.push(`X-WR-CALDESC:${escapar(descricao)}`);

  const carimbo = dataHoraUtc(agora);
  for (const e of eventos) {
    linhas.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${carimbo}`);
    if (e.diaInteiro) {
      linhas.push(`DTSTART;VALUE=DATE:${dataSemHora(e.inicio)}`);
      linhas.push(`DTEND;VALUE=DATE:${dataSemHora(diaSeguinte(e.fim || e.inicio))}`);
    } else {
      const fim = e.fim && new Date(e.fim) > new Date(e.inicio)
        ? e.fim
        : new Date(new Date(e.inicio).getTime() + 60 * 60 * 1000); // sem fim: 1 hora
      linhas.push(`DTSTART:${dataHoraUtc(e.inicio)}`, `DTEND:${dataHoraUtc(fim)}`);
    }
    linhas.push(`SUMMARY:${escapar(e.titulo)}`);
    if (e.local) linhas.push(`LOCATION:${escapar(e.local)}`);
    if (e.descricao) linhas.push(`DESCRIPTION:${escapar(e.descricao)}`);
    if (e.url) linhas.push(`URL:${escapar(e.url)}`);
    linhas.push(`STATUS:${e.cancelado ? 'CANCELLED' : 'CONFIRMED'}`, 'TRANSP:OPAQUE');
    if (e.alarmeMinutos != null && !e.cancelado) {
      linhas.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapar(e.titulo)}`,
        `TRIGGER:-PT${Math.round(e.alarmeMinutos)}M`,
        'END:VALARM'
      );
    }
    linhas.push('END:VEVENT');
  }
  linhas.push('END:VCALENDAR');
  return `${linhas.map(dobrar).join('\r\n')}\r\n`;
}

module.exports = { gerarIcs, escapar, dobrar, dataHoraUtc, dataSemHora };
