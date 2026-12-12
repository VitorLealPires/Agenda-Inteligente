'use client';

import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useAtrasado } from '@/lib/hooks';

const Caixa = styled.div`position: relative;`;

const Opcoes = styled.ul`
  position: absolute;
  z-index: 60;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  max-height: 260px;
  overflow-y: auto;
  list-style: none;
  background: var(--background);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  li button {
    width: 100%;
    text-align: left;
    padding: 0.6rem 0.75rem;
    background: none;
    border: none;
    color: var(--foreground);
    cursor: pointer;
    font-size: 0.9rem;
    &:hover, &:focus { background: var(--accent); outline: none; }
    small { display: block; color: var(--texto-suave); }
  }
  .vazio { padding: 0.6rem 0.75rem; color: var(--texto-suave); font-size: 0.9rem; }
`;

const Selecionado = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 2.5rem;
  padding: 0.35rem 0.5rem 0.35rem 0.75rem;
  border: 1px solid var(--input);
  border-radius: var(--radius);
  background: var(--secondary);
  font-size: 0.9rem;
  small { display: block; color: var(--texto-suave); }
  button { background: none; border: none; color: var(--foreground); cursor: pointer; display: flex; padding: 0.25rem; }
`;

// Escolhe um processo digitando o tipo de ação, o número ou o nome do cliente.
export default function SeletorProcesso({ valor, onChange, invalido, bloqueado }) {
  const [processo, setProcesso] = useState(null);
  const [termo, setTermo] = useState('');
  const [opcoes, setOpcoes] = useState([]);
  const [aberto, setAberto] = useState(false);
  const termoAtrasado = useAtrasado(termo, 250);
  const caixa = useRef(null);

  useEffect(() => {
    if (valor && processo?._id !== valor) {
      api(`/processos/${valor}`).then(setProcesso).catch(() => setProcesso(null));
    }
    if (!valor) setProcesso(null);
  }, [valor]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!aberto) return;
    api('/processos', { query: { busca: termoAtrasado, limite: 8 } })
      .then((r) => setOpcoes(r.itens))
      .catch(() => setOpcoes([]));
  }, [termoAtrasado, aberto]);

  useEffect(() => {
    const fechar = (e) => { if (caixa.current && !caixa.current.contains(e.target)) setAberto(false); };
    document.addEventListener('mousedown', fechar);
    return () => document.removeEventListener('mousedown', fechar);
  }, []);

  if (valor && processo) {
    return (
      <Selecionado>
        <span>
          {processo.titulo}
          <small>{[processo.cliente?.nome, processo.numeroCnj].filter(Boolean).join(' · ')}</small>
        </span>
        {!bloqueado && (
          <button type="button" onClick={() => { onChange(''); setTermo(''); }} aria-label="Trocar processo"><X size={16} /></button>
        )}
      </Selecionado>
    );
  }

  return (
    <Caixa ref={caixa}>
      <Input
        value={termo}
        onChange={(e) => { setTermo(e.target.value); setAberto(true); }}
        onFocus={() => setAberto(true)}
        placeholder="Digite o tipo de ação, número ou nome do cliente"
        aria-invalid={invalido ? 'true' : undefined}
        aria-label="Processo"
      />
      {aberto && (
        <Opcoes>
          {opcoes.length === 0 && <li className="vazio">Nenhum processo encontrado.</li>}
          {opcoes.map((p) => (
            <li key={p._id}>
              <button type="button" onClick={() => { setProcesso(p); onChange(p._id); setAberto(false); }}>
                {p.titulo}
                <small>{[p.cliente?.nome, p.numeroCnj].filter(Boolean).join(' · ')}</small>
              </button>
            </li>
          ))}
        </Opcoes>
      )}
    </Caixa>
  );
}
