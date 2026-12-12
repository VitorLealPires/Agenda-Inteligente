'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { UserPlus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import {
  Table, TableHeader, TableRow, TableHead, TableCell,
} from '@/components/ui/table';
import { Alerta, Carregando, Etiqueta, Vazio, TOM_STATUS_CLIENTE } from '@/components/ui/feedback';
import {
  Barra, CabecalhoPagina, Conteudo, LinkBotao, Paginacao,
} from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useAtrasado, useCarregar } from '@/lib/hooks';
import { STATUS_CLIENTE, formatarCpfCnpj, formatarTelefone } from '@/lib/formatos';

function ListaClientes() {
  const router = useRouter();
  const params = useSearchParams();
  const [busca, setBusca] = useState(params.get('busca') || '');
  const [status, setStatus] = useState(params.get('status') || '');
  const [ordenar, setOrdenar] = useState('nome');
  const [pagina, setPagina] = useState(1);
  const buscaAtrasada = useAtrasado(busca);

  useEffect(() => { setPagina(1); }, [buscaAtrasada, status, ordenar]);

  const { dados, carregando, erro } = useCarregar(
    () => api('/clientes', { query: { busca: buscaAtrasada, status, ordenar, pagina } }),
    [buscaAtrasada, status, ordenar, pagina]
  );

  return (
    <Conteudo>
      <CabecalhoPagina
        titulo="Clientes"
        subtitulo={dados ? `${dados.total} cliente(s)` : undefined}
        acoes={<LinkBotao href="/clientes/novo"><UserPlus size={16} /> Novo cliente</LinkBotao>}
      />

      <Barra>
        <Input
          type="search"
          placeholder="Buscar por nome, CPF/CNPJ ou telefone"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar clientes"
          autoFocus
        />
        <Select className="fixo" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filtrar por situação" style={{ width: 170 }}>
          <option value="">Todas as situações</option>
          {Object.entries(STATUS_CLIENTE).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </Select>
        <Select className="fixo" value={ordenar} onChange={(e) => setOrdenar(e.target.value)} aria-label="Ordenar" style={{ width: 170 }}>
          <option value="nome">Ordem alfabética</option>
          <option value="recentes">Mais recentes</option>
        </Select>
      </Barra>

      <Alerta tipo="erro">{erro?.message}</Alerta>

      <Card>
        {carregando && !dados ? <Carregando /> : dados?.itens.length === 0 ? (
          <Vazio acao={!busca && !status && <LinkBotao href="/clientes/novo">Cadastrar o primeiro cliente</LinkBotao>}>
            {busca || status ? 'Nenhum cliente encontrado com esses filtros.' : 'Nenhum cliente cadastrado ainda.'}
          </Vazio>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <Table style={{ border: 'none' }}>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>CPF/CNPJ</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Processos</TableHead>
                  <TableHead>Situação</TableHead>
                </TableRow>
              </TableHeader>
              <tbody>
                {dados?.itens.map((c) => (
                  <TableRow key={c._id} onClick={() => router.push(`/clientes/${c._id}`)} style={{ cursor: 'pointer' }}>
                    <TableCell><Link href={`/clientes/${c._id}`} className="link" onClick={(e) => e.stopPropagation()}>{c.nome}</Link></TableCell>
                    <TableCell>{formatarCpfCnpj(c.cpfCnpj) || '—'}</TableCell>
                    <TableCell>{c.telefones?.[0] ? formatarTelefone(c.telefones[0].numero) : '—'}</TableCell>
                    <TableCell>{c.totalProcessos}</TableCell>
                    <TableCell><Etiqueta $tom={TOM_STATUS_CLIENTE[c.status]}>{STATUS_CLIENTE[c.status]}</Etiqueta></TableCell>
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

export default function ClientesPage() {
  return <Suspense><ListaClientes /></Suspense>;
}
