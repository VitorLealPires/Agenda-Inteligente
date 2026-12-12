'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Plus, Layers, MapPin, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alerta, Carregando, Etiqueta, Vazio } from '@/components/ui/feedback';
import FormularioPrazo from '@/components/prazos/FormularioPrazo';
import ListaPrazos from '@/components/prazos/ListaPrazos';
import FormularioCompromisso from '@/components/agenda/FormularioCompromisso';
import ListaLancamentos from '@/components/financeiro/ListaLancamentos';
import FormularioLancamento from '@/components/financeiro/FormularioLancamento';
import FormularioParcelamento from '@/components/financeiro/FormularioParcelamento';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';
import {
  STATUS_COMPROMISSO, TIPOS_COMPROMISSO, formatarDataHora, formatarMoeda, hojeIso,
} from '@/lib/formatos';

const Acoes = styled.div`display: flex; gap: 0.35rem; flex-wrap: wrap;`;

const Resumo = styled.div`
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  font-size: 0.85rem;
  margin-bottom: 0.5rem;
  span { color: var(--texto-suave); }
  strong { color: var(--foreground); }
`;

export function PrazosDoProcesso({ processoId }) {
  const [editando, setEditando] = useState(null);
  const [todos, setTodos] = useState(false);
  const { dados, carregando, erro, recarregar } = useCarregar(
    () => api('/prazos', { query: { processo: processoId, status: todos ? 'todos' : 'pendente', limite: 200 } }),
    [processoId, todos]
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>Prazos</CardTitle>
        <Acoes>
          <Button size="sm" variant="ghost" onClick={() => setTodos(!todos)}>{todos ? 'Só pendentes' : 'Ver todos'}</Button>
          <Button size="sm" onClick={() => setEditando({})}><Plus size={16} /> Prazo</Button>
        </Acoes>
      </CardHeader>
      <CardContent style={{ paddingTop: '0.25rem', paddingBottom: '0.25rem' }}>
        <Alerta tipo="erro">{erro?.message}</Alerta>
        {carregando && !dados && <Carregando />}
        {dados && (dados.itens.length === 0
          ? <Vazio>{todos ? 'Nenhum prazo cadastrado.' : 'Nenhum prazo pendente.'}</Vazio>
          : <ListaPrazos prazos={dados.itens} onEditar={setEditando} onAlterado={recarregar} mostrarProcesso={false} />)}
      </CardContent>
      {editando && (
        <FormularioPrazo
          prazo={editando._id ? editando : null}
          processoId={processoId}
          onFechar={() => setEditando(null)}
          onSalvo={() => { setEditando(null); recarregar(); }}
        />
      )}
    </Card>
  );
}

export function AgendaDoProcesso({ processoId }) {
  const [editando, setEditando] = useState(null);
  const { dados, recarregar } = useCarregar(() => api('/compromissos', { query: { processo: processoId } }), [processoId]);
  const agora = Date.now() - 12 * 3600 * 1000;
  const proximos = (dados?.itens || []).filter((c) => new Date(c.inicio).getTime() >= agora);
  const passados = (dados?.itens || []).filter((c) => new Date(c.inicio).getTime() < agora).reverse().slice(0, 3);

  const item = (c) => (
    <li key={c._id} style={{ padding: '0.55rem 0', borderBottom: '1px solid var(--border)', listStyle: 'none' }}>
      <button type="button" onClick={() => setEditando(c)} style={{ background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', color: 'inherit', padding: 0 }}>
        <div style={{ fontSize: '0.8rem', color: 'var(--texto-suave)' }}>
          {formatarDataHora(c.inicio)} · {TIPOS_COMPROMISSO[c.tipo]}
          {c.status !== 'agendado' && <> · <Etiqueta>{STATUS_COMPROMISSO[c.status]}</Etiqueta></>}
        </div>
        <div style={{ fontWeight: 600 }}>{c.titulo}</div>
      </button>
      <div style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {c.local && <span><MapPin size={12} /> {c.local}</span>}
        {c.link && <a className="link" href={c.link} target="_blank" rel="noreferrer"><Video size={12} /> Sala virtual</a>}
      </div>
    </li>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audiências e compromissos</CardTitle>
        <Button size="sm" variant="outline" onClick={() => setEditando({})}><Plus size={16} /></Button>
      </CardHeader>
      <CardContent style={{ paddingTop: '0.25rem' }}>
        {proximos.length === 0 && <Vazio>Nada agendado.</Vazio>}
        <ul>{proximos.map(item)}</ul>
        {passados.length > 0 && (
          <>
            <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--texto-suave)', marginTop: '0.75rem' }}>Anteriores</div>
            <ul style={{ opacity: 0.7 }}>{passados.map(item)}</ul>
          </>
        )}
      </CardContent>
      {editando && (
        <FormularioCompromisso
          compromisso={editando._id ? editando : null}
          processoId={processoId}
          data={hojeIso()}
          onFechar={() => setEditando(null)}
          onSalvo={() => { setEditando(null); recarregar(); }}
        />
      )}
    </Card>
  );
}

export function FinanceiroDoProcesso({ processo }) {
  const [modal, setModal] = useState(null);
  const { dados, carregando, erro, recarregar } = useCarregar(
    () => api('/lancamentos', { query: { processo: processo._id, limite: 200 } }),
    [processo._id]
  );
  const t = dados?.totais?.receita;
  const fechar = () => setModal(null);
  const salvo = () => { setModal(null); recarregar(); };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Financeiro</CardTitle>
        <Acoes>
          <Button size="sm" variant="outline" onClick={() => setModal('lancamento')}><Plus size={16} /> Lançamento</Button>
          <Button size="sm" onClick={() => setModal('parcelar')}><Layers size={16} /> Gerar parcelas</Button>
        </Acoes>
      </CardHeader>
      <CardContent style={{ paddingTop: '0.75rem', paddingBottom: '0.25rem' }}>
        <Alerta tipo="erro">{erro?.message}</Alerta>
        {t && (
          <Resumo>
            <span>Recebido: <strong>{formatarMoeda(t.pago)}</strong></span>
            <span>A receber: <strong>{formatarMoeda(t.aberto)}</strong></span>
            {t.atrasado > 0 && <span style={{ color: 'var(--erro)' }}>Atrasado: <strong style={{ color: 'var(--erro)' }}>{formatarMoeda(t.atrasado)}</strong></span>}
          </Resumo>
        )}
        {carregando && !dados ? <Carregando /> : (
          <ListaLancamentos
            lancamentos={dados?.itens || []}
            onAlterado={recarregar}
            mostrarCliente={false}
            vazio="Nenhuma parcela ou lançamento. Use “Gerar parcelas” para lançar os honorários do contrato."
          />
        )}
      </CardContent>
      {modal === 'lancamento' && <FormularioLancamento processoId={processo._id} onFechar={fechar} onSalvo={salvo} />}
      {modal === 'parcelar' && <FormularioParcelamento processo={processo} onFechar={fechar} onSalvo={salvo} />}
    </Card>
  );
}

export function FinanceiroDoCliente({ clienteId }) {
  const { dados, carregando, recarregar } = useCarregar(
    () => api('/lancamentos', { query: { cliente: clienteId, situacao: 'pendente', limite: 50 } }),
    [clienteId]
  );
  return (
    <Card>
      <CardHeader><CardTitle>Parcelas a receber</CardTitle></CardHeader>
      <CardContent style={{ paddingTop: '0.25rem', paddingBottom: '0.25rem' }}>
        {carregando && !dados ? <Carregando /> : (
          <ListaLancamentos lancamentos={dados?.itens || []} onAlterado={recarregar} mostrarCliente={false} vazio="Nada em aberto." />
        )}
      </CardContent>
    </Card>
  );
}
