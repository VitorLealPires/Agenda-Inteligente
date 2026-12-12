'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import MinhaConta from '@/components/configuracoes/MinhaConta';
import DadosEscritorio from '@/components/configuracoes/DadosEscritorio';
import Usuarios from '@/components/configuracoes/Usuarios';
import Historico from '@/components/configuracoes/Historico';
import Feriados from '@/components/configuracoes/Feriados';
import { useAuth } from '@/lib/auth';

const Abas = styled.div`
  display: flex;
  gap: 0.25rem;
  border-bottom: 1px solid var(--border);
  margin-bottom: 1.25rem;
  overflow-x: auto;

  button {
    background: none;
    border: none;
    border-bottom: 2px solid transparent;
    padding: 0.6rem 1rem;
    font-size: 0.95rem;
    color: var(--texto-suave);
    cursor: pointer;
    white-space: nowrap;
    &[aria-selected='true'] { color: var(--primary); border-bottom-color: var(--primary); font-weight: 600; }
    &:hover { color: var(--foreground); }
  }
`;

export default function ConfiguracoesPage() {
  const { ehAdmin } = useAuth();
  const abas = [
    { id: 'conta', rotulo: 'Minha conta', componente: MinhaConta },
    { id: 'escritorio', rotulo: 'Escritório', componente: DadosEscritorio },
    { id: 'usuarios', rotulo: 'Usuários', componente: Usuarios },
    { id: 'feriados', rotulo: 'Feriados', componente: Feriados },
    ...(ehAdmin ? [{ id: 'historico', rotulo: 'Histórico', componente: Historico }] : []),
  ];
  const [aba, setAba] = useState('conta');
  const Atual = (abas.find((a) => a.id === aba) || abas[0]).componente;

  return (
    <Conteudo $largura="960px">
      <CabecalhoPagina titulo="Configurações" />
      <Abas role="tablist">
        {abas.map((a) => (
          <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} onClick={() => setAba(a.id)}>
            {a.rotulo}
          </button>
        ))}
      </Abas>
      <Atual />
    </Conteudo>
  );
}
