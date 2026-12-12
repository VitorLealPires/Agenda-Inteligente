'use client';

import Link from 'next/link';
import styled from 'styled-components';
import {
  UserPlus, Plus, AlarmClock, AlertTriangle, CheckCircle2, TrendingUp, CalendarDays,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Alerta, Carregando, Etiqueta, Vazio, TOM_STATUS_PROCESSO, TOM_SITUACAO_PRAZO,
} from '@/components/ui/feedback';
import { CabecalhoPagina, Conteudo, LinkBotao } from '@/components/ui/pagina';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';
import {
  AREAS, MESES, STATUS_PROCESSO, TIPOS_COMPROMISSO, formatarData, formatarMoeda, formatarHora,
  hojeIso, textoVencimento,
} from '@/lib/formatos';

const Indicadores = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
`;

const Indicador = styled(Card)`
  padding: 1.25rem;
  display: flex;
  gap: 1rem;
  align-items: center;

  .icone {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--accent);
    color: var(--primary);
    flex-shrink: 0;
  }
  .valor { font-size: 1.5rem; font-weight: 700; line-height: 1.2; }
  .rotulo { font-size: 0.85rem; color: var(--texto-suave); }
  &.alerta .icone { background: var(--erro-fundo); color: var(--erro); }
  &.alerta .valor { color: var(--erro); }
  &.ok .icone { background: var(--sucesso-fundo); color: var(--sucesso); }
`;

const LinkIndicador = styled(Link)`display: block; &:hover > div { border-color: var(--primary); }`;

const Colunas = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 1rem;
`;

const Lista = styled.ul`
  list-style: none;
  li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding: 0.7rem 0;
    border-bottom: 1px solid var(--border);
    &:last-child { border-bottom: none; }
  }
  .titulo { font-weight: 500; }
  .sub { font-size: 0.8rem; color: var(--texto-suave); }
`;

const Barras = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  .linha { display: grid; grid-template-columns: 120px 1fr 32px; gap: 0.5rem; align-items: center; font-size: 0.85rem; }
  .trilho { background: var(--secondary); border-radius: 4px; height: 10px; overflow: hidden; }
  .barra { background: var(--primary); height: 100%; border-radius: 4px; }
  .total { text-align: right; font-weight: 600; }
`;

function saudacao() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export default function DashboardPage() {
  const { usuario } = useAuth();
  const { dados, carregando, erro } = useCarregar(() => api('/painel/resumo'), []);
  const primeiroNome = usuario?.nome?.split(' ')[0];
  const maiorArea = Math.max(1, ...(dados?.processosPorArea || []).map((a) => a.total));
  const mesAtual = MESES[Number(hojeIso().slice(5, 7)) - 1].toLowerCase();

  return (
    <Conteudo>
      <CabecalhoPagina
        titulo={`${saudacao()}, ${primeiroNome}!`}
        subtitulo={dados ? `${dados.totalClientes} cliente(s) · ${dados.processosAtivos} processo(s) ativo(s) · ${dados.prospectos} prospecto(s)` : 'Resumo do escritório'}
        acoes={(
          <>
            <LinkBotao href="/clientes/novo" $variante="outline"><UserPlus size={16} /> Novo cliente</LinkBotao>
            <LinkBotao href="/processos/novo"><Plus size={16} /> Novo processo</LinkBotao>
          </>
        )}
      />

      <Alerta tipo="erro">{erro?.message}</Alerta>
      {carregando && !dados && <Carregando />}

      {dados && (
        <>
          <Indicadores>
            <LinkIndicador href="/prazos">
              <Indicador className={dados.prazosAtrasados ? 'alerta' : ''}>
                <div className="icone"><AlertTriangle size={22} /></div>
                <div><div className="valor">{dados.prazosAtrasados}</div><div className="rotulo">Prazos vencidos</div></div>
              </Indicador>
            </LinkIndicador>
            <LinkIndicador href="/prazos">
              <Indicador className={dados.prazosHoje ? 'alerta' : ''}>
                <div className="icone"><AlarmClock size={22} /></div>
                <div><div className="valor">{dados.prazosHoje}</div><div className="rotulo">Prazos que vencem hoje</div></div>
              </Indicador>
            </LinkIndicador>
            <LinkIndicador href="/financeiro">
              <Indicador className="ok">
                <div className="icone"><CheckCircle2 size={22} /></div>
                <div><div className="valor">{formatarMoeda(dados.financeiro.recebidoMes)}</div><div className="rotulo">Recebido em {mesAtual}</div></div>
              </Indicador>
            </LinkIndicador>
            <LinkIndicador href="/financeiro">
              <Indicador>
                <div className="icone"><TrendingUp size={22} /></div>
                <div><div className="valor">{formatarMoeda(dados.financeiro.aReceberMes)}</div><div className="rotulo">A receber até o fim de {mesAtual}</div></div>
              </Indicador>
            </LinkIndicador>
            {dados.financeiro.atrasado > 0 && (
              <LinkIndicador href="/financeiro">
                <Indicador className="alerta">
                  <div className="icone"><AlertTriangle size={22} /></div>
                  <div>
                    <div className="valor">{formatarMoeda(dados.financeiro.atrasado)}</div>
                    <div className="rotulo">Em atraso ({dados.financeiro.parcelasAtrasadas} parcela{dados.financeiro.parcelasAtrasadas === 1 ? '' : 's'})</div>
                  </div>
                </Indicador>
              </LinkIndicador>
            )}
          </Indicadores>

          <Colunas style={{ marginBottom: '1rem' }}>
            <Card>
              <CardHeader>
                <CardTitle>Prazos dos próximos 7 dias</CardTitle>
                <Link href="/prazos" className="link" style={{ fontSize: '0.85rem' }}>Ver todos</Link>
              </CardHeader>
              <CardContent>
                {dados.proximosPrazos.length === 0 ? (
                  <Vazio>Nenhum prazo nos próximos dias.</Vazio>
                ) : (
                  <Lista>
                    {dados.proximosPrazos.map((p) => (
                      <li key={p._id}>
                        <div>
                          <div className="titulo">{p.descricao}</div>
                          <div className="sub">
                            {p.processo && <Link href={`/processos/${p.processo._id}`} className="link">{p.processo.titulo}</Link>}
                            {p.responsavel && ` · ${p.responsavel.nome}`}
                          </div>
                        </div>
                        <Etiqueta $tom={TOM_SITUACAO_PRAZO[p.situacao]} title={formatarData(p.dataFim)}>{textoVencimento(p.dataFim)}</Etiqueta>
                      </li>
                    ))}
                  </Lista>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Agenda da semana</CardTitle>
                <Link href="/agenda" className="link" style={{ fontSize: '0.85rem' }}>Abrir agenda</Link>
              </CardHeader>
              <CardContent>
                {dados.proximosCompromissos.length === 0 ? (
                  <Vazio acao={<LinkBotao href="/agenda" $variante="outline"><CalendarDays size={16} /> Agendar</LinkBotao>}>Nada agendado para os próximos dias.</Vazio>
                ) : (
                  <Lista>
                    {dados.proximosCompromissos.map((c) => (
                      <li key={c._id}>
                        <div>
                          <div className="titulo">{c.titulo}</div>
                          <div className="sub">
                            {TIPOS_COMPROMISSO[c.tipo]}
                            {c.processo ? ` · ${c.processo.titulo}` : c.cliente ? ` · ${c.cliente.nome}` : ''}
                            {c.local && ` · ${c.local}`}
                          </div>
                        </div>
                        <span className="sub" style={{ textAlign: 'right', textTransform: 'capitalize', whiteSpace: 'nowrap', flexShrink: 0 }}>
                          {new Date(c.inicio).toLocaleDateString('en-CA') === hojeIso()
                            ? 'Hoje'
                            : new Date(c.inicio).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                          <br />{c.diaInteiro ? 'dia inteiro' : formatarHora(c.inicio)}
                        </span>
                      </li>
                    ))}
                  </Lista>
                )}
              </CardContent>
            </Card>
          </Colunas>

          <Colunas>
            <Card>
              <CardHeader><CardTitle>Processos movimentados recentemente</CardTitle></CardHeader>
              <CardContent>
                {dados.ultimosProcessos.length === 0 ? (
                  <Vazio acao={<LinkBotao href="/processos/novo">Cadastrar processo</LinkBotao>}>Nenhum processo ainda.</Vazio>
                ) : (
                  <Lista>
                    {dados.ultimosProcessos.map((p) => (
                      <li key={p._id}>
                        <div>
                          <Link href={`/processos/${p._id}`} className="titulo link">{p.titulo}</Link>
                          <div className="sub">{p.cliente?.nome} · {AREAS[p.area]}</div>
                        </div>
                        <Etiqueta $tom={TOM_STATUS_PROCESSO[p.status]}>{STATUS_PROCESSO[p.status]}</Etiqueta>
                      </li>
                    ))}
                  </Lista>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Últimos clientes cadastrados</CardTitle></CardHeader>
              <CardContent>
                {dados.ultimosClientes.length === 0 ? (
                  <Vazio acao={<LinkBotao href="/clientes/novo">Cadastrar cliente</LinkBotao>}>Nenhum cliente ainda.</Vazio>
                ) : (
                  <Lista>
                    {dados.ultimosClientes.map((c) => (
                      <li key={c._id}>
                        <Link href={`/clientes/${c._id}`} className="titulo link">{c.nome}</Link>
                        <span className="sub">{formatarData(c.createdAt)}</span>
                      </li>
                    ))}
                  </Lista>
                )}
              </CardContent>
            </Card>

            {dados.processosPorArea.length > 0 && (
              <Card>
                <CardHeader><CardTitle>Processos ativos por área</CardTitle></CardHeader>
                <CardContent>
                  <Barras>
                    {dados.processosPorArea.map((a) => (
                      <div className="linha" key={a.area}>
                        <span>{AREAS[a.area] || a.area}</span>
                        <div className="trilho"><div className="barra" style={{ width: `${(a.total / maiorArea) * 100}%` }} /></div>
                        <span className="total">{a.total}</span>
                      </div>
                    ))}
                  </Barras>
                </CardContent>
              </Card>
            )}
          </Colunas>
        </>
      )}
    </Conteudo>
  );
}
