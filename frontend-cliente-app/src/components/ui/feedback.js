'use client';

import styled, { css, keyframes } from 'styled-components';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';

const CORES = {
  erro: { fundo: 'var(--erro-fundo)', texto: 'var(--erro)' },
  sucesso: { fundo: 'var(--sucesso-fundo)', texto: 'var(--sucesso)' },
  info: { fundo: 'var(--accent)', texto: 'var(--primary)' },
  aviso: { fundo: 'var(--aviso-fundo)', texto: 'var(--aviso)' },
};

const CaixaAlerta = styled.div`
  display: flex;
  gap: 0.625rem;
  align-items: flex-start;
  padding: 0.75rem 1rem;
  border-radius: var(--radius);
  margin-bottom: 1rem;
  font-size: 0.9rem;
  line-height: 1.4;
  background: ${({ $tipo }) => CORES[$tipo].fundo};
  color: ${({ $tipo }) => CORES[$tipo].texto};
  svg { flex-shrink: 0; margin-top: 1px; }
`;

const ICONES = { erro: AlertCircle, sucesso: CheckCircle2, info: Info, aviso: AlertCircle };

export function Alerta({ tipo = 'info', children }) {
  if (!children) return null;
  const Icone = ICONES[tipo];
  return (
    <CaixaAlerta $tipo={tipo} role={tipo === 'erro' ? 'alert' : 'status'}>
      <Icone size={18} />
      <div>{children}</div>
    </CaixaAlerta>
  );
}

const girar = keyframes`to { transform: rotate(360deg); }`;

export const Girando = styled(Loader2)`
  animation: ${girar} 0.8s linear infinite;
`;

const CaixaCarregando = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 3rem 1rem;
  opacity: 0.7;
`;

export function Carregando({ texto = 'Carregando...' }) {
  return (
    <CaixaCarregando>
      <Girando size={20} />
      {texto}
    </CaixaCarregando>
  );
}

const CaixaVazio = styled.div`
  text-align: center;
  padding: 2.5rem 1rem;
  color: var(--texto-suave);
  p + * { margin-top: 1rem; }
`;

export function Vazio({ children, acao }) {
  return (
    <CaixaVazio>
      <p>{children}</p>
      {acao}
    </CaixaVazio>
  );
}

const TONS = {
  neutro: css`background: var(--secondary); color: var(--foreground);`,
  azul: css`background: var(--accent); color: var(--primary);`,
  verde: css`background: var(--sucesso-fundo); color: var(--sucesso);`,
  amarelo: css`background: var(--aviso-fundo); color: var(--aviso);`,
  vermelho: css`background: var(--erro-fundo); color: var(--erro);`,
};

export const Etiqueta = styled.span`
  display: inline-block;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
  ${({ $tom = 'neutro' }) => TONS[$tom]}
`;

export const TOM_STATUS_PROCESSO = {
  pre_processual: 'amarelo',
  em_andamento: 'azul',
  suspenso: 'amarelo',
  arquivado: 'neutro',
  encerrado: 'neutro',
};

export const TOM_STATUS_CLIENTE = { prospecto: 'amarelo', ativo: 'verde', inativo: 'neutro' };

export const TOM_SITUACAO_PRAZO = {
  atrasado: 'vermelho', hoje: 'vermelho', proximo: 'amarelo', futuro: 'azul', cumprido: 'verde', cancelado: 'neutro',
};

export const TOM_SITUACAO_LANCAMENTO = { aberto: 'azul', atrasado: 'vermelho', pago: 'verde' };
