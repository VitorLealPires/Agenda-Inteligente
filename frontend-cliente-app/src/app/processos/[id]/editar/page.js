'use client';

import { useParams, useRouter } from 'next/navigation';
import FormularioProcesso from '@/components/processos/FormularioProcesso';
import { Alerta, Carregando } from '@/components/ui/feedback';
import { CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';

export default function EditarProcessoPage() {
  const { id } = useParams();
  const router = useRouter();
  const { dados: processo, carregando, erro } = useCarregar(() => api(`/processos/${id}`), [id]);

  return (
    <Conteudo $largura="960px">
      <CabecalhoPagina titulo="Editar processo" voltar={{ href: `/processos/${id}`, texto: processo?.titulo || 'Processo' }} />
      <Alerta tipo="erro">{erro?.message}</Alerta>
      {carregando && <Carregando />}
      {processo && (
        <FormularioProcesso
          processo={processo}
          onCancelar={() => router.push(`/processos/${id}`)}
          onSalvar={async (dados) => {
            await api(`/processos/${id}`, { method: 'PUT', body: dados });
            router.push(`/processos/${id}`);
          }}
        />
      )}
    </Conteudo>
  );
}
