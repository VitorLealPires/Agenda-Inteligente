'use client';

import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useAtrasado } from '@/lib/hooks';
import { formatarCpfCnpj } from '@/lib/formatos';

const Caixa = styled.div`
  position: relative;
`;

const Opcoes = styled.ul`
  position: absolute;
  z-index: 15;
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
  height: 2.5rem;
  padding: 0 0.5rem 0 0.75rem;
  border: 1px solid var(--input);
  border-radius: var(--radius);
  background: var(--secondary);
  font-size: 0.9rem;
  button { background: none; border: none; color: var(--foreground); cursor: pointer; display: flex; padding: 0.25rem; }
`;

// Campo para escolher um cliente digitando parte do nome, CPF ou telefone.
export default function SeletorCliente({ valor, onChange, invalido }) {
  const [cliente, setCliente] = useState(null);
  const [termo, setTermo] = useState('');
  const [opcoes, setOpcoes] = useState([]);
  const [aberto, setAberto] = useState(false);
  const termoAtrasado = useAtrasado(termo, 250);
  const caixa = useRef(null);

  // Carrega o nome quando já vem um id (edição ou ?cliente=).
  useEffect(() => {
    if (valor && cliente?._id !== valor) {
      api(`/clientes/${valor}`).then(setCliente).catch(() => setCliente(null));
    }
    if (!valor) setCliente(null);
  }, [valor]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!aberto) return;
    api('/clientes', { query: { busca: termoAtrasado, limite: 8, ordenar: termoAtrasado ? 'nome' : 'recentes' } })
      .then((r) => setOpcoes(r.itens))
      .catch(() => setOpcoes([]));
  }, [termoAtrasado, aberto]);

  useEffect(() => {
    const fechar = (e) => { if (caixa.current && !caixa.current.contains(e.target)) setAberto(false); };
    document.addEventListener('mousedown', fechar);
    return () => document.removeEventListener('mousedown', fechar);
  }, []);

  if (valor && cliente) {
    return (
      <Selecionado>
        <span>{cliente.nome}{cliente.cpfCnpj && ` — ${formatarCpfCnpj(cliente.cpfCnpj)}`}</span>
        <button type="button" onClick={() => { onChange(''); setTermo(''); }} aria-label="Trocar cliente"><X size={16} /></button>
      </Selecionado>
    );
  }

  return (
    <Caixa ref={caixa}>
      <Input
        value={termo}
        onChange={(e) => { setTermo(e.target.value); setAberto(true); }}
        onFocus={() => setAberto(true)}
        placeholder="Digite o nome, CPF ou telefone do cliente"
        aria-invalid={invalido ? 'true' : undefined}
        aria-label="Cliente"
      />
      {aberto && (
        <Opcoes>
          {opcoes.length === 0 && <li className="vazio">Nenhum cliente encontrado.</li>}
          {opcoes.map((c) => (
            <li key={c._id}>
              <button type="button" onClick={() => { setCliente(c); onChange(c._id); setAberto(false); }}>
                {c.nome}
                {c.cpfCnpj && <small>{formatarCpfCnpj(c.cpfCnpj)}</small>}
              </button>
            </li>
          ))}
        </Opcoes>
      )}
    </Caixa>
  );
}
