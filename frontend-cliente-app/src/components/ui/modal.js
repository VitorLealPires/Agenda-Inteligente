'use client';

import { useEffect, useRef } from 'react';
import styled from 'styled-components';
import { X } from 'lucide-react';

const Fundo = styled.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 4vh 1rem;
  overflow-y: auto;
  @media (max-width: 768px) { padding: 0; align-items: stretch; }
`;

const Janela = styled.div`
  background: var(--background);
  border-radius: var(--radius);
  border: 1px solid var(--border);
  width: 100%;
  max-width: ${({ $largura }) => $largura};
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
  @media (max-width: 768px) { border-radius: 0; max-width: none; min-height: 100%; }
`;

const Topo = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--border);
  h2 { font-size: 1.1rem; font-weight: 600; }
  button { background: none; border: none; color: var(--foreground); cursor: pointer; display: flex; padding: 0.25rem; }
`;

const Corpo = styled.div`
  padding: 1.25rem;
`;

export const RodapeModal = styled.div`
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding-top: 0.5rem;
`;

// Janela sobre a tela. Fecha com Esc, com o X ou clicando fora.
export function Modal({ titulo, aberto = true, onFechar, largura = '640px', children }) {
  const janela = useRef(null);

  useEffect(() => {
    if (!aberto) return undefined;
    const tecla = (e) => { if (e.key === 'Escape') onFechar(); };
    document.addEventListener('keydown', tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    janela.current?.querySelector('input, select, textarea, button:not([aria-label="Fechar"])')?.focus();
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.style.overflow = overflow;
    };
  }, [aberto, onFechar]);

  if (!aberto) return null;
  return (
    <Fundo onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <Janela ref={janela} $largura={largura} role="dialog" aria-modal="true" aria-label={titulo}>
        <Topo>
          <h2>{titulo}</h2>
          <button type="button" onClick={onFechar} aria-label="Fechar"><X size={20} /></button>
        </Topo>
        <Corpo>{children}</Corpo>
      </Janela>
    </Fundo>
  );
}
