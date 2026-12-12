'use client';

// Guarda quem está logado e o escritório. Use `useAuth()` em qualquer tela.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, apagarToken, lerToken, salvarToken } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [escritorio, setEscritorio] = useState(null);
  const [carregando, setCarregando] = useState(true);

  const carregarPerfil = useCallback(async () => {
    if (!lerToken()) {
      setUsuario(null);
      setEscritorio(null);
      setCarregando(false);
      return;
    }
    try {
      const perfil = await api('/auth/me', { semRedirecionar: true });
      setUsuario(perfil.usuario);
      setEscritorio(perfil.escritorio);
    } catch (err) {
      if (err.status === 401) apagarToken();
      setUsuario(null);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { carregarPerfil(); }, [carregarPerfil]);

  // Aceita a resposta de /auth/login ou /setup: { token, usuario, escritorio }.
  const iniciarSessao = useCallback((resposta) => {
    salvarToken(resposta.token);
    setUsuario(resposta.usuario);
    setEscritorio(resposta.escritorio);
  }, []);

  const entrar = useCallback(async (email, senha) => {
    const resposta = await api('/auth/login', { method: 'POST', body: { email, senha }, semRedirecionar: true });
    iniciarSessao(resposta);
    return resposta;
  }, [iniciarSessao]);

  const sair = useCallback(() => {
    apagarToken();
    setUsuario(null);
    setEscritorio(null);
    window.location.href = '/login';
  }, []);

  const valor = useMemo(() => ({
    usuario,
    escritorio,
    carregando,
    ehAdmin: usuario?.papel === 'admin',
    podeExcluir: ['admin', 'advogado'].includes(usuario?.papel),
    entrar,
    sair,
    iniciarSessao,
    setEscritorio,
    recarregar: carregarPerfil,
  }), [usuario, escritorio, carregando, entrar, sair, iniciarSessao, carregarPerfil]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}
