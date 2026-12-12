'use client';

import { useParams, useRouter } from 'next/navigation';
import FormularioCliente from '@/components/clientes/FormularioCliente';
import { Alerta, Carregando } from '@/components/ui/feedback';
import { CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';

export default function EditarClientePage() {
  const { id } = useParams();
  const router = useRouter();
  const { dados: cliente, carregando, erro } = useCarregar(() => api(`/clientes/${id}`), [id]);

  return (
    <Conteudo $largura="960px">
      <CabecalhoPagina titulo="Editar cliente" voltar={{ href: `/clientes/${id}`, texto: cliente?.nome || 'Cliente' }} />
      <Alerta tipo="erro">{erro?.message}</Alerta>
      {carregando && <Carregando />}
      {cliente && (
        <FormularioCliente
          cliente={cliente}
          onCancelar={() => router.push(`/clientes/${id}`)}
          onSalvar={async (dados) => {
            await api(`/clientes/${id}`, { method: 'PUT', body: dados });
            router.push(`/clientes/${id}`);
          }}
        />
      )}
    </Conteudo>
  );
}
