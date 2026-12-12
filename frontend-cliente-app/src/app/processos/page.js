'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import {
  Table, TableHeader, TableRow, TableHead, TableCell,
} from '@/components/ui/table';
import { Alerta, Carregando, Etiqueta, Vazio, TOM_STATUS_PROCESSO } from '@/components/ui/feedback';
import {
  Barra, CabecalhoPagina, Conteudo, LinkBotao, Paginacao,
} from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useAtrasado, useCarregar } from '@/lib/hooks';
import { AREAS, STATUS_PROCESSO, formatarDataHora } from '@/lib/formatos';

function ListaProcessos() {
  const router = useRouter();
  const params = useSearchParams();
  const { usuario } = useAuth();
  const [busca, setBusca] = useState(params.get('busca') || '');
  const [status, setStatus] = useState('');
  const [area, setArea] = useState('');
  const [meus, setMeus] = useState(false);
  const [pagina, setPagina] = useState(1);
  const buscaAtrasada = useAtrasado(busca);

  useEffect(() => { setPagina(1); }, [buscaAtrasada, status, area, meus]);

  const { dados, carregando, erro } = useCarregar(
    () => api('/processos', {
      query: { busca: buscaAtrasada, status, area, pagina, responsavel: meus ? usuario._id : '' },
    }),
    [buscaAtrasada, status, area, meus, pagina]
  );

  const filtrando = busca || status || area || meus;

  return (
    <Conteudo>
      <CabecalhoPagina
        titulo="Processos"
        subtitulo={dados ? `${dados.total} processo(s)` : undefined}
        acoes={<LinkBotao href="/processos/novo"><Plus size={16} /> Novo processo</LinkBotao>}
      />

      <Barra>
        <Input
          type="search"
          placeholder="Buscar por número, tipo de ação, parte contrária ou cliente"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar processos"
          autoFocus
        />
        <Select className="fixo" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrar por situação" style={{ width: 170 }}>
          <option value="">Todas as situações</option>
          {Object.entries(STATUS_PROCESSO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </Select>
        <Select className="fixo" value={area} onChange={(e) => setArea(e.target.value)} aria-label="Filtrar por área" style={{ width: 160 }}>
          <option value="">Todas as áreas</option>
          {Object.entries(AREAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </Select>
        <Select className="fixo" value={meus ? 'meus' : ''} onChange={(e) => setMeus(e.target.value === 'meus')} aria-label="Responsável" style={{ width: 160 }}>
          <option value="">Todos</option>
          <option value="meus">Só os meus</option>
        </Select>
      </Barra>

      <Alerta tipo="erro">{erro?.message}</Alerta>

      <Card>
        {carregando && !dados ? <Carregando /> : dados?.itens.length === 0 ? (
          <Vazio acao={!filtrando && <LinkBotao href="/processos/novo">Cadastrar o primeiro processo</LinkBotao>}>
            {filtrando ? 'Nenhum processo encontrado com esses filtros.' : 'Nenhum processo cadastrado ainda.'}
          </Vazio>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <Table style={{ border: 'none' }}>
              <TableHeader>
                <TableRow>
                  <TableHead>Ação</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Número</TableHead>
                  <TableHead>Área</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>Atualizado</TableHead>
                </TableRow>
              </TableHeader>
              <tbody>
                {dados?.itens.map((p) => (
                  <TableRow key={p._id} onClick={() => router.push(`/processos/${p._id}`)} style={{ cursor: 'pointer' }}>
                    <TableCell>
                      <Link href={`/processos/${p._id}`} className="link" onClick={(e) => e.stopPropagation()}>{p.titulo}</Link>
                      {p.parteContraria && <div style={{ fontSize: '0.8rem', color: 'var(--texto-suave)' }}>x {p.parteContraria}</div>}
                    </TableCell>
                    <TableCell>{p.cliente?.nome}</TableCell>
                    <TableCell style={{ whiteSpace: 'nowrap' }}>{p.numeroCnj || '—'}</TableCell>
                    <TableCell>{AREAS[p.area]}</TableCell>
                    <TableCell><Etiqueta $tom={TOM_STATUS_PROCESSO[p.status]}>{STATUS_PROCESSO[p.status]}</Etiqueta></TableCell>
                    <TableCell style={{ whiteSpace: 'nowrap' }}>{formatarDataHora(p.updatedAt)}</TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        )}
        {dados && <Paginacao pagina={dados.pagina} limite={dados.limite} total={dados.total} onMudar={setPagina} />}
      </Card>
    </Conteudo>
  );
}

export default function ProcessosPage() {
  return <Suspense><ListaProcessos /></Suspense>;
}
