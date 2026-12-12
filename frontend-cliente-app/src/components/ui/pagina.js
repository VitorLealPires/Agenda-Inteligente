'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { ChevronLeft, ChevronRight, ArrowLeft } from 'lucide-react';
import { Button } from './button';

const Cabecalho = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;

  h1 { font-size: 1.5rem; font-weight: 700; }
  p { color: var(--texto-suave); margin-top: 0.25rem; font-size: 0.9rem; }
`;

const Acoes = styled.div`
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
`;

const Voltar = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.85rem;
  color: var(--texto-suave);
  margin-bottom: 0.5rem;
  &:hover { color: var(--primary); }
`;

export function CabecalhoPagina({ titulo, subtitulo, acoes, voltar }) {
  return (
    <>
      {voltar && (
        <Voltar href={voltar.href}>
          <ArrowLeft size={14} /> {voltar.texto || 'Voltar'}
        </Voltar>
      )}
      <Cabecalho>
        <div>
          <h1>{titulo}</h1>
          {subtitulo && <p>{subtitulo}</p>}
        </div>
        {acoes && <Acoes>{acoes}</Acoes>}
      </Cabecalho>
    </>
  );
}

export const Conteudo = styled.div`
  max-width: ${({ $largura = '1200px' }) => $largura};
  margin: 0 auto;
  padding: 1.5rem;
  @media (max-width: 768px) { padding: 1rem 0.75rem; }
`;

// Grade de campos: 1 coluna no celular, N no computador.
export const Grade = styled.div`
  display: grid;
  gap: 0 1rem;
  grid-template-columns: repeat(${({ $colunas = 2 }) => $colunas}, minmax(0, 1fr));
  > .largura-total { grid-column: 1 / -1; }
  > .largura-total-2 { grid-column: span 2; }
  @media (max-width: 768px) {
    grid-template-columns: 1fr;
    > .largura-total-2 { grid-column: auto; }
  }
`;

export const Barra = styled.div`
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 1rem;
  > * { flex: 1 1 180px; }
  > .fixo { flex: 0 0 auto; }
`;

const CaixaPaginacao = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  font-size: 0.85rem;
  color: var(--texto-suave);
`;

export function Paginacao({ pagina, limite, total, onMudar }) {
  const paginas = Math.max(1, Math.ceil(total / limite));
  if (total <= limite) return null;
  return (
    <CaixaPaginacao>
      <span>
        {total} resultado(s) · página {pagina} de {paginas}
      </span>
      <Acoes>
        <Button variant="outline" size="sm" disabled={pagina <= 1} onClick={() => onMudar(pagina - 1)} aria-label="Página anterior">
          <ChevronLeft size={16} />
        </Button>
        <Button variant="outline" size="sm" disabled={pagina >= paginas} onClick={() => onMudar(pagina + 1)} aria-label="Próxima página">
          <ChevronRight size={16} />
        </Button>
      </Acoes>
    </CaixaPaginacao>
  );
}

// Lista de "rótulo: valor" para telas de detalhe.
export const Detalhes = styled.dl`
  display: grid;
  grid-template-columns: repeat(${({ $colunas = 2 }) => $colunas}, minmax(0, 1fr));
  gap: 1rem 1.5rem;
  @media (max-width: 768px) { grid-template-columns: 1fr; }

  dt { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texto-suave); }
  dd { margin-top: 0.125rem; font-size: 0.95rem; word-break: break-word; white-space: pre-line; }
  .largura-total { grid-column: 1 / -1; }
`;

export function Item({ rotulo, children, larguraTotal }) {
  return (
    <div className={larguraTotal ? 'largura-total' : undefined}>
      <dt>{rotulo}</dt>
      <dd>{children || children === 0 ? children : '—'}</dd>
    </div>
  );
}

export const LinkBotao = styled(Link)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  height: ${({ $tamanho }) => ($tamanho === 'sm' ? '2rem' : '2.5rem')};
  padding: 0 ${({ $tamanho }) => ($tamanho === 'sm' ? '0.75rem' : '1rem')};
  border-radius: var(--radius);
  font-size: 0.875rem;
  font-weight: 500;
  white-space: nowrap;
  border: 1px solid ${({ $variante }) => ($variante === 'outline' ? 'var(--border)' : 'transparent')};
  background: ${({ $variante }) => ($variante === 'outline' ? 'transparent' : 'var(--primary)')};
  color: ${({ $variante }) => ($variante === 'outline' ? 'var(--foreground)' : 'var(--primary-foreground)')};
  transition: opacity 0.2s, background 0.2s;
  &:hover { opacity: 0.9; background: ${({ $variante }) => ($variante === 'outline' ? 'var(--secondary)' : 'var(--primary)')}; }
`;
