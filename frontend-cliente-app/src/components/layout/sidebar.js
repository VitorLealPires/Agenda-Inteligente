'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styled from 'styled-components';
import {
  LayoutDashboard, Users, Scale, Settings, LogOut, X, CalendarDays, AlarmClock, Wallet, FileText,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { PAPEIS } from '@/lib/formatos';

const Fundo = styled.div`
  display: none;
  @media (max-width: 768px) {
    display: ${({ $aberto }) => ($aberto ? 'block' : 'none')};
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 25;
  }
`;

const Container = styled.aside`
  width: var(--sidebar-width);
  height: 100vh;
  background-color: var(--card-background);
  border-right: 1px solid var(--border);
  position: fixed;
  left: 0;
  top: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  transition: transform 0.25s ease;

  @media (max-width: 768px) {
    transform: translateX(${({ $aberto }) => ($aberto ? '0' : '-100%')});
    box-shadow: ${({ $aberto }) => ($aberto ? '0 0 24px rgba(0,0,0,0.25)' : 'none')};
  }
`;

const Logo = styled.div`
  min-height: var(--header-height);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--border);
  font-weight: 700;
  font-size: 1.05rem;
  line-height: 1.2;
  color: var(--primary);

  button {
    display: none;
    background: none;
    border: none;
    color: var(--foreground);
    cursor: pointer;
    @media (max-width: 768px) { display: flex; }
  }
`;

const Menu = styled.nav`
  padding: 1rem 0;
  flex: 1;
  overflow-y: auto;
`;

const ItemMenu = styled(Link)`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.7rem 1.25rem;
  margin-bottom: 0.125rem;
  font-size: 0.95rem;
  color: ${({ $ativo }) => ($ativo ? 'var(--primary)' : 'var(--foreground)')};
  background-color: ${({ $ativo }) => ($ativo ? 'var(--accent)' : 'transparent')};
  border-left: 3px solid ${({ $ativo }) => ($ativo ? 'var(--primary)' : 'transparent')};
  font-weight: ${({ $ativo }) => ($ativo ? 600 : 400)};
  &:hover { background-color: var(--accent); }
`;

const Rodape = styled.div`
  border-top: 1px solid var(--border);
  padding: 0.75rem 0;
`;

const Perfil = styled.div`
  padding: 0.5rem 1.25rem 0.75rem;
  font-size: 0.85rem;
  strong { display: block; }
  span { color: var(--texto-suave); font-size: 0.8rem; }
`;

const BotaoSair = styled.button`
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.7rem 1.25rem;
  background: none;
  border: none;
  color: var(--foreground);
  font-size: 0.95rem;
  cursor: pointer;
  &:hover { color: var(--erro); }
`;

const ITENS = [
  { icone: LayoutDashboard, rotulo: 'Painel', href: '/dashboard' },
  { icone: AlarmClock, rotulo: 'Prazos', href: '/prazos' },
  { icone: CalendarDays, rotulo: 'Agenda', href: '/agenda' },
  { icone: Users, rotulo: 'Clientes', href: '/clientes' },
  { icone: Scale, rotulo: 'Processos', href: '/processos' },
  { icone: Wallet, rotulo: 'Financeiro', href: '/financeiro' },
  { icone: FileText, rotulo: 'Documentos', href: '/documentos' },
];

export default function Sidebar({ aberto, onFechar }) {
  const pathname = usePathname();
  const { usuario, escritorio, sair } = useAuth();
  const ativo = (href) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <Fundo $aberto={aberto} onClick={onFechar} />
      <Container $aberto={aberto} aria-label="Menu principal">
        <Logo>
          <span>{escritorio?.nome || 'Agenda Inteligente'}</span>
          <button type="button" onClick={onFechar} aria-label="Fechar menu">
            <X size={20} />
          </button>
        </Logo>

        <Menu>
          {ITENS.map(({ icone: Icone, rotulo, href }) => (
            <ItemMenu key={href} href={href} $ativo={ativo(href)}>
              <Icone size={20} />
              {rotulo}
            </ItemMenu>
          ))}
        </Menu>

        <Rodape>
          <Perfil>
            <strong>{usuario?.nome}</strong>
            <span>{PAPEIS[usuario?.papel]}</span>
          </Perfil>
          <ItemMenu href="/configuracoes" $ativo={ativo('/configuracoes')}>
            <Settings size={20} />
            Configurações
          </ItemMenu>
          <BotaoSair type="button" onClick={sair}>
            <LogOut size={20} />
            Sair
          </BotaoSair>
        </Rodape>
      </Container>
    </>
  );
}
