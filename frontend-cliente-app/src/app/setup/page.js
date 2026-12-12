'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Campo, Fieldset } from '@/components/ui/campo';
import { Alerta, Carregando, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import { TelaPublica, CartaoPublico } from '@/components/layout/TelaPublica';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { useFormulario } from '@/lib/hooks';
import { UFS } from '@/lib/formatos';

// Instalação inicial: cria o escritório e a conta do primeiro administrador.
export default function SetupPage() {
  const router = useRouter();
  const { iniciarSessao } = useAuth();
  const [status, setStatus] = useState(null);
  const [confirmacao, setConfirmacao] = useState('');
  const form = useFormulario({
    token: '',
    escritorio: { nome: '', uf: '', cidade: '' },
    admin: { nome: '', email: '', senha: '', oab: { numero: '', uf: '' } },
  });
  const { campo, erros } = form;

  useEffect(() => {
    api('/setup/status').then(setStatus).catch((e) => setStatus({ erro: e.message }));
  }, []);

  const enviar = (e) => {
    e.preventDefault();
    if (form.valores.admin.senha !== confirmacao) {
      form.setErroGeral('As senhas não conferem.');
      return;
    }
    form.enviar(async (valores) => {
      const resposta = await api('/setup', { method: 'POST', body: valores, semRedirecionar: true });
      iniciarSessao(resposta);
      router.replace('/dashboard');
    });
  };

  let conteudo;
  if (!status) {
    conteudo = <Carregando />;
  } else if (status.erro) {
    conteudo = <Alerta tipo="erro">{status.erro}</Alerta>;
  } else if (!status.necessario) {
    conteudo = (
      <Alerta tipo="info">
        O sistema já está instalado. <Link className="link" href="/login">Ir para o login</Link>.
      </Alerta>
    );
  } else if (!status.habilitado) {
    conteudo = (
      <Alerta tipo="aviso">
        A instalação está desabilitada. Configure a variável <strong>SETUP_TOKEN</strong> no servidor (Render) e recarregue esta página.
      </Alerta>
    );
  } else {
    conteudo = (
      <form onSubmit={enviar} noValidate>
        <Alerta tipo="erro">{form.erroGeral}</Alerta>

        <Campo rotulo="Código de instalação" erro={erros.token} dica="O mesmo valor da variável SETUP_TOKEN configurada no Render." obrigatorio>
          <Input type="password" {...campo('token')} autoComplete="off" />
        </Campo>

        <Fieldset>
          <legend>Escritório</legend>
          <Campo rotulo="Nome do escritório" erro={erros['escritorio.nome']} obrigatorio>
            <Input {...campo('escritorio.nome')} placeholder="Ex.: Silva & Souza Advocacia" />
          </Campo>
          <Grade $colunas={2}>
            <Campo rotulo="Cidade" erro={erros['escritorio.cidade']}>
              <Input {...campo('escritorio.cidade')} />
            </Campo>
            <Campo rotulo="UF" erro={erros['escritorio.uf']} dica="Usada para feriados na contagem de prazos.">
              <Select {...campo('escritorio.uf')}>
                <option value="">—</option>
                {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
              </Select>
            </Campo>
          </Grade>
        </Fieldset>

        <Fieldset>
          <legend>Sua conta (administrador)</legend>
          <Campo rotulo="Nome completo" erro={erros['admin.nome']} obrigatorio>
            <Input {...campo('admin.nome')} autoComplete="name" />
          </Campo>
          <Campo rotulo="E-mail (usado no login)" erro={erros['admin.email']} obrigatorio>
            <Input type="email" {...campo('admin.email')} autoComplete="email" />
          </Campo>
          <Grade $colunas={2}>
            <Campo rotulo="Nº da OAB" erro={erros['admin.oab.numero']}>
              <Input {...campo('admin.oab.numero')} />
            </Campo>
            <Campo rotulo="UF da OAB" erro={erros['admin.oab.uf']}>
              <Select {...campo('admin.oab.uf')}>
                <option value="">—</option>
                {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
              </Select>
            </Campo>
          </Grade>
          <Grade $colunas={2}>
            <Campo rotulo="Senha" erro={erros['admin.senha']} dica="Mínimo de 8 caracteres." obrigatorio>
              <Input type="password" {...campo('admin.senha')} autoComplete="new-password" />
            </Campo>
            <Campo rotulo="Confirme a senha" obrigatorio>
              <Input type="password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} autoComplete="new-password" />
            </Campo>
          </Grade>
        </Fieldset>

        <Button type="submit" fullWidth disabled={form.enviando}>
          {form.enviando ? <><Girando size={16} /> Instalando...</> : 'Concluir instalação'}
        </Button>
      </form>
    );
  }

  return (
    <TelaPublica>
      <CartaoPublico $largura="560px">
        <h1>Instalação inicial</h1>
        <p>Cadastre o escritório e a conta de administrador. Os outros usuários são criados depois, em Configurações.</p>
        {conteudo}
      </CartaoPublico>
    </TelaPublica>
  );
}
