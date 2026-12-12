'use client';

import { useEffect, useState } from 'react';
import { api } from './api';

// Lista de usuários do escritório (para escolher responsável, participante, recebedor).
// Guardada em memória durante a sessão para não buscar a cada formulário.
let cache = null;

export function useUsuarios() {
  const [usuarios, setUsuarios] = useState(cache || []);
  useEffect(() => {
    if (cache) return;
    api('/usuarios').then((lista) => { cache = lista; setUsuarios(lista); }).catch(() => {});
  }, []);
  return usuarios;
}

export const limparCacheUsuarios = () => { cache = null; };
