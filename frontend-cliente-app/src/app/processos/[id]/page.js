'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Pencil, Trash2, Copy, Check, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alerta, Carregando, Etiqueta, TOM_STATUS_PROCESSO } from '@/components/ui/feedback';
import {
  CabecalhoPagina, Conteudo, Detalhes, Item, LinkBotao,
} from '@/components/ui/pagina';
import LinhaDoTempo from '@/components/anotacoes/LinhaDoTempo';
import { PrazosDoProcesso, AgendaDoProcesso, FinanceiroDoProcesso } from '@/components/processos/SecoesProcesso';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCarregar } from '@/lib/hooks';
import {
  AREAS, POLOS, STATUS_PROCESSO, TIPOS_HONORARIO, formatarCpfCnpj, formatarData, formatarMoeda, formatarTelefone,
} from '@/lib/formatos';

const Colunas = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 1rem;
  align-items: start;
  > div { display: flex; flex-direction: column; gap: 1rem; }
  @media (max-width: 1000px) { grid-template-columns: 1fr; }
`;

const Numero = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-family: ui-monospace, monospace;
  button { background: none; border: none; color: var(--texto-suave); cursor: pointer; display: flex; }
`;

const Responsaveis = styled.ul`
  list-style: none;
  li { display: flex; justify-content: space-between; padding: 0.5rem 0; border-bottom: 1px solid var(--border); }
  li:last-child { border-bottom: none; }
  span { color: var(--texto-suave); font-size: 0.85rem; }
`;

function NumeroCopiavel({ numero }) {
  const [copiado, setCopiado] = useState(false);
  if (!numero) return 'Ainda não ajuizado';
  const copiar = async () => {
    await navigator.clipboard?.writeText(numero);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  };
  return (
    <Numero>
      {numero}
      <button type="button" onClick={copiar} aria-label="Copiar número" title="Copiar número">
        {copiado ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </Numero>
  );
}

export default function ProcessoPage() {
  const { id } = useParams();
  const router = useRouter();
  const { podeExcluir } = useAuth();
  const [erroExcluir, setErroExcluir] = useState('');
  const { dados: p, carregando, erro } = useCarregar(() => api(`/processos/${id}`), [id]);

  const excluir = async () => {
    if (!window.confirm(`Excluir o processo "${p.titulo}"? As anotações dele também serão apagadas.`)) return;
    try {
      await api(`/processos/${id}`, { method: 'DELETE' });
      router.push('/processos');
    } catch (err) {
      setErroExcluir(err.message);
    }
  };

  if (carregando) return <Conteudo><Carregando /></Conteudo>;
  if (erro) return <Conteudo><Alerta tipo="erro">{erro.message}</Alerta></Conteudo>;
  const c = p.contrato || {};

  return (
    <Conteudo>
      <CabecalhoPagina
        voltar={{ href: '/processos', texto: 'Processos' }}
        titulo={p.titulo}
        subtitulo={(
          <>
            <Etiqueta $tom={TOM_STATUS_PROCESSO[p.status]}>{STATUS_PROCESSO[p.status]}</Etiqueta>
            {' '}{AREAS[p.area]}{p.parteContraria && ` · contra ${p.parteContraria}`}
          </>
        )}
        acoes={(
          <>
            <LinkBotao href={`/documentos/gerar?processo=${id}`} $variante="outline"><FileText size={16} /> Documento</LinkBotao>
            <LinkBotao href={`/processos/${id}/editar`} $variante="outline"><Pencil size={16} /> Editar</LinkBotao>
            {podeExcluir && <Button variant="outline" onClick={excluir}><Trash2 size={16} /> Excluir</Button>}
          </>
        )}
      />
      <Alerta tipo="erro">{erroExcluir}</Alerta>

      <Colunas>
        <div>
          <Card>
            <CardHeader><CardTitle>Dados do processo</CardTitle></CardHeader>
            <CardContent>
              <Detalhes>
                <Item rotulo="Número (CNJ)" larguraTotal><NumeroCopiavel numero={p.numeroCnj} /></Item>
                <Item rotulo="Cliente é">{POLOS[p.poloCliente]}</Item>
                <Item rotulo="Parte contrária">{p.parteContraria}</Item>
                <Item rotulo="Tribunal">{p.tribunal}</Item>
                <Item rotulo="Vara / órgão">{p.orgao}</Item>
                <Item rotulo="Comarca">{[p.comarca, p.uf].filter(Boolean).join('/')}</Item>
                <Item rotulo="Distribuição">{p.dataDistribuicao && formatarData(p.dataDistribuicao)}</Item>
                <Item rotulo="Valor da causa">{p.valorCausa != null ? formatarMoeda(p.valorCausa) : null}</Item>
                <Item rotulo="Observações" larguraTotal>{p.observacoes}</Item>
              </Detalhes>
            </CardContent>
          </Card>

          <PrazosDoProcesso processoId={id} />
          <FinanceiroDoProcesso processo={p} />
          <LinhaDoTempo processoId={id} />
        </div>

        <div>
          <Card>
            <CardHeader><CardTitle>Cliente</CardTitle></CardHeader>
            <CardContent>
              <Link className="link" href={`/clientes/${p.cliente._id}`} style={{ fontWeight: 600 }}>{p.cliente.nome}</Link>
              <div style={{ fontSize: '0.85rem', color: 'var(--texto-suave)', marginTop: '0.25rem' }}>
                {[formatarCpfCnpj(p.cliente.cpfCnpj), p.cliente.telefones?.[0] && formatarTelefone(p.cliente.telefones[0].numero)]
                  .filter(Boolean).join(' · ')}
              </div>
            </CardContent>
          </Card>

          <AgendaDoProcesso processoId={id} />

          <Card>
            <CardHeader><CardTitle>Honorários</CardTitle></CardHeader>
            <CardContent>
              <Detalhes $colunas={1}>
                <Item rotulo="Forma de cobrança">{TIPOS_HONORARIO[c.tipoHonorario]}</Item>
                {c.tipoHonorario !== 'exito' && <Item rotulo="Valor fixo">{c.valorFixo != null ? formatarMoeda(c.valorFixo) : null}</Item>}
                {c.tipoHonorario !== 'fixo' && <Item rotulo="Êxito">{c.percentualExito != null ? `${c.percentualExito}%` : null}</Item>}
                <Item rotulo="Pagamento">{c.formaPagamento}</Item>
                <Item rotulo="Fechamento do contrato">{c.dataFechamento && formatarData(c.dataFechamento)}</Item>
                {c.observacoes && <Item rotulo="Observações">{c.observacoes}</Item>}
              </Detalhes>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Advogados responsáveis</CardTitle></CardHeader>
            <CardContent>
              {p.responsaveis.length === 0 ? <span style={{ color: 'var(--texto-suave)' }}>Nenhum informado.</span> : (
                <Responsaveis>
                  {p.responsaveis.map((r, i) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <li key={i}>
                      <div>{r.usuario?.nome || r.nome}{!r.usuario && <span> (externo)</span>}</div>
                      <span>{r.percentual ? `${r.percentual}%` : ''}</span>
                    </li>
                  ))}
                </Responsaveis>
              )}
            </CardContent>
          </Card>
        </div>
      </Colunas>
    </Conteudo>
  );
}
