'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { CalendarPlus, Copy, Check, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Campo } from '@/components/ui/campo';
import { Alerta, Carregando, Girando } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';
import { formatarData } from '@/lib/formatos';

const Linha = styled.div`
  display: flex;
  gap: 0.5rem;
  input { font-family: ui-monospace, Menlo, monospace; font-size: 0.8rem; }
`;

const Passos = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 0.75rem;
  margin-top: 1rem;
  font-size: 0.85rem;
  > div { border: 1px solid var(--border); border-radius: var(--radius); padding: 0.75rem 0.9rem; }
  strong { display: block; margin-bottom: 0.35rem; }
  ol { margin-left: 1.1rem; line-height: 1.6; }
  a { color: var(--primary); text-decoration: underline; }
`;

const Botoes = styled.div`
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.75rem;
`;

const ESCOPOS = {
  meus: 'Só os meus (compromissos em que participo e prazos sob minha responsabilidade)',
  escritorio: 'Todo o escritório',
};

export default function AgendaNoCelular() {
  const { dados, carregando, erro, setDados } = useCarregar(() => api('/auth/agenda-feed'), []);
  const [escopo, setEscopo] = useState('meus');
  const [url, setUrl] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erroAcao, setErroAcao] = useState('');

  const executar = async (acao) => {
    setOcupado(true);
    setErroAcao('');
    try { await acao(); } catch (e) { setErroAcao(e.message); } finally { setOcupado(false); }
  };

  const criar = () => executar(async () => {
    if (dados?.ativo && !window.confirm('Gerar um link novo? O link antigo para de funcionar e será preciso assinar de novo no celular.')) return;
    const r = await api('/auth/agenda-feed', { method: 'POST', body: { escopo: dados?.ativo ? dados.escopo : escopo } });
    setUrl(r.url);
    setDados(r);
  });

  const mudarEscopo = (novo) => executar(async () => {
    setDados(await api('/auth/agenda-feed', { method: 'PATCH', body: { escopo: novo } }));
  });

  const desativar = () => executar(async () => {
    if (!window.confirm('Desativar o link? A agenda some do Google Agenda / iPhone na próxima atualização deles.')) return;
    setDados(await api('/auth/agenda-feed', { method: 'DELETE' }));
    setUrl('');
  });

  const copiar = async () => {
    await navigator.clipboard.writeText(url);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const webcal = url.replace(/^https?:/, 'webcal:');
  const linkGoogle = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;

  return (
    <Card style={{ marginBottom: '1rem' }}>
      <CardHeader>
        <div>
          <CardTitle><CalendarPlus size={18} style={{ verticalAlign: '-3px' }} /> Agenda no celular</CardTitle>
          <CardDescription>
            Veja prazos e audiências no Google Agenda, no Calendário do iPhone ou no Outlook, com lembrete na véspera.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {carregando && <Carregando />}
        <Alerta tipo="erro">{erro?.message || erroAcao}</Alerta>

        {dados && !dados.ativo && (
          <>
            <Campo rotulo="O que aparece" htmlFor="escopo-agenda">
              <Select id="escopo-agenda" value={escopo} onChange={(e) => setEscopo(e.target.value)}>
                {Object.entries(ESCOPOS).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
              </Select>
            </Campo>
            <Button onClick={criar} disabled={ocupado}>
              {ocupado ? <Girando size={16} /> : <CalendarPlus size={16} />} Criar link da agenda
            </Button>
          </>
        )}

        {dados?.ativo && (
          <>
            {!url && (
              <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>
                Link ativo desde {formatarData(dados.criadoEm)}. Por segurança, o link só aparece quando é criado.
                Se precisar dele de novo (celular novo, por exemplo), gere um novo.
              </p>
            )}
            <Campo rotulo="O que aparece" htmlFor="escopo-agenda">
              <Select id="escopo-agenda" value={dados.escopo} onChange={(e) => mudarEscopo(e.target.value)} disabled={ocupado}>
                {Object.entries(ESCOPOS).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
              </Select>
            </Campo>

            {url && (
              <>
                <Alerta tipo="aviso">
                  Guarde este link: ele aparece só agora. Quem tiver o link consegue ver seus compromissos e prazos
                  (com o nome dos clientes), então não compartilhe.
                </Alerta>
                <Linha>
                  <Input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Link da agenda" />
                  <Button variant="outline" onClick={copiar} type="button">
                    {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Copiado' : 'Copiar'}
                  </Button>
                </Linha>
                <Passos>
                  <div>
                    <strong>Google Agenda (Android ou computador)</strong>
                    <ol>
                      <li>No computador, <a href={linkGoogle} target="_blank" rel="noreferrer">clique aqui para adicionar</a>, ou</li>
                      <li>abra calendar.google.com → &quot;Outras agendas&quot; → <b>+</b> → &quot;Do URL&quot; e cole o link.</li>
                      <li>Ela aparece sozinha no app do celular.</li>
                    </ol>
                  </div>
                  <div>
                    <strong>iPhone</strong>
                    <ol>
                      <li>No iPhone, <a href={webcal}>toque aqui para assinar</a>, ou</li>
                      <li>Ajustes → Calendário → Contas → Adicionar Conta → Outra → &quot;Adicionar Calendário Assinado&quot; e cole o link.</li>
                    </ol>
                  </div>
                </Passos>
                <p style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', marginTop: '0.75rem' }}>
                  A atualização é feita pelo Google ou pela Apple e pode levar algumas horas. Para o que for urgente,
                  confira sempre no sistema.
                </p>
              </>
            )}

            <Botoes>
              <Button variant="outline" onClick={criar} disabled={ocupado}><RefreshCw size={16} /> Gerar novo link</Button>
              <Button variant="ghost" onClick={desativar} disabled={ocupado}><Trash2 size={16} /> Desativar</Button>
            </Botoes>
          </>
        )}
      </CardContent>
    </Card>
  );
}
