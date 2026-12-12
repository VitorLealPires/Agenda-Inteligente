'use client';

import { useState } from 'react';
import { QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Campo } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import { Modal } from '@/components/ui/modal';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFormulario } from '@/lib/hooks';
import { limparCacheUsuarios } from '@/lib/usuarios';
import { TIPOS_CHAVE_PIX, formatarCpfCnpj, mascaraCpfCnpj } from '@/lib/formatos';

function inicial(r) {
  return {
    cpf: r?.cpf ? formatarCpfCnpj(r.cpf) : '',
    tipoChave: r?.tipoChave || 'cpf',
    chave: r?.chave || '',
    nomeRecebedor: r?.nomeRecebedor || '',
    cidade: r?.cidade || '',
    senhaAtual: '',
  };
}

// Chave Pix (para o QR Code das cobranças) e CPF (para o recibo). Só o próprio usuário altera.
export default function DadosRecebimento() {
  const { usuario, recarregar } = useAuth();
  const form = useFormulario(inicial(usuario.recebimento));
  const { valores: v, campo, erros } = form;
  const [sucesso, setSucesso] = useState('');
  const [teste, setTeste] = useState(null);
  const [erroTeste, setErroTeste] = useState('');

  const salvar = (e) => {
    e.preventDefault();
    setSucesso('');
    form.enviar(async (d) => {
      await api('/auth/recebimento', { method: 'PUT', body: d });
      form.set('senhaAtual', '');
      limparCacheUsuarios();
      await recarregar();
      setSucesso('Dados de recebimento salvos.');
    });
  };

  const gerarTeste = async () => {
    setErroTeste('');
    try {
      setTeste(await api('/auth/recebimento/pix-teste', { query: { valor: 1 } }));
    } catch (err) { setErroTeste(err.message); }
  };

  return (
    <form onSubmit={salvar} noValidate>
      <Card style={{ marginBottom: '1rem' }}>
        <CardHeader>
          <div>
            <CardTitle>Dados para receber pagamentos</CardTitle>
            <CardDescription>
              Sua chave Pix vai nos QR Codes das cobranças em que você é quem recebe, e o CPF vai no recibo.
              Por segurança, só você pode alterar, confirmando a sua senha.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <Alerta tipo="erro">{form.erroGeral}</Alerta>
          <Alerta tipo="sucesso">{sucesso}</Alerta>
          <Grade>
            <Campo rotulo="Seu CPF (para o recibo)" erro={erros.cpf} htmlFor="cpfRec">
              <Input id="cpfRec" inputMode="numeric" value={v.cpf} onChange={(e) => form.set('cpf', mascaraCpfCnpj(e.target.value))} aria-invalid={erros.cpf ? 'true' : undefined} />
            </Campo>
            <div />
            <Campo rotulo="Tipo da chave Pix" erro={erros.tipoChave} htmlFor="tipoChave">
              <Select id="tipoChave" {...campo('tipoChave')}>
                {Object.entries(TIPOS_CHAVE_PIX).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
              </Select>
            </Campo>
            <Campo
              rotulo="Chave Pix"
              erro={erros.chave}
              htmlFor="chavePix"
              dica={v.tipoChave === 'cpf' && v.cpf && !v.chave ? undefined : 'Exatamente como está cadastrada no seu banco.'}
            >
              <Input id="chavePix" {...campo('chave')} autoComplete="off" />
              {v.tipoChave === 'cpf' && v.cpf && !v.chave && (
                <Button type="button" variant="ghost" size="sm" onClick={() => form.set('chave', v.cpf)} style={{ marginTop: '0.25rem' }}>
                  Usar o meu CPF como chave
                </Button>
              )}
            </Campo>
            <Campo rotulo="Nome do recebedor" erro={erros.nomeRecebedor} htmlFor="nomeRec" dica="Até 25 letras. Ex.: MARIA DA SILVA">
              <Input id="nomeRec" maxLength={25} {...campo('nomeRecebedor')} />
            </Campo>
            <Campo rotulo="Cidade" erro={erros.cidade} htmlFor="cidadeRec" dica="Até 15 letras. Ex.: TERESINA">
              <Input id="cidadeRec" maxLength={15} {...campo('cidade')} />
            </Campo>
            <Campo rotulo="Sua senha (para confirmar)" erro={erros.senhaAtual} htmlFor="senhaRec">
              <Input id="senhaRec" type="password" autoComplete="current-password" {...campo('senhaAtual')} />
            </Campo>
          </Grade>
          <Alerta tipo="erro">{erroTeste}</Alerta>
        </CardContent>
        <CardFooter>
          {usuario.recebimento?.chave && (
            <Button type="button" variant="outline" onClick={gerarTeste}><QrCode size={16} /> Testar QR Code (R$ 1,00)</Button>
          )}
          <Button type="submit" disabled={form.enviando}>{form.enviando && <Girando size={16} />} Salvar</Button>
        </CardFooter>
      </Card>

      {teste && (
        <Modal titulo="QR Code de teste" onFechar={() => setTeste(null)} largura="420px">
          <div style={{ textAlign: 'center' }}>
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(teste.qrSvg)}`}
              alt="QR Code Pix de teste"
              style={{ width: 240, height: 240, background: '#fff', padding: 6, borderRadius: 8 }}
            />
            <p style={{ fontSize: '0.9rem', margin: '0.75rem 0' }}>
              Leia com o app do seu banco: deve aparecer o seu nome e o valor de R$ 1,00.
              Se quiser, pague para confirmar que o dinheiro cai na sua conta.
            </p>
            <code style={{ fontSize: '0.7rem', wordBreak: 'break-all' }}>{teste.payload}</code>
          </div>
        </Modal>
      )}
    </form>
  );
}
