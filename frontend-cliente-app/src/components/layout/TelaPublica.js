'use client';

import styled from 'styled-components';

// Moldura das telas sem menu (login e instalação).
export const TelaPublica = styled.div`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem 1rem;
  background: var(--card-background);
`;

export const CartaoPublico = styled.div`
  width: 100%;
  max-width: ${({ $largura = '420px' }) => $largura};
  background: var(--background);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 2rem;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.06);

  h1 { font-size: 1.5rem; margin-bottom: 0.25rem; }
  > p { color: var(--texto-suave); margin-bottom: 1.5rem; font-size: 0.9rem; }
  @media (max-width: 480px) { padding: 1.5rem 1.25rem; }
`;
