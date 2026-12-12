'use client';

import { useState } from 'react';
import Link from 'next/link';
import styled from 'styled-components';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, Textarea } from '@/components/ui/input';
import { Alerta, Carregando, Etiqueta, Girando, Vazio } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCarregar } from '@/lib/hooks';
import { TIPOS_ANOTACAO, formatarDataHora } from '@/lib/formatos';

const NovaAnotacao = styled.form`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
  .linha { display: flex; gap: 0.5rem; justify-content: flex-end; }
  select { width: 160px; }
`;

const Lista = styled.ol`
  list-style: none;
  border-left: 2px solid var(--border);
  margin-left: 0.5rem;

  li {
    position: relative;
    padding: 0 0 1.25rem 1.25rem;
    &::before {
      content: '';
      position: absolute;
      left: -7px;
      top: 4px;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--primary);
      border: 2px solid var(--background);
    }
  }
  .cabeca { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; font-size: 0.8rem; color: var(--texto-suave); }
  .texto { margin-top: 0.35rem; white-space: pre-wrap; word-break: break-word; font-size: 0.95rem; }
  .apagar { margin-left: auto; }
`;

// Linha do tempo de atendimentos/anotações de um cliente ou de um processo.
export default function LinhaDoTempo({ clienteId, processoId }) {
  const { usuario, ehAdmin } = useAuth();
  const filtro = processoId ? { processo: processoId } : { cliente: clienteId };
  const { dados, carregando, erro, recarregar } = useCarregar(() => api('/anotacoes', { query: filtro }), [clienteId, processoId]);
  const [texto, setTexto] = useState('');
  const [tipo, setTipo] = useState('atendimento');
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState('');

  const adicionar = async (e) => {
    e.preventDefault();
    if (!texto.trim()) return;
    setEnviando(true);
    setErroEnvio('');
    try {
      await api('/anotacoes', { method: 'POST', body: { ...filtro, tipo, texto } });
      setTexto('');
      recarregar();
    } catch (err) {
      setErroEnvio(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const apagar = async (id) => {
    if (!window.confirm('Apagar esta anotação?')) return;
    try {
      await api(`/anotacoes/${id}`, { method: 'DELETE' });
      recarregar();
    } catch (err) {
      setErroEnvio(err.message);
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle>Atendimentos e anotações</CardTitle></CardHeader>
      <CardContent>
        <NovaAnotacao onSubmit={adicionar}>
          <Alerta tipo="erro">{erroEnvio}</Alerta>
          <Textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Registrar atendimento, ligação, combinado com o cliente..."
            rows={3}
            aria-label="Nova anotação"
          />
          <div className="linha">
            <Select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo de anotação">
              {Object.entries(TIPOS_ANOTACAO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </Select>
            <Button type="submit" disabled={enviando || !texto.trim()}>
              {enviando ? <Girando size={16} /> : 'Registrar'}
            </Button>
          </div>
        </NovaAnotacao>

        <Alerta tipo="erro">{erro?.message}</Alerta>
        {carregando && !dados ? <Carregando /> : dados?.length === 0 ? (
          <Vazio>Nenhuma anotação ainda.</Vazio>
        ) : (
          <Lista>
            {dados?.map((a) => (
              <li key={a._id}>
                <div className="cabeca">
                  <Etiqueta $tom="azul">{TIPOS_ANOTACAO[a.tipo]}</Etiqueta>
                  <span>{formatarDataHora(a.data)}</span>
                  <span>· {a.autor?.nome}</span>
                  {!processoId && a.processo && (
                    <span>· <Link className="link" href={`/processos/${a.processo._id}`}>{a.processo.titulo}</Link></span>
                  )}
                  {(ehAdmin || a.autor?._id === usuario?._id) && (
                    <Button type="button" variant="ghost" size="sm" className="apagar" onClick={() => apagar(a._id)} aria-label="Apagar anotação">
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>
                <div className="texto">{a.texto}</div>
              </li>
            ))}
          </Lista>
        )}
      </CardContent>
    </Card>
  );
}
