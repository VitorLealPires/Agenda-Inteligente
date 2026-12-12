'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import styled from 'styled-components';
import { Moon, Sun, Menu, Search } from 'lucide-react';
import { useTheme } from '@/components/theme-provider';

const Container = styled.header`
  height: var(--header-height);
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0 1.5rem;
  background-color: var(--background);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  z-index: 10;
  @media (max-width: 768px) { padding: 0 0.75rem; gap: 0.5rem; }
`;

const Busca = styled.form`
  position: relative;
  flex: 1;
  max-width: 480px;

  svg {
    position: absolute;
    left: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    opacity: 0.5;
    pointer-events: none;
  }

  input {
    width: 100%;
    height: 2.25rem;
    padding: 0 1rem 0 2.5rem;
    border-radius: var(--radius);
    border: 1px solid var(--input);
    background-color: var(--secondary);
    color: var(--foreground);
    font-size: 0.9rem;
    &:focus { outline: none; border-color: var(--ring); }
  }
`;

const BotaoIcone = styled.button`
  background: none;
  border: none;
  color: var(--foreground);
  cursor: pointer;
  width: 2.25rem;
  height: 2.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  flex-shrink: 0;
  &:hover { background-color: var(--secondary); }
`;

const BotaoMenu = styled(BotaoIcone)`
  @media (min-width: 769px) { display: none; }
`;

const Espaco = styled.div`
  flex: 1;
  @media (max-width: 768px) { display: none; }
`;

export default function Header({ onAbrirMenu }) {
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const [termo, setTermo] = useState('');

  const buscar = (e) => {
    e.preventDefault();
    if (termo.trim()) router.push(`/busca?q=${encodeURIComponent(termo.trim())}`);
  };

  return (
    <Container>
      <BotaoMenu type="button" onClick={onAbrirMenu} aria-label="Abrir menu">
        <Menu size={20} />
      </BotaoMenu>

      <Busca onSubmit={buscar} role="search">
        <Search size={18} />
        <input
          type="search"
          placeholder="Buscar cliente, CPF, telefone ou nº do processo"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          aria-label="Busca geral"
        />
      </Busca>

      <Espaco />

      <BotaoIcone type="button" onClick={toggleTheme} aria-label="Alternar tema claro/escuro">
        {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
      </BotaoIcone>
    </Container>
  );
}
