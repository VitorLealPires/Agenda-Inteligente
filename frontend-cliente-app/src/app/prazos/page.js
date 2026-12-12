'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Alerta, Carregando, Vazio } from '@/components/ui/feedback';
import { Barra, CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import FormularioPrazo from '@/components/prazos/FormularioPrazo';
import ListaPrazos from '@/components/prazos/ListaPrazos';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCarregar } from '@/lib/hooks';
import { useUsuarios } from '@/lib/usuarios';
import { diaIso, diasEntre, hojeIso } from '@/lib/formatos';

const GRUPOS = [
  { id: 'vencidos', titulo: 'Vencidos', teste: (n) => n < 0 },
  { id: 'hoje', titulo: 'Vencem hoje', teste: (n) => n === 0 },
  { id: 'semana', titulo: 'Próximos 7 dias', teste: (n) => n > 0 && n <= 7 },
  { id: 'depois', titulo: 'Mais adiante', teste: (n) => n > 7 },
];

export default function PrazosPage() {
  const { usuario } = useAuth();
  const usuarios = useUsuarios();
  const [status, setStatus] = useState('pendente');
  const [responsavel, setResponsavel] = useState(usuario.papel === 'assistente' ? '' : usuario._id);
  const [editando, setEditando] = useState(null); // null | {} (novo) | prazo

  const { dados, carregando, erro, recarregar } = useCarregar(
    () => api('/prazos', { query: { status, responsavel, limite: 500 } }),
    [status, responsavel]
  );

  const hoje = hojeIso();
  const prazos = dados?.itens || [];
  const grupos = status === 'pendente'
    ? GRUPOS.map((g) => ({ ...g, itens: prazos.filter((p) => g.teste(diasEntre(hoje, diaIso(p.dataFim)))) })).filter((g) => g.itens.length)
    : [{ id: 'todos', titulo: status === 'cumprido' ? 'Cumpridos' : 'Todos os prazos', itens: [...prazos].reverse() }];

  const aoSalvar = () => { setEditando(null); recarregar(); };

  return (
    <Conteudo $largura="1000px">
      <CabecalhoPagina
        titulo="Prazos"
        subtitulo="Contagem em dias úteis com feriados e recesso forense"
        acoes={<Button onClick={() => setEditando({})}><Plus size={16} /> Novo prazo</Button>}
      />

      <Barra>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Situação">
          <option value="pendente">Pendentes</option>
          <option value="cumprido">Cumpridos</option>
          <option value="cancelado">Cancelados</option>
          <option value="todos">Todos</option>
        </Select>
        <Select value={responsavel} onChange={(e) => setResponsavel(e.target.value)} aria-label="Responsável">
          <option value="">Todos os responsáveis</option>
          {usuarios.filter((u) => u.ativo).map((u) => (
            <option key={u._id} value={u._id}>{u._id === usuario._id ? `Meus prazos (${u.nome})` : u.nome}</option>
          ))}
        </Select>
      </Barra>

      <Alerta tipo="erro">{erro?.message}</Alerta>
      {carregando && !dados && <Carregando />}

      {dados && prazos.length === 0 && (
        <Card>
          <CardContent>
            <Vazio acao={<Button onClick={() => setEditando({})}><Plus size={16} /> Cadastrar prazo</Button>}>
              {status === 'pendente' ? 'Nenhum prazo pendente. 🎉' : 'Nenhum prazo encontrado.'}
            </Vazio>
          </CardContent>
        </Card>
      )}

      {grupos.map((g) => (
        <Card key={g.id} style={{ marginBottom: '1rem' }}>
          <CardHeader><CardTitle>{g.titulo} ({g.itens.length})</CardTitle></CardHeader>
          <CardContent style={{ paddingTop: '0.25rem', paddingBottom: '0.25rem' }}>
            <ListaPrazos prazos={g.itens} onEditar={setEditando} onAlterado={recarregar} />
          </CardContent>
        </Card>
      ))}

      {editando && (
        <FormularioPrazo prazo={editando._id ? editando : null} onFechar={() => setEditando(null)} onSalvo={aoSalvar} />
      )}
    </Conteudo>
  );
}
