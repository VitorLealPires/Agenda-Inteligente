'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { UserPlus, Pencil, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Campo, Caixa } from '@/components/ui/campo';
import {
  Alerta, Carregando, Etiqueta, Girando,
} from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import {
  Table, TableHeader, TableRow, TableHead, TableCell,
} from '@/components/ui/table';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCarregar, useFormulario } from '@/lib/hooks';
import { PAPEIS, UFS, formatarDataHora } from '@/lib/formatos';

const DESCRICAO_PAPEIS = {
  admin: 'Tudo, inclusive cadastrar usuários e alterar o escritório.',
  advogado: 'Clientes, processos e anotações; pode excluir registros.',
  assistente: 'Cadastra e consulta, mas não exclui (secretária, estagiário).',
};

const Acoes = styled.div`
  display: flex;
  gap: 0.25rem;
  justify-content: flex-end;
`;

function FormularioUsuario({ usuario, onPronto, onCancelar }) {
  const novo = !usuario;
  const form = useFormulario({
    nome: usuario?.nome || '',
    email: usuario?.email || '',
    papel: usuario?.papel || 'advogado',
    oab: { numero: usuario?.oab?.numero || '', uf: usuario?.oab?.uf || '' },
    telefone: usuario?.telefone || '',
    ativo: usuario?.ativo ?? true,
    senha: '',
  });
  const { campo, erros, valores } = form;

  const salvar = (e) => {
    e.preventDefault();
    form.enviar(async (v) => {
      if (novo) {
        const { ativo, ...dados } = v;
        await api('/usuarios', { method: 'POST', body: dados });
      } else {
        const { senha, ...dados } = v;
        await api(`/usuarios/${usuario._id}`, { method: 'PUT', body: dados });
      }
      onPronto(novo ? `Usuário ${v.nome} cadastrado. Passe o e-mail e a senha para a pessoa.` : 'Usuário atualizado.');
    });
  };

  return (
    <form onSubmit={salvar} noValidate>
      <Card style={{ marginBottom: '1rem' }}>
        <CardHeader><CardTitle>{novo ? 'Novo usuário' : `Editar ${usuario.nome}`}</CardTitle></CardHeader>
        <CardContent>
          <Alerta tipo="erro">{form.erroGeral}</Alerta>
          <Grade $colunas={2}>
            <Campo rotulo="Nome" erro={erros.nome} obrigatorio><Input {...campo('nome')} autoFocus /></Campo>
            <Campo rotulo="E-mail (login)" erro={erros.email} obrigatorio><Input type="email" {...campo('email')} /></Campo>
            <Campo rotulo="Papel" erro={erros.papel} dica={DESCRICAO_PAPEIS[valores.papel]}>
              <Select {...campo('papel')}>
                {Object.entries(PAPEIS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </Select>
            </Campo>
            <Campo rotulo="Telefone" erro={erros.telefone}><Input {...campo('telefone')} /></Campo>
            <Campo rotulo="Nº da OAB" erro={erros['oab.numero']}><Input {...campo('oab.numero')} /></Campo>
            <Campo rotulo="UF da OAB" erro={erros['oab.uf']}>
              <Select {...campo('oab.uf')}>
                <option value="">—</option>
                {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
              </Select>
            </Campo>
            {novo ? (
              <Campo rotulo="Senha provisória" erro={erros.senha} dica="Mínimo de 8 caracteres. A pessoa pode trocar depois." obrigatorio>
                <Input type="text" {...campo('senha')} autoComplete="off" />
              </Campo>
            ) : (
              <Campo rotulo="Acesso">
                <Caixa>
                  <input type="checkbox" checked={valores.ativo} onChange={(e) => form.set('ativo', e.target.checked)} />
                  Usuário ativo (desmarque para bloquear o acesso)
                </Caixa>
              </Campo>
            )}
          </Grade>
        </CardContent>
        <CardFooter>
          <Button type="button" variant="outline" onClick={onCancelar}>Cancelar</Button>
          <Button type="submit" disabled={form.enviando}>{form.enviando ? <Girando size={16} /> : 'Salvar'}</Button>
        </CardFooter>
      </Card>
    </form>
  );
}

export default function Usuarios() {
  const { ehAdmin, usuario: eu } = useAuth();
  const { dados: usuarios, carregando, erro, recarregar } = useCarregar(() => api('/usuarios'), []);
  const [editando, setEditando] = useState(null); // null | 'novo' | usuario
  const [mensagem, setMensagem] = useState('');
  const [erroAcao, setErroAcao] = useState('');

  const pronto = (texto) => {
    setEditando(null);
    setMensagem(texto);
    recarregar();
  };

  const redefinirSenha = async (u) => {
    const senha = window.prompt(`Nova senha provisória para ${u.nome} (mínimo 8 caracteres):`);
    if (!senha) return;
    setErroAcao('');
    try {
      await api(`/usuarios/${u._id}/senha`, { method: 'POST', body: { senha } });
      setMensagem(`Senha de ${u.nome} redefinida. Passe a nova senha para a pessoa.`);
    } catch (err) {
      setErroAcao(err.message);
    }
  };

  return (
    <>
      <Alerta tipo="sucesso">{mensagem}</Alerta>
      <Alerta tipo="erro">{erroAcao || erro?.message}</Alerta>

      {editando && (
        <FormularioUsuario
          key={editando === 'novo' ? 'novo' : editando._id}
          usuario={editando === 'novo' ? null : editando}
          onPronto={pronto}
          onCancelar={() => setEditando(null)}
        />
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Usuários do escritório</CardTitle>
            <CardDescription>Cada pessoa tem o próprio login. Nunca compartilhe senhas.</CardDescription>
          </div>
          {ehAdmin && !editando && (
            <Button size="sm" onClick={() => { setMensagem(''); setEditando('novo'); }}><UserPlus size={14} /> Novo usuário</Button>
          )}
        </CardHeader>
        {carregando && !usuarios ? <Carregando /> : (
          <div style={{ overflowX: 'auto' }}>
            <Table style={{ border: 'none' }}>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Último acesso</TableHead>
                  {ehAdmin && <TableHead />}
                </TableRow>
              </TableHeader>
              <tbody>
                {usuarios?.map((u) => (
                  <TableRow key={u._id} style={{ opacity: u.ativo ? 1 : 0.55 }}>
                    <TableCell>
                      {u.nome}{u._id === eu._id && ' (você)'}
                      {!u.ativo && <> <Etiqueta>Bloqueado</Etiqueta></>}
                    </TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>{PAPEIS[u.papel]}</TableCell>
                    <TableCell style={{ whiteSpace: 'nowrap' }}>{u.ultimoLoginEm ? formatarDataHora(u.ultimoLoginEm) : 'Nunca'}</TableCell>
                    {ehAdmin && (
                      <TableCell>
                        <Acoes>
                          <Button variant="ghost" size="sm" onClick={() => { setMensagem(''); setEditando(u); }} aria-label={`Editar ${u.nome}`}>
                            <Pencil size={14} />
                          </Button>
                          {u._id !== eu._id && (
                            <Button variant="ghost" size="sm" onClick={() => redefinirSenha(u)} aria-label={`Redefinir senha de ${u.nome}`} title="Redefinir senha">
                              <KeyRound size={14} />
                            </Button>
                          )}
                        </Acoes>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    </>
  );
}
