'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { Users, Scale, UserPlus, Wallet, Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alerta, Carregando, Etiqueta, Vazio, TOM_STATUS_PROCESSO } from '@/components/ui/feedback';
import { CabecalhoPagina, Conteudo, LinkBotao } from '@/components/ui/pagina';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';
import { AREAS, STATUS_PROCESSO, formatarData, formatarMoeda } from '@/lib/formatos';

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
`;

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

  return (
    <Conteudo>
      <CabecalhoPagina
        titulo={`${saudacao()}, ${primeiroNome}!`}
        subtitulo="Resumo do escritório"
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
            <Indicador>
              <div className="icone"><Users size={22} /></div>
              <div><div className="valor">{dados.totalClientes}</div><div className="rotulo">Clientes</div></div>
            </Indicador>
            <Indicador>
              <div className="icone"><Scale size={22} /></div>
              <div><div className="valor">{dados.processosAtivos}</div><div className="rotulo">Processos ativos</div></div>
            </Indicador>
            <Indicador>
              <div className="icone"><UserPlus size={22} /></div>
              <div><div className="valor">{dados.prospectos}</div><div className="rotulo">Prospectos (sem contrato)</div></div>
            </Indicador>
            <Indicador>
              <div className="icone"><Wallet size={22} /></div>
              <div>
                <div className="valor">{formatarMoeda(dados.honorariosContratadosAtivos)}</div>
                <div className="rotulo">Honorários fixos contratados (ativos)</div>
              </div>
            </Indicador>
          </Indicadores>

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
