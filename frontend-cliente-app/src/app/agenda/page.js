'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import styled from 'styled-components';
import {
  ChevronLeft, ChevronRight, Plus, MapPin, Video, AlarmClock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alerta, Carregando, Etiqueta, Vazio, TOM_SITUACAO_PRAZO } from '@/components/ui/feedback';
import { CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import FormularioCompromisso from '@/components/agenda/FormularioCompromisso';
import FormularioPrazo from '@/components/prazos/FormularioPrazo';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';
import {
  MESES, STATUS_COMPROMISSO, TIPOS_COMPROMISSO, diaIso, formatarDiaSemana, formatarHora, hojeIso, somarDiasIso,
} from '@/lib/formatos';

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const Navegacao = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
  h2 { font-size: 1.15rem; font-weight: 600; min-width: 11rem; text-align: center; }
`;

const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 1rem;
  align-items: start;
  @media (max-width: 1100px) { grid-template-columns: 1fr; }
`;

const Grade = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--border);
  gap: 1px;
  .cab { background: var(--secondary); text-align: center; font-size: 0.75rem; font-weight: 600; padding: 0.4rem 0; }
`;

const Dia = styled.button`
  background: ${({ $selecionado, $foraMes }) => ($selecionado ? 'var(--accent)' : $foraMes ? 'var(--card-background)' : 'var(--background)')};
  border: none;
  min-height: 6.5rem;
  padding: 0.3rem;
  text-align: left;
  cursor: pointer;
  color: var(--foreground);
  opacity: ${({ $foraMes }) => ($foraMes ? 0.55 : 1)};
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: hidden;
  outline-offset: -2px;

  .numero {
    font-size: 0.8rem;
    font-weight: 600;
    width: 1.6rem;
    height: 1.6rem;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    ${({ $hoje }) => $hoje && 'background: var(--primary); color: var(--primary-foreground);'}
  }
  .feriado { font-size: 0.65rem; color: var(--erro); line-height: 1.1; }
  .evento {
    font-size: 0.7rem;
    line-height: 1.25;
    padding: 1px 4px;
    border-radius: 4px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    background: var(--accent);
    color: var(--primary);
    &.prazo { background: var(--erro-fundo); color: var(--erro); }
    &.cancelado { text-decoration: line-through; opacity: 0.6; }
  }
  .mais { font-size: 0.7rem; color: var(--texto-suave); }
  .pontos { display: none; }

  @media (max-width: 768px) {
    min-height: 3.25rem;
    align-items: center;
    .evento, .mais, .feriado { display: none; }
    .pontos { display: flex; gap: 3px; }
    .pontos span { width: 6px; height: 6px; border-radius: 999px; background: var(--primary); }
    .pontos span.prazo { background: var(--erro); }
    .pontos span.feriado { background: var(--aviso); }
  }
`;

const ListaDia = styled.ul`
  list-style: none;
  li {
    padding: 0.7rem 0;
    border-bottom: 1px solid var(--border);
    &:last-child { border-bottom: none; }
  }
  button.item { background: none; border: none; text-align: left; color: inherit; cursor: pointer; width: 100%; padding: 0; }
  .hora { font-size: 0.8rem; color: var(--texto-suave); }
  .titulo { font-weight: 600; margin: 0.1rem 0; }
  .info { font-size: 0.8rem; color: var(--texto-suave); display: flex; align-items: center; gap: 0.3rem; flex-wrap: wrap; }
  .feriado { color: var(--erro); font-size: 0.85rem; padding-bottom: 0.5rem; }
`;

// Datas do quadro do mês (de domingo a sábado, cobrindo o mês inteiro).
function diasDoQuadro(ano, mes) {
  const primeiro = `${ano}-${String(mes + 1).padStart(2, '0')}-01`;
  const semanaPrimeiro = new Date(`${primeiro}T00:00:00Z`).getUTCDay();
  const inicio = somarDiasIso(primeiro, -semanaPrimeiro);
  const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const total = Math.ceil((semanaPrimeiro + ultimoDia) / 7) * 7;
  return Array.from({ length: total }, (_, i) => somarDiasIso(inicio, i));
}

const diaLocal = (valor) => new Date(valor).toLocaleDateString('en-CA');

export default function AgendaPage() {
  const hoje = hojeIso();
  const [mes, setMes] = useState({ ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) - 1 });
  const [selecionado, setSelecionado] = useState(hoje);
  const [editando, setEditando] = useState(null); // { compromisso } | { novo: true } | { prazo }

  const dias = useMemo(() => diasDoQuadro(mes.ano, mes.mes), [mes]);
  const inicio = dias[0];
  const fim = dias[dias.length - 1];

  const { dados, carregando, erro, recarregar } = useCarregar(async () => {
    const anos = [...new Set([inicio.slice(0, 4), fim.slice(0, 4)])];
    const [compromissos, prazos, ...feriados] = await Promise.all([
      api('/compromissos', {
        query: { de: new Date(`${inicio}T00:00`).toISOString(), ate: new Date(`${fim}T23:59:59`).toISOString() },
      }),
      api('/prazos', { query: { status: 'pendente', de: inicio, ate: fim, limite: 500 } }),
      ...anos.map((ano) => api('/feriados', { query: { ano } })),
    ]);
    const porDia = {};
    const add = (dia, tipo, item) => { (porDia[dia] ||= { compromissos: [], prazos: [], feriado: null })[tipo].push(item); };
    compromissos.itens.forEach((c) => add(diaLocal(c.inicio), 'compromissos', c));
    prazos.itens.forEach((p) => add(diaIso(p.dataFim), 'prazos', p));
    feriados.flatMap((f) => f.feriados).forEach((f) => {
      (porDia[f.data] ||= { compromissos: [], prazos: [], feriado: null }).feriado = f.descricao;
    });
    return porDia;
  }, [inicio, fim]);

  const mudarMes = (delta) => {
    setMes((m) => {
      const d = new Date(Date.UTC(m.ano, m.mes + delta, 1));
      return { ano: d.getUTCFullYear(), mes: d.getUTCMonth() };
    });
  };
  const irParaHoje = () => {
    setMes({ ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) - 1 });
    setSelecionado(hoje);
  };

  const doDia = dados?.[selecionado] || { compromissos: [], prazos: [], feriado: null };
  const aoSalvar = () => { setEditando(null); recarregar(); };

  return (
    <Conteudo $largura="1300px">
      <CabecalhoPagina
        titulo="Agenda"
        subtitulo="Audiências, reuniões e prazos do escritório"
        acoes={<Button onClick={() => setEditando({ novo: true })}><Plus size={16} /> Novo compromisso</Button>}
      />

      <Navegacao>
        <Button variant="outline" size="sm" onClick={() => mudarMes(-1)} aria-label="Mês anterior"><ChevronLeft size={16} /></Button>
        <h2>{MESES[mes.mes]} de {mes.ano}</h2>
        <Button variant="outline" size="sm" onClick={() => mudarMes(1)} aria-label="Próximo mês"><ChevronRight size={16} /></Button>
        <Button variant="ghost" size="sm" onClick={irParaHoje}>Hoje</Button>
        {carregando && dados && <span style={{ fontSize: '0.8rem', color: 'var(--texto-suave)' }}>Atualizando...</span>}
      </Navegacao>

      <Alerta tipo="erro">{erro?.message}</Alerta>
      {carregando && !dados && <Carregando />}

      <Layout>
        <Grade role="grid" aria-label={`${MESES[mes.mes]} de ${mes.ano}`}>
          {DIAS_SEMANA.map((d) => <div key={d} className="cab">{d}</div>)}
          {dias.map((d) => {
            const info = dados?.[d];
            const eventos = [
              ...(info?.prazos || []).map((p) => ({ id: p._id, classe: 'prazo', texto: `⏰ ${p.descricao}` })),
              ...(info?.compromissos || []).map((c) => ({
                id: c._id,
                classe: c.status === 'cancelado' ? 'cancelado' : '',
                texto: `${c.diaInteiro ? '' : `${formatarHora(c.inicio)} `}${c.titulo}`,
              })),
            ];
            return (
              <Dia
                key={d}
                type="button"
                $hoje={d === hoje}
                $selecionado={d === selecionado}
                $foraMes={Number(d.slice(5, 7)) - 1 !== mes.mes}
                onClick={() => setSelecionado(d)}
                onDoubleClick={() => setEditando({ novo: true, data: d })}
                aria-label={`${formatarDiaSemana(d)}${eventos.length ? `, ${eventos.length} item(ns)` : ''}${info?.feriado ? `, ${info.feriado}` : ''}`}
                aria-pressed={d === selecionado}
              >
                <span className="numero">{Number(d.slice(8, 10))}</span>
                {info?.feriado && <span className="feriado">{info.feriado}</span>}
                {eventos.slice(0, 3).map((e) => <span key={e.id} className={`evento ${e.classe}`}>{e.texto}</span>)}
                {eventos.length > 3 && <span className="mais">+{eventos.length - 3} mais</span>}
                <span className="pontos">
                  {info?.feriado && <span className="feriado" />}
                  {eventos.slice(0, 4).map((e) => <span key={e.id} className={e.classe} />)}
                </span>
              </Dia>
            );
          })}
        </Grade>

        <Card>
          <CardHeader>
            <CardTitle style={{ textTransform: 'capitalize' }}>{formatarDiaSemana(selecionado)}</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setEditando({ novo: true, data: selecionado })} aria-label="Novo compromisso neste dia">
              <Plus size={16} />
            </Button>
          </CardHeader>
          <CardContent style={{ paddingTop: '0.5rem' }}>
            <ListaDia>
              {doDia.feriado && <li className="feriado">Sem expediente: {doDia.feriado}</li>}
              {doDia.prazos.map((p) => (
                <li key={p._id}>
                  <button type="button" className="item" onClick={() => setEditando({ prazo: p })}>
                    <div className="hora"><AlarmClock size={12} /> Prazo final</div>
                    <div className="titulo">{p.descricao}</div>
                  </button>
                  <div className="info">
                    <Etiqueta $tom={TOM_SITUACAO_PRAZO[p.situacao]}>{p.responsavel?.nome || 'Sem responsável'}</Etiqueta>
                    {p.processo && <Link href={`/processos/${p.processo._id}`} className="link">{p.processo.titulo}</Link>}
                  </div>
                </li>
              ))}
              {doDia.compromissos.map((c) => (
                <li key={c._id}>
                  <button type="button" className="item" onClick={() => setEditando({ compromisso: c })}>
                    <div className="hora">
                      {c.diaInteiro ? 'Dia inteiro' : `${formatarHora(c.inicio)}${c.fim ? ` – ${formatarHora(c.fim)}` : ''}`}
                      {' · '}{TIPOS_COMPROMISSO[c.tipo]}
                      {c.status !== 'agendado' && ` · ${STATUS_COMPROMISSO[c.status]}`}
                    </div>
                    <div className="titulo">{c.titulo}</div>
                  </button>
                  <div className="info">
                    {c.local && <span><MapPin size={12} /> {c.local}</span>}
                    {c.link && <a href={c.link} target="_blank" rel="noreferrer" className="link"><Video size={12} /> Entrar na sala</a>}
                    {c.processo && <Link href={`/processos/${c.processo._id}`} className="link">{c.processo.titulo}</Link>}
                    {!c.processo && c.cliente && <Link href={`/clientes/${c.cliente._id}`} className="link">{c.cliente.nome}</Link>}
                    {c.participantes?.length > 0 && <span>{c.participantes.map((p) => p.nome.split(' ')[0]).join(', ')}</span>}
                  </div>
                </li>
              ))}
              {!doDia.feriado && doDia.prazos.length === 0 && doDia.compromissos.length === 0 && (
                <li><Vazio>Nada marcado para este dia.</Vazio></li>
              )}
            </ListaDia>
          </CardContent>
        </Card>
      </Layout>

      {(editando?.novo || editando?.compromisso) && (
        <FormularioCompromisso
          compromisso={editando.compromisso}
          data={editando.data || selecionado}
          onFechar={() => setEditando(null)}
          onSalvo={aoSalvar}
        />
      )}
      {editando?.prazo && <FormularioPrazo prazo={editando.prazo} onFechar={() => setEditando(null)} onSalvo={aoSalvar} />}
    </Conteudo>
  );
}
