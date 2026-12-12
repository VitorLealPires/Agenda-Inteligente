'use client';

import { useState } from 'react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alerta, Carregando, Vazio } from '@/components/ui/feedback';
import { Paginacao } from '@/components/ui/pagina';
import {
  Table, TableHeader, TableRow, TableHead, TableCell,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';
import { formatarDataHora } from '@/lib/formatos';

const ACOES = {
  criar: 'Cadastrou',
  atualizar: 'Alterou',
  excluir: 'Excluiu',
  login: 'Entrou no sistema',
  login_falhou: 'Tentativa de login falhou',
  logout_geral: 'Saiu de todos os aparelhos',
  senha: 'Senha',
  setup: 'Instalação do sistema',
};

const ENTIDADES = {
  Cliente: 'cliente', Processo: 'processo', Usuario: 'usuário', Escritorio: 'escritório', Anotacao: 'anotação',
};

function descrever(item) {
  const acao = ACOES[item.acao] || item.acao;
  if (['criar', 'atualizar', 'excluir'].includes(item.acao)) {
    const campos = item.acao === 'atualizar' && item.alteracoes ? Object.keys(item.alteracoes) : [];
    return `${acao} ${ENTIDADES[item.entidade] || item.entidade}${item.resumo ? ` "${item.resumo}"` : ''}${campos.length ? ` (${campos.join(', ')})` : ''}`;
  }
  return item.resumo ? `${acao}: ${item.resumo}` : acao;
}

// Histórico de quem fez o quê (só administradores).
export default function Historico() {
  const [pagina, setPagina] = useState(1);
  const { dados, carregando, erro } = useCarregar(() => api('/painel/auditoria', { query: { pagina } }), [pagina]);

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Histórico de alterações</CardTitle>
          <CardDescription>Registro de cadastros, alterações, exclusões e acessos (LGPD).</CardDescription>
        </div>
      </CardHeader>
      <Alerta tipo="erro">{erro?.message}</Alerta>
      {carregando && !dados ? <Carregando /> : dados?.itens.length === 0 ? <Vazio>Nada registrado ainda.</Vazio> : (
        <div style={{ overflowX: 'auto' }}>
          <Table style={{ border: 'none' }}>
            <TableHeader>
              <TableRow>
                <TableHead>Quando</TableHead>
                <TableHead>Quem</TableHead>
                <TableHead>O quê</TableHead>
              </TableRow>
            </TableHeader>
            <tbody>
              {dados?.itens.map((i) => (
                <TableRow key={i._id}>
                  <TableCell style={{ whiteSpace: 'nowrap' }}>{formatarDataHora(i.createdAt)}</TableCell>
                  <TableCell>{i.usuario?.nome || '—'}</TableCell>
                  <TableCell>{descrever(i)}</TableCell>
                </TableRow>
              ))}
            </tbody>
          </Table>
        </div>
      )}
      {dados && <Paginacao pagina={dados.pagina} limite={dados.limite} total={dados.total} onMudar={setPagina} />}
    </Card>
  );
}
