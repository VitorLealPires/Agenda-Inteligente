'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Campo } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFormulario } from '@/lib/hooks';
import { UFS, formatarCpfCnpj, mascaraCpfCnpj } from '@/lib/formatos';

export default function DadosEscritorio() {
  const { escritorio, setEscritorio, ehAdmin } = useAuth();
  const [sucesso, setSucesso] = useState('');
  const form = useFormulario({
    nome: escritorio?.nome || '',
    cnpj: formatarCpfCnpj(escritorio?.cnpj) || '',
    email: escritorio?.email || '',
    telefone: escritorio?.telefone || '',
    cidade: escritorio?.cidade || '',
    uf: escritorio?.uf || '',
  });
  const { campo, erros } = form;

  const salvar = (e) => {
    e.preventDefault();
    setSucesso('');
    form.enviar(async (v) => {
      const atualizado = await api('/escritorio', { method: 'PUT', body: v });
      setEscritorio(atualizado);
      setSucesso('Dados do escritório salvos.');
    });
  };

  return (
    <form onSubmit={salvar} noValidate>
      <Card>
        <CardHeader><CardTitle>Dados do escritório</CardTitle></CardHeader>
        <CardContent>
          {!ehAdmin && <Alerta tipo="info">Só administradores podem alterar estes dados.</Alerta>}
          <Alerta tipo="erro">{form.erroGeral}</Alerta>
          <Alerta tipo="sucesso">{sucesso}</Alerta>
          <fieldset disabled={!ehAdmin} style={{ border: 'none' }}>
            <Campo rotulo="Nome" erro={erros.nome} obrigatorio><Input {...campo('nome')} /></Campo>
            <Grade $colunas={2}>
              <Campo rotulo="CNPJ" erro={erros.cnpj}>
                <Input {...campo('cnpj')} onChange={(e) => form.set('cnpj', mascaraCpfCnpj(e.target.value, 'PJ'))} inputMode="numeric" />
              </Campo>
              <Campo rotulo="Telefone" erro={erros.telefone}><Input {...campo('telefone')} /></Campo>
              <Campo rotulo="E-mail" erro={erros.email}><Input type="email" {...campo('email')} /></Campo>
              <Campo rotulo="Cidade" erro={erros.cidade}><Input {...campo('cidade')} /></Campo>
              <Campo rotulo="UF" erro={erros.uf} dica="Usada para feriados na contagem de prazos.">
                <Select {...campo('uf')}>
                  <option value="">—</option>
                  {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </Select>
              </Campo>
            </Grade>
          </fieldset>
        </CardContent>
        {ehAdmin && (
          <CardFooter>
            <Button type="submit" disabled={form.enviando}>{form.enviando ? <Girando size={16} /> : 'Salvar'}</Button>
          </CardFooter>
        )}
      </Card>
    </form>
  );
}
