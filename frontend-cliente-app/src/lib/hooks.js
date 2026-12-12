'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Carrega dados ao abrir a tela e quando as dependências mudam.
// const { dados, carregando, erro, recarregar } = useCarregar(() => api('/clientes'), []);
export function useCarregar(funcao, deps = []) {
  const [estado, setEstado] = useState({ dados: null, carregando: true, erro: null });
  const atual = useRef(0);

  const recarregar = useCallback(async () => {
    const id = ++atual.current;
    setEstado((e) => ({ ...e, carregando: true, erro: null }));
    try {
      const dados = await funcao();
      if (id === atual.current) setEstado({ dados, carregando: false, erro: null });
    } catch (erro) {
      if (id === atual.current) setEstado((e) => ({ ...e, carregando: false, erro }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => { recarregar(); }, [recarregar]);

  return { ...estado, recarregar, setDados: (dados) => setEstado((e) => ({ ...e, dados })) };
}

// Lê/escreve valores aninhados: ler(obj, 'endereco.cidade')
export function ler(obj, caminho) {
  return caminho.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

function escrever(obj, caminho, valor) {
  const [k, ...resto] = caminho.split('.');
  const copia = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  copia[k] = resto.length ? escrever(copia[k], resto.join('.'), valor) : valor;
  return copia;
}

// Estado de formulário com erros por campo vindos do backend.
export function useFormulario(inicial) {
  const [valores, setValores] = useState(inicial);
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState('');
  const [enviando, setEnviando] = useState(false);

  const set = useCallback((caminho, valor) => {
    setValores((v) => escrever(v, caminho, valor));
    setErros((e) => {
      if (!e[caminho]) return e;
      const { [caminho]: _, ...resto } = e;
      return resto;
    });
  }, []);

  // Props prontas para <Input {...campo('nome')} />
  const campo = (caminho) => ({
    name: caminho,
    value: ler(valores, caminho) ?? '',
    onChange: (e) => set(caminho, e.target.type === 'checkbox' ? e.target.checked : e.target.value),
    'aria-invalid': erros[caminho] ? 'true' : undefined,
  });

  // Executa o envio mostrando erros por campo ou geral.
  const enviar = async (acao) => {
    setEnviando(true);
    setErros({});
    setErroGeral('');
    try {
      return await acao(valores);
    } catch (err) {
      setErros(err.porCampo || {});
      setErroGeral(err.message || 'Erro ao salvar.');
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      return undefined;
    } finally {
      setEnviando(false);
    }
  };

  return { valores, setValores, set, campo, erros, erroGeral, setErroGeral, enviando, enviar };
}

// Atrasa a atualização de um valor (para busca enquanto digita).
export function useAtrasado(valor, ms = 350) {
  const [atrasado, setAtrasado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setAtrasado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return atrasado;
}
