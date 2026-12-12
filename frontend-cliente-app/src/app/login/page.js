'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Campo } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { TelaPublica, CartaoPublico } from '@/components/layout/TelaPublica';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';

function FormularioLogin() {
  const { entrar, usuario } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [precisaInstalar, setPrecisaInstalar] = useState(false);

  // Só aceita voltar para páginas internas (evita redirecionar para outro site).
  const voltar = params.get('voltar');
  const destino = voltar && voltar.startsWith('/') && !voltar.startsWith('//') && voltar !== '/login' ? voltar : '/dashboard';

  useEffect(() => {
    if (usuario) router.replace(destino);
  }, [usuario, router, destino]);

  useEffect(() => {
    api('/setup/status').then((s) => setPrecisaInstalar(s.necessario)).catch(() => {});
  }, []);

  const enviar = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await entrar(email, senha);
      router.replace(destino);
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <CartaoPublico>
      <h1>Entrar</h1>
      <p>Agenda Inteligente — escritório de advocacia</p>

      {params.get('expirou') && !erro && <Alerta tipo="aviso">Sua sessão expirou. Entre novamente.</Alerta>}
      {precisaInstalar && (
        <Alerta tipo="info">
          O sistema ainda não foi configurado. <Link className="link" href="/setup">Fazer a instalação inicial</Link>.
        </Alerta>
      )}
      <Alerta tipo="erro">{erro}</Alerta>

      <form onSubmit={enviar}>
        <Campo rotulo="E-mail" htmlFor="email">
          <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </Campo>
        <Campo rotulo="Senha" htmlFor="senha">
          <Input id="senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </Campo>
        <Button type="submit" fullWidth disabled={enviando}>
          {enviando ? <><Girando size={16} /> Entrando...</> : 'Entrar'}
        </Button>
      </form>
    </CartaoPublico>
  );
}

export default function LoginPage() {
  return (
    <TelaPublica>
      <Suspense>
        <FormularioLogin />
      </Suspense>
    </TelaPublica>
  );
}
