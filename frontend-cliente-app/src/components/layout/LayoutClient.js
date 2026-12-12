'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import styled from 'styled-components';
import { ThemeProvider } from '@/components/theme-provider';
import StyledComponentsRegistry from '@/lib/registry';
import GlobalStyle from '@/components/styles/global-style';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import { AuthProvider, useAuth } from '@/lib/auth';
import { Carregando } from '@/components/ui/feedback';

// Telas que não exigem login e não mostram o menu.
const ROTAS_PUBLICAS = ['/login', '/setup'];

const Principal = styled.main`
  min-height: 100vh;
  margin-left: var(--sidebar-width);
  @media (max-width: 768px) { margin-left: 0; }
`;

function AreaLogada({ children }) {
  const { usuario, carregando } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuAberto, setMenuAberto] = useState(false);

  useEffect(() => {
    if (!carregando && !usuario) {
      router.replace(`/login?voltar=${encodeURIComponent(pathname)}`);
    }
  }, [carregando, usuario, router, pathname]);

  // Fecha o menu do celular ao trocar de página.
  useEffect(() => { setMenuAberto(false); }, [pathname]);

  if (carregando || !usuario) return <Carregando />;

  return (
    <>
      <Sidebar aberto={menuAberto} onFechar={() => setMenuAberto(false)} />
      <Principal>
        <Header onAbrirMenu={() => setMenuAberto(true)} />
        {children}
      </Principal>
    </>
  );
}

function Conteudo({ children }) {
  const pathname = usePathname();
  const publica = ROTAS_PUBLICAS.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  return publica ? children : <AreaLogada>{children}</AreaLogada>;
}

export default function LayoutClient({ children }) {
  return (
    <StyledComponentsRegistry>
      <ThemeProvider>
        <GlobalStyle />
        <AuthProvider>
          <Conteudo>{children}</Conteudo>
        </AuthProvider>
      </ThemeProvider>
    </StyledComponentsRegistry>
  );
}
