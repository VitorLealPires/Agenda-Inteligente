'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Mail, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Campo, Caixa } from '@/components/ui/campo';
import { Alerta, Carregando, Girando } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';

const Botoes = styled.div`
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.75rem;
`;

const Nota = styled.p`
  font-size: 0.8rem;
  color: var(--texto-suave);
  margin-top: 0.75rem;
`;

const OPCOES_DIAS = [1, 2, 3, 5, 7, 10, 15];

export default function AvisosEmail() {
  const { dados, carregando, erro, setDados } = useCarregar(() => api('/auth/avisos'), []);
  const [ocupado, setOcupado] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [sucesso, setSucesso] = useState('');

  const executar = async (qual, acao) => {
    setOcupado(qual);
    setErroAcao('');
    setSucesso('');
    try { await acao(); } catch (e) { setErroAcao(e.message); } finally { setOcupado(''); }
  };

  const salvar = (mudanca) => executar('salvar', async () => {
    const novo = await api('/auth/avisos', {
      method: 'PUT',
      body: { email: dados.email, diasAntes: dados.diasAntes, ...mudanca },
    });
    setDados(novo);
    setSucesso('Preferência salva.');
  });

  const testar = () => executar('teste', async () => {
    const r = await api('/auth/avisos/teste', { method: 'POST' });
    setSucesso(`${r.message} Confira também a caixa de spam.`);
  });

  return (
    <Card style={{ marginBottom: '1rem' }}>
      <CardHeader>
        <div>
          <CardTitle><Mail size={18} style={{ verticalAlign: '-3px' }} /> Avisos por e-mail</CardTitle>
          <CardDescription>
            Um e-mail por dia útil, às 7h, com os seus prazos atrasados, os que vencem hoje e os dos próximos dias.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {carregando && <Carregando />}
        <Alerta tipo="erro">{erro?.message || erroAcao}</Alerta>
        <Alerta tipo="sucesso">{sucesso}</Alerta>

        {dados && (
          <>
            {!dados.servicoAtivo && (
              <Alerta tipo="aviso">
                O envio de e-mails ainda não foi ligado no servidor. Você já pode escolher suas preferências;
                os avisos começam assim que o administrador configurar o serviço.
              </Alerta>
            )}
            <Caixa style={{ marginBottom: '1rem' }}>
              <input
                type="checkbox"
                checked={dados.email}
                disabled={Boolean(ocupado)}
                onChange={(e) => salvar({ email: e.target.checked })}
              />
              Quero receber os avisos em <b>{dados.enderecoEmail}</b>
            </Caixa>

            {dados.email && (
              <Campo rotulo="Avisar com antecedência de" htmlFor="dias-aviso">
                <Select
                  id="dias-aviso"
                  value={dados.diasAntes}
                  disabled={Boolean(ocupado)}
                  onChange={(e) => salvar({ diasAntes: Number(e.target.value) })}
                >
                  {[...new Set([...OPCOES_DIAS, dados.diasAntes])].sort((a, b) => a - b).map((n) => (
                    <option key={n} value={n}>{n} {n === 1 ? 'dia' : 'dias'}</option>
                  ))}
                </Select>
              </Campo>
            )}

            <Botoes>
              <Button variant="outline" onClick={testar} disabled={Boolean(ocupado) || !dados.servicoAtivo}>
                {ocupado === 'teste' ? <Girando size={16} /> : <Send size={16} />} Enviar e-mail de teste
              </Button>
            </Botoes>

            <Nota>
              Entram os prazos pendentes em que você é o responsável (ou que você cadastrou sem responsável).
              Se não houver nenhum, o e-mail não é enviado. O aviso ajuda, mas confira sempre no sistema.
            </Nota>
          </>
        )}
      </CardContent>
    </Card>
  );
}
