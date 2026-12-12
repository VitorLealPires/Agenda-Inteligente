'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { Check, Pencil, RotateCcw, Trash2, Ban, Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Etiqueta, TOM_SITUACAO_PRAZO } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { SITUACAO_PRAZO, diaIso, formatarData, textoVencimento } from '@/lib/formatos';

const Lista = styled.ul`
  list-style: none;
  container-type: inline-size;
`;

const Linha = styled.li`
  display: grid;
  grid-template-columns: 3.25rem minmax(0, 1fr) auto;
  gap: 0.85rem;
  align-items: center;
  padding: 0.8rem 0;
  border-bottom: 1px solid var(--border);
  &:last-child { border-bottom: none; }
  opacity: ${({ $apagado }) => ($apagado ? 0.6 : 1)};

  .data {
    text-align: center;
    border-radius: var(--radius);
    padding: 0.3rem 0;
    background: ${({ $tom }) => `var(--${{ vermelho: 'erro-fundo', amarelo: 'aviso-fundo', verde: 'sucesso-fundo' }[$tom] || 'secondary'})`};
    color: ${({ $tom }) => `var(--${{ vermelho: 'erro', amarelo: 'aviso', verde: 'sucesso' }[$tom] || 'foreground'})`};
    .dia { font-size: 1.15rem; font-weight: 700; line-height: 1.1; }
    .mes { font-size: 0.7rem; text-transform: uppercase; }
  }
  .titulo { font-weight: 600; display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
  .sub { font-size: 0.8rem; color: var(--texto-suave); margin-top: 0.15rem; }
  .acoes { display: flex; gap: 0.25rem; }
  @container (max-width: 600px) {
    grid-template-columns: 3.25rem minmax(0, 1fr);
    .acoes { grid-column: 2; }
  }
`;

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export default function ListaPrazos({ prazos, onEditar, onAlterado, mostrarProcesso = true }) {
  const { podeExcluir } = useAuth();

  const acao = async (prazo, caminho, confirmar) => {
    if (confirmar && !window.confirm(confirmar)) return;
    try {
      if (caminho === 'excluir') await api(`/prazos/${prazo._id}`, { method: 'DELETE' });
      else await api(`/prazos/${prazo._id}/${caminho}`, { method: 'POST' });
      onAlterado();
    } catch (err) {
      window.alert(err.message);
    }
  };

  return (
    <Lista>
      {prazos.map((p) => {
        const d = diaIso(p.dataFim);
        const pendente = p.status === 'pendente';
        const tom = TOM_SITUACAO_PRAZO[p.situacao];
        return (
          <Linha key={p._id} $tom={tom} $apagado={!pendente}>
            <div className="data" title={formatarData(p.dataFim)}>
              <div className="dia">{d.slice(8, 10)}</div>
              <div className="mes">{MESES_CURTOS[Number(d.slice(5, 7)) - 1]}/{d.slice(2, 4)}</div>
            </div>
            <div>
              <div className="titulo">
                {p.descricao}
                {p.prioridade === 'alta' && pendente && <Etiqueta $tom="vermelho"><Flag size={10} /> Alta</Etiqueta>}
                <Etiqueta $tom={tom}>{pendente ? textoVencimento(p.dataFim) : SITUACAO_PRAZO[p.situacao]}</Etiqueta>
              </div>
              <div className="sub">
                {mostrarProcesso && p.processo && (
                  <>
                    <Link href={`/processos/${p.processo._id}`} className="link">{p.processo.titulo}</Link>
                    {p.processo.cliente?.nome && ` · ${p.processo.cliente.nome}`}
                    {' · '}
                  </>
                )}
                {p.responsavel ? p.responsavel.nome : 'Sem responsável'}
                {p.status === 'cumprido' && p.cumpridoPor && ` · cumprido por ${p.cumpridoPor.nome}`}
              </div>
            </div>
            <div className="acoes">
              {pendente ? (
                <>
                  <Button size="sm" variant="outline" onClick={() => acao(p, 'cumprir')} title="Marcar como cumprido">
                    <Check size={16} /> Cumprido
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => onEditar(p)} aria-label="Editar prazo" title="Editar">
                    <Pencil size={16} />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => acao(p, 'cancelar', 'Cancelar este prazo? (ele deixa de aparecer nos pendentes)')} aria-label="Cancelar prazo" title="Cancelar prazo">
                    <Ban size={16} />
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => acao(p, 'reabrir')} title="Voltar para pendente">
                  <RotateCcw size={16} /> Reabrir
                </Button>
              )}
              {podeExcluir && (
                <Button size="sm" variant="ghost" onClick={() => acao(p, 'excluir', `Excluir o prazo "${p.descricao}"?`)} aria-label="Excluir prazo" title="Excluir">
                  <Trash2 size={16} />
                </Button>
              )}
            </div>
          </Linha>
        );
      })}
    </Lista>
  );
}
