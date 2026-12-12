'use client';

import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Smartphone, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const Passos = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.75rem;
  font-size: 0.85rem;
  > div { border: 1px solid var(--border); border-radius: var(--radius); padding: 0.75rem 0.9rem; }
  strong { display: block; margin-bottom: 0.35rem; }
  ol { margin-left: 1.1rem; line-height: 1.6; }
`;

// Instala o sistema como um app (ícone na tela inicial, abre sem a barra do navegador).
export default function InstalarApp() {
  const [convite, setConvite] = useState(null);
  const [instalado, setInstalado] = useState(false);

  useEffect(() => {
    setInstalado(window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
    const guardar = (e) => { e.preventDefault(); setConvite(e); };
    const pronto = () => { setInstalado(true); setConvite(null); };
    window.addEventListener('beforeinstallprompt', guardar);
    window.addEventListener('appinstalled', pronto);
    return () => {
      window.removeEventListener('beforeinstallprompt', guardar);
      window.removeEventListener('appinstalled', pronto);
    };
  }, []);

  const instalar = async () => {
    convite.prompt();
    await convite.userChoice;
    setConvite(null);
  };

  return (
    <Card style={{ marginBottom: '1rem' }}>
      <CardHeader>
        <div>
          <CardTitle><Smartphone size={18} style={{ verticalAlign: '-3px' }} /> Instalar no celular</CardTitle>
          <CardDescription>
            {instalado
              ? 'O sistema já está instalado neste aparelho.'
              : 'Coloque o sistema na tela inicial do celular, como um aplicativo. Não precisa de loja de apps.'}
          </CardDescription>
        </div>
      </CardHeader>
      {!instalado && (
        <CardContent>
          {convite && (
            <Button onClick={instalar} style={{ marginBottom: '1rem' }}><Download size={16} /> Instalar agora</Button>
          )}
          <Passos>
            <div>
              <strong>Android (Chrome)</strong>
              <ol>
                <li>Abra o sistema no Chrome.</li>
                <li>Toque no menu <b>⋮</b> → &quot;Instalar app&quot; (ou &quot;Adicionar à tela inicial&quot;).</li>
              </ol>
            </div>
            <div>
              <strong>iPhone (Safari)</strong>
              <ol>
                <li>Abra o sistema no Safari.</li>
                <li>Toque em <b>Compartilhar</b> (quadrado com seta) → &quot;Adicionar à Tela de Início&quot;.</li>
              </ol>
            </div>
          </Passos>
        </CardContent>
      )}
    </Card>
  );
}
