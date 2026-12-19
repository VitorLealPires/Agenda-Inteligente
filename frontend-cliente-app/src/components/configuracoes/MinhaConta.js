'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Campo } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Detalhes, Item } from '@/components/ui/pagina';
import { api, salvarToken } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFormulario } from '@/lib/hooks';
import { PAPEIS } from '@/lib/formatos';
import DadosRecebimento from './DadosRecebimento';
import AgendaNoCelular from './AgendaNoCelular';
import AvisosEmail from './AvisosEmail';
import InstalarApp from './InstalarApp';

export default function MinhaConta() {
  const { usuario, sair } = useAuth();
  const form = useFormulario({ senhaAtual: '', novaSenha: '' });
  const [confirmacao, setConfirmacao] = useState('');
  const [sucesso, setSucesso] = useState('');

  const trocarSenha = (e) => {
    e.preventDefault();
    setSucesso('');
    if (form.valores.novaSenha !== confirmacao) {
      form.setErroGeral('A confirmação não confere com a nova senha.');
      return;
    }
    form.enviar(async (v) => {
      const { token } = await api('/auth/trocar-senha', { method: 'POST', body: v });
      salvarToken(token);
      form.setValores({ senhaAtual: '', novaSenha: '' });
      setConfirmacao('');
      setSucesso('Senha alterada. Os outros aparelhos foram desconectados.');
    });
  };

  const sairDeTodos = async () => {
    if (!window.confirm('Sair de todos os aparelhos, inclusive este?')) return;
    await api('/auth/sair-de-todos', { method: 'POST' });
    sair();
  };

  return (
    <>
      <Card style={{ marginBottom: '1rem' }}>
        <CardHeader><CardTitle>Meus dados</CardTitle></CardHeader>
        <CardContent>
          <Detalhes>
            <Item rotulo="Nome">{usuario.nome}</Item>
            <Item rotulo="E-mail">{usuario.email}</Item>
            <Item rotulo="Papel">{PAPEIS[usuario.papel]}</Item>
            <Item rotulo="OAB">{usuario.oab?.numero && `${usuario.oab.numero}/${usuario.oab.uf || ''}`}</Item>
          </Detalhes>
        </CardContent>
      </Card>

      {usuario.papel !== 'assistente' && <DadosRecebimento />}
      <AvisosEmail />
      <AgendaNoCelular />
      <InstalarApp />

      <form onSubmit={trocarSenha} noValidate>
        <Card style={{ marginBottom: '1rem' }}>
          <CardHeader>
            <div>
              <CardTitle>Trocar senha</CardTitle>
              <CardDescription>Ao trocar, você continua conectado aqui e sai dos outros aparelhos.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Alerta tipo="erro">{form.erroGeral}</Alerta>
            <Alerta tipo="sucesso">{sucesso}</Alerta>
            <Campo rotulo="Senha atual" erro={form.erros.senhaAtual}>
              <Input type="password" autoComplete="current-password" {...form.campo('senhaAtual')} />
            </Campo>
            <Campo rotulo="Nova senha" erro={form.erros.novaSenha} dica="Mínimo de 8 caracteres.">
              <Input type="password" autoComplete="new-password" {...form.campo('novaSenha')} />
            </Campo>
            <Campo rotulo="Confirme a nova senha">
              <Input type="password" autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />
            </Campo>
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={form.enviando}>{form.enviando ? <Girando size={16} /> : 'Trocar senha'}</Button>
          </CardFooter>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Sair de todos os aparelhos</CardTitle>
            <CardDescription>Use se perdeu o celular ou entrou num computador que não é seu.</CardDescription>
          </div>
          <Button variant="outline" onClick={sairDeTodos}>Sair de todos</Button>
        </CardHeader>
      </Card>
    </>
  );
}
