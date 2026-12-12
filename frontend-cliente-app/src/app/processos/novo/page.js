'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import FormularioProcesso from '@/components/processos/FormularioProcesso';
import { CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

function NovoProcesso() {
  const router = useRouter();
  const params = useSearchParams();
  const { usuario } = useAuth();
  const clienteInicial = params.get('cliente') || '';

  return (
    <Conteudo $largura="960px">
      <CabecalhoPagina
        titulo="Novo processo"
        voltar={clienteInicial ? { href: `/clientes/${clienteInicial}`, texto: 'Cliente' } : { href: '/processos', texto: 'Processos' }}
      />
      <FormularioProcesso
        clienteInicial={clienteInicial}
        usuarioAtual={usuario}
        textoBotao="Cadastrar processo"
        onCancelar={() => router.back()}
        onSalvar={async (dados) => {
          const processo = await api('/processos', { method: 'POST', body: dados });
          router.push(`/processos/${processo._id}`);
        }}
      />
    </Conteudo>
  );
}

export default function NovoProcessoPage() {
  return <Suspense><NovoProcesso /></Suspense>;
}
