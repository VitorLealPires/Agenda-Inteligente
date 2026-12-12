'use client';

import { useRouter } from 'next/navigation';
import FormularioCliente from '@/components/clientes/FormularioCliente';
import { CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import { api } from '@/lib/api';

export default function NovoClientePage() {
  const router = useRouter();
  return (
    <Conteudo $largura="960px">
      <CabecalhoPagina titulo="Novo cliente" voltar={{ href: '/clientes', texto: 'Clientes' }} />
      <FormularioCliente
        textoBotao="Cadastrar cliente"
        onCancelar={() => router.back()}
        onSalvar={async (dados) => {
          const cliente = await api('/clientes', { method: 'POST', body: dados });
          router.push(`/clientes/${cliente._id}`);
        }}
      />
    </Conteudo>
  );
}
