'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import styled from 'styled-components';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Alerta, Carregando, Etiqueta, Vazio, TOM_STATUS_PROCESSO,
} from '@/components/ui/feedback';
import { CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';
import { STATUS_PROCESSO, formatarCpfCnpj, formatarTelefone } from '@/lib/formatos';

const Lista = styled.ul`
  list-style: none;
  li { padding: 0.7rem 0; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; gap: 0.5rem; align-items: center; }
  li:last-child { border-bottom: none; }
  .sub { font-size: 0.8rem; color: var(--texto-suave); }
`;

const Colunas = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 1rem;
`;

function Resultados() {
  const q = useSearchParams().get('q') || '';
  const { dados, carregando, erro } = useCarregar(async () => {
    const [clientes, processos] = await Promise.all([
      api('/clientes', { query: { busca: q, limite: 20 } }),
      api('/processos', { query: { busca: q, limite: 20 } }),
    ]);
    return { clientes, processos };
  }, [q]);

  return (
    <Conteudo>
      <CabecalhoPagina titulo="Resultados da busca" subtitulo={`“${q}”`} />
      <Alerta tipo="erro">{erro?.message}</Alerta>
      {carregando && <Carregando />}
      {dados && !carregando && (
        <Colunas>
          <Card>
            <CardHeader><CardTitle>Clientes ({dados.clientes.total})</CardTitle></CardHeader>
            <CardContent>
              {dados.clientes.itens.length === 0 ? <Vazio>Nenhum cliente encontrado.</Vazio> : (
                <Lista>
                  {dados.clientes.itens.map((c) => (
                    <li key={c._id}>
                      <div>
                        <Link className="link" href={`/clientes/${c._id}`}>{c.nome}</Link>
                        <div className="sub">
                          {[formatarCpfCnpj(c.cpfCnpj), c.telefones?.[0] && formatarTelefone(c.telefones[0].numero)].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <span className="sub">{c.totalProcessos} processo(s)</span>
                    </li>
                  ))}
                </Lista>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Processos ({dados.processos.total})</CardTitle></CardHeader>
            <CardContent>
              {dados.processos.itens.length === 0 ? <Vazio>Nenhum processo encontrado.</Vazio> : (
                <Lista>
                  {dados.processos.itens.map((p) => (
                    <li key={p._id}>
                      <div>
                        <Link className="link" href={`/processos/${p._id}`}>{p.titulo}</Link>
                        <div className="sub">{[p.cliente?.nome, p.numeroCnj].filter(Boolean).join(' · ')}</div>
                      </div>
                      <Etiqueta $tom={TOM_STATUS_PROCESSO[p.status]}>{STATUS_PROCESSO[p.status]}</Etiqueta>
                    </li>
                  ))}
                </Lista>
              )}
            </CardContent>
          </Card>
        </Colunas>
      )}
    </Conteudo>
  );
}

export default function BuscaPage() {
  return <Suspense><Resultados /></Suspense>;
}
