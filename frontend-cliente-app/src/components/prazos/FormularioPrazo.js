'use client';

import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { CalendarCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Campo, Caixa } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import { Modal, RodapeModal } from '@/components/ui/modal';
import SeletorProcesso from '@/components/processos/SeletorProcesso';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useAtrasado, useFormulario } from '@/lib/hooks';
import { useUsuarios } from '@/lib/usuarios';
import { diaIso, formatarDiaSemana } from '@/lib/formatos';

const Resultado = styled.div`
  border: 1px solid var(--border);
  background: var(--accent);
  border-radius: var(--radius);
  padding: 0.85rem 1rem;
  margin-bottom: 1rem;
  font-size: 0.9rem;
  .vencimento { display: flex; align-items: center; gap: 0.5rem; font-size: 1.05rem; font-weight: 700; color: var(--primary); }
  .sub { color: var(--texto-suave); margin-top: 0.25rem; }
  details { margin-top: 0.5rem; }
  summary { cursor: pointer; color: var(--primary); }
  ul { margin: 0.5rem 0 0 1.25rem; max-height: 180px; overflow-y: auto; }
  li { margin-bottom: 0.15rem; }
`;

const Opcoes = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
  margin-bottom: 1rem;
`;

const ModoCalculo = styled.div`
  display: inline-flex;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  margin-bottom: 1rem;
  button {
    background: none;
    border: none;
    padding: 0.5rem 0.9rem;
    font-size: 0.85rem;
    cursor: pointer;
    color: var(--foreground);
    &[aria-pressed='true'] { background: var(--primary); color: var(--primary-foreground); }
  }
`;

const VAZIO = {
  processo: '', descricao: '', dataPublicacao: '', disponibilizacao: false, dias: '', contagem: 'uteis',
  emDobro: false, suspenderRecesso: true, vencimentoManual: false, dataFim: '', prioridade: 'normal',
  responsavel: '', observacoes: '',
};

function inicial(prazo, processoId, usuarioId) {
  if (!prazo) return { ...VAZIO, processo: processoId || '', responsavel: usuarioId || '' };
  return {
    ...VAZIO,
    ...prazo,
    processo: prazo.processo?._id || prazo.processo || '',
    responsavel: prazo.responsavel?._id || prazo.responsavel || '',
    dataPublicacao: diaIso(prazo.dataPublicacao),
    dataFim: diaIso(prazo.dataFim),
    dias: prazo.dias ?? '',
    observacoes: prazo.observacoes || '',
  };
}

// Cadastro/edição de prazo com o vencimento calculado na hora (dias úteis, feriados, recesso).
export default function FormularioPrazo({ prazo, processoId, onFechar, onSalvo }) {
  const { usuario } = useAuth();
  const usuarios = useUsuarios();
  const form = useFormulario(inicial(prazo, processoId, usuario.papel !== 'assistente' ? usuario._id : ''));
  const { valores: v, campo, erros } = form;
  const [calculo, setCalculo] = useState(null);
  const [erroCalculo, setErroCalculo] = useState('');

  const parametros = useAtrasado(
    JSON.stringify({
      dataPublicacao: v.dataPublicacao, dias: v.dias, contagem: v.contagem, emDobro: v.emDobro,
      disponibilizacao: v.disponibilizacao, suspenderRecesso: v.suspenderRecesso,
    }),
    300
  );

  useEffect(() => {
    const p = JSON.parse(parametros);
    setErroCalculo('');
    if (v.vencimentoManual || !p.dataPublicacao || !(Number(p.dias) >= 1)) { setCalculo(null); return; }
    let cancelado = false;
    api('/prazos/calcular', { query: p })
      .then((r) => { if (!cancelado) setCalculo(r); })
      .catch((err) => { if (!cancelado) { setCalculo(null); setErroCalculo(err.message); } });
    return () => { cancelado = true; };
  }, [parametros, v.vencimentoManual]);

  const salvar = (e) => {
    e.preventDefault();
    form.enviar(async (dados) => {
      const corpo = {
        ...dados,
        dias: dados.dias === '' ? null : Number(dados.dias),
        responsavel: dados.responsavel || null,
      };
      const salvo = await api(prazo ? `/prazos/${prazo._id}` : '/prazos', { method: prazo ? 'PUT' : 'POST', body: corpo });
      onSalvo(salvo);
    });
  };

  const ativos = usuarios.filter((u) => u.ativo);

  return (
    <Modal titulo={prazo ? 'Editar prazo' : 'Novo prazo'} onFechar={onFechar} largura="720px">
      <form onSubmit={salvar} noValidate>
        <Alerta tipo="erro">{form.erroGeral}</Alerta>

        <Campo rotulo="Processo" obrigatorio erro={erros.processo}>
          <SeletorProcesso valor={v.processo} onChange={(id) => form.set('processo', id)} invalido={erros.processo} bloqueado={!!processoId} />
        </Campo>

        <Grade $colunas={3}>
          <Campo rotulo="O que precisa ser feito" obrigatorio erro={erros.descricao} className="largura-total-2" htmlFor="descricao">
            <Input id="descricao" {...campo('descricao')} placeholder="Ex.: Contestação, Recurso de apelação" />
          </Campo>
          <Campo rotulo="Prioridade" htmlFor="prioridade">
            <Select id="prioridade" {...campo('prioridade')}>
              <option value="normal">Normal</option>
              <option value="alta">Alta</option>
            </Select>
          </Campo>
        </Grade>

        <ModoCalculo role="group" aria-label="Como definir o vencimento">
          <button type="button" aria-pressed={!v.vencimentoManual} onClick={() => form.set('vencimentoManual', false)}>Calcular o vencimento</button>
          <button type="button" aria-pressed={v.vencimentoManual} onClick={() => form.set('vencimentoManual', true)}>Informar o vencimento</button>
        </ModoCalculo>

        {v.vencimentoManual ? (
          <Grade $colunas={3}>
            <Campo rotulo="Vencimento" obrigatorio erro={erros.dataFim} htmlFor="dataFim">
              <Input id="dataFim" type="date" {...campo('dataFim')} />
            </Campo>
          </Grade>
        ) : (
          <>
            <Grade $colunas={3}>
              <Campo rotulo="Data da intimação / publicação" obrigatorio erro={erros.dataPublicacao} htmlFor="dataPublicacao">
                <Input id="dataPublicacao" type="date" {...campo('dataPublicacao')} />
              </Campo>
              <Campo rotulo="Prazo (dias)" obrigatorio erro={erros.dias} htmlFor="dias">
                <Input id="dias" type="number" min="1" max="3650" inputMode="numeric" {...campo('dias')} placeholder="Ex.: 15" />
              </Campo>
              <Campo rotulo="Contagem" htmlFor="contagem">
                <Select id="contagem" {...campo('contagem')}>
                  <option value="uteis">Dias úteis (CPC)</option>
                  <option value="corridos">Dias corridos</option>
                </Select>
              </Campo>
            </Grade>
            <Opcoes>
              <Caixa>
                <input type="checkbox" checked={v.disponibilizacao} onChange={(e) => form.set('disponibilizacao', e.target.checked)} />
                A data é da disponibilização no Diário eletrônico
              </Caixa>
              <Caixa>
                <input type="checkbox" checked={v.emDobro} onChange={(e) => form.set('emDobro', e.target.checked)} />
                Prazo em dobro
              </Caixa>
              {v.contagem === 'corridos' && (
                <Caixa>
                  <input type="checkbox" checked={v.suspenderRecesso} onChange={(e) => form.set('suspenderRecesso', e.target.checked)} />
                  Suspende no recesso (20/12 a 20/01)
                </Caixa>
              )}
            </Opcoes>

            <Alerta tipo="erro">{erroCalculo}</Alerta>
            {calculo && (
              <Resultado aria-live="polite">
                <div className="vencimento"><CalendarCheck size={18} /> Vence em {formatarDiaSemana(calculo.dataFim)}</div>
                <div className="sub">
                  {calculo.publicacao !== v.dataPublicacao && `Publicação considerada em ${formatarDiaSemana(calculo.publicacao)}. `}
                  Contagem de {calculo.diasContados} dia(s) a partir de {formatarDiaSemana(calculo.inicioContagem)}.
                </div>
                {calculo.diasNaoUteis.length > 0 && (
                  <details>
                    <summary>{calculo.diasNaoUteis.length} dia(s) não contado(s)</summary>
                    <ul>
                      {calculo.diasNaoUteis.map((d) => <li key={d.data}>{formatarDiaSemana(d.data)} — {d.motivo}</li>)}
                    </ul>
                  </details>
                )}
              </Resultado>
            )}
          </>
        )}

        <Grade>
          <Campo rotulo="Responsável" htmlFor="responsavel" erro={erros.responsavel}>
            <Select id="responsavel" {...campo('responsavel')}>
              <option value="">Ninguém em especial</option>
              {ativos.map((u) => <option key={u._id} value={u._id}>{u.nome}</option>)}
            </Select>
          </Campo>
        </Grade>
        <Campo rotulo="Observações" htmlFor="observacoes">
          <Textarea id="observacoes" rows={3} {...campo('observacoes')} />
        </Campo>

        <p style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', marginBottom: '0.75rem' }}>
          O cálculo considera fins de semana, feriados nacionais, o recesso forense e os feriados cadastrados em
          Configurações → Feriados. Confira sempre o calendário do tribunal.
        </p>

        <RodapeModal>
          <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button type="submit" disabled={form.enviando}>{form.enviando && <Girando size={16} />} Salvar prazo</Button>
        </RodapeModal>
      </form>
    </Modal>
  );
}
