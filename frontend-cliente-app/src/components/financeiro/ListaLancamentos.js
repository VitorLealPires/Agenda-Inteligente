'use client';

import Link from 'next/link';
import { useState } from 'react';
import styled from 'styled-components';
import {
  QrCode, CircleDollarSign, Receipt, Pencil, Trash2, Undo2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Etiqueta, TOM_SITUACAO_LANCAMENTO, Vazio } from '@/components/ui/feedback';
import { LinkBotao } from '@/components/ui/pagina';
import ModalPix from './ModalPix';
import ModalPagamento from './ModalPagamento';
import FormularioLancamento from './FormularioLancamento';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  CATEGORIAS_LANCAMENTO, FORMAS_PAGAMENTO, SITUACAO_LANCAMENTO, formatarData, formatarMoeda,
} from '@/lib/formatos';

// A lista se ajusta à largura do espaço onde está (tela inteira ou coluna do processo).
const Lista = styled.ul`
  list-style: none;
  container-type: inline-size;
`;

const Linha = styled.li`
  display: grid;
  grid-template-columns: 6.5rem minmax(0, 1fr) 8rem auto;
  gap: 0.75rem;
  align-items: center;
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--border);
  &:last-child { border-bottom: none; }
  .data { font-size: 0.85rem; }
  .data small { display: block; color: var(--texto-suave); font-size: 0.75rem; }
  .titulo { font-weight: 600; }
  .sub { font-size: 0.8rem; color: var(--texto-suave); margin-top: 0.1rem; }
  .valor { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
  .valor.despesa { color: var(--erro); }
  .valor small { display: block; font-weight: 400; }
  .acoes { display: flex; gap: 0.25rem; justify-content: flex-end; flex-wrap: wrap; }
  @container (max-width: 760px) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.4rem 0.75rem;
    .data { grid-column: 1; grid-row: 1; }
    .valor { grid-column: 2; grid-row: 1; }
    .corpo { grid-column: 1 / -1; }
    .acoes { grid-column: 1 / -1; justify-content: flex-start; }
  }
`;

// Lista de lançamentos com as ações: cobrar com Pix, registrar pagamento, recibo.
export default function ListaLancamentos({ lancamentos, onAlterado, mostrarCliente = true, vazio = 'Nenhum lançamento.' }) {
  const { podeExcluir } = useAuth();
  const [modal, setModal] = useState(null); // { tipo: 'pix'|'pagar'|'editar', lancamento, forma }

  const fechar = () => setModal(null);
  const aoAlterar = () => { onAlterado(); };

  const estornar = async (l) => {
    const recibo = l.recibo?.numero ? ` O recibo nº ${l.recibo.numero}/${l.recibo.ano} ficará cancelado.` : '';
    if (!window.confirm(`Desfazer o pagamento de "${l.descricao}"?${recibo}`)) return;
    try {
      await api(`/lancamentos/${l._id}/estornar`, { method: 'POST' });
      onAlterado();
    } catch (err) { window.alert(err.message); }
  };

  const excluir = async (l) => {
    let grupo = false;
    if (l.grupoParcelas && l.parcela?.total > 1) {
      grupo = window.confirm('Excluir também as outras parcelas EM ABERTO deste parcelamento?\n\nOK = todas em aberto · Cancelar = só esta');
    }
    if (!grupo && !window.confirm(`Excluir "${l.descricao}"${l.parcela?.numero ? ` (parcela ${l.parcela.numero})` : ''}?`)) return;
    try {
      await api(`/lancamentos/${l._id}`, { method: 'DELETE', query: grupo ? { grupo: 'true' } : undefined });
      onAlterado();
    } catch (err) { window.alert(err.message); }
  };

  if (!lancamentos.length) return <Vazio>{vazio}</Vazio>;

  return (
    <>
      <Lista>
        {lancamentos.map((l) => {
          const receita = l.tipo === 'receita';
          const pago = l.situacao === 'pago';
          return (
            <Linha key={l._id}>
              <div className="data">
                {formatarData(pago ? l.pagoEm : l.vencimento)}
                <small>{pago ? 'pago em' : 'vencimento'}</small>
              </div>
              <div className="corpo">
                <div className="titulo">
                  {l.descricao}
                  {l.parcela?.numero && <span style={{ fontWeight: 400 }}> · {l.parcela.numero}/{l.parcela.total}</span>}
                </div>
                <div className="sub">
                  <Etiqueta $tom={TOM_SITUACAO_LANCAMENTO[l.situacao]}>{SITUACAO_LANCAMENTO[l.situacao]}</Etiqueta>{' '}
                  {CATEGORIAS_LANCAMENTO[l.categoria]}
                  {mostrarCliente && l.cliente && <> · <Link href={`/clientes/${l.cliente._id}`} className="link">{l.cliente.nome}</Link></>}
                  {mostrarCliente && l.processo && <> · <Link href={`/processos/${l.processo._id}`} className="link">{l.processo.titulo}</Link></>}
                  {pago && l.formaPagamento && ` · ${FORMAS_PAGAMENTO[l.formaPagamento]}`}
                  {receita && l.recebedor && ` · recebe: ${l.recebedor.nome.split(' ')[0]}`}
                  {l.recibo?.numero && ` · recibo ${l.recibo.numero}/${l.recibo.ano}`}
                </div>
              </div>
              <div className={`valor ${receita ? '' : 'despesa'}`}>
                {receita ? '' : '− '}{formatarMoeda(pago ? l.valorPago : l.valor)}
                {pago && l.valorPago !== l.valor && <small>de {formatarMoeda(l.valor)}</small>}
              </div>
              <div className="acoes">
                {!pago && receita && (
                  <Button size="sm" variant="outline" onClick={() => setModal({ tipo: 'pix', lancamento: l })} title="Gerar QR Code Pix">
                    <QrCode size={16} /> Pix
                  </Button>
                )}
                {!pago && (
                  <Button size="sm" variant="outline" onClick={() => setModal({ tipo: 'pagar', lancamento: l, forma: receita ? 'pix' : 'transferencia' })} title="Registrar pagamento">
                    <CircleDollarSign size={16} /> {receita ? 'Recebido' : 'Pago'}
                  </Button>
                )}
                {pago && l.recibo?.numero && (
                  <LinkBotao href={`/financeiro/recibo/${l._id}`} target="_blank" $variante="outline" $tamanho="sm">
                    <Receipt size={16} /> Recibo
                  </LinkBotao>
                )}
                {!pago && (
                  <Button size="sm" variant="ghost" onClick={() => setModal({ tipo: 'editar', lancamento: l })} aria-label="Editar lançamento" title="Editar">
                    <Pencil size={16} />
                  </Button>
                )}
                {pago && podeExcluir && (
                  <Button size="sm" variant="ghost" onClick={() => estornar(l)} aria-label="Desfazer pagamento" title="Desfazer pagamento">
                    <Undo2 size={16} />
                  </Button>
                )}
                {!pago && podeExcluir && (
                  <Button size="sm" variant="ghost" onClick={() => excluir(l)} aria-label="Excluir lançamento" title="Excluir">
                    <Trash2 size={16} />
                  </Button>
                )}
              </div>
            </Linha>
          );
        })}
      </Lista>

      {modal?.tipo === 'pix' && (
        <ModalPix
          lancamento={modal.lancamento}
          onFechar={fechar}
          onRegistrarPagamento={() => setModal({ tipo: 'pagar', lancamento: modal.lancamento, forma: 'pix' })}
        />
      )}
      {modal?.tipo === 'pagar' && (
        <ModalPagamento lancamento={modal.lancamento} formaInicial={modal.forma} onFechar={fechar} onPago={aoAlterar} />
      )}
      {modal?.tipo === 'editar' && (
        <FormularioLancamento lancamento={modal.lancamento} onFechar={fechar} onSalvo={() => { fechar(); onAlterado(); }} />
      )}
    </>
  );
}
