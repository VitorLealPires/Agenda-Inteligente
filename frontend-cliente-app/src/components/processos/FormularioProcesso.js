'use client';

import styled from 'styled-components';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Campo, Fieldset } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import SeletorCliente from '@/components/clientes/SeletorCliente';
import { api } from '@/lib/api';
import { useCarregar, useFormulario } from '@/lib/hooks';
import {
  AREAS, POLOS, STATUS_PROCESSO, TIPOS_HONORARIO, UFS, mascaraCnj, paraInputData,
} from '@/lib/formatos';

const LinhaResponsavel = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 110px auto;
  gap: 0.75rem;
  align-items: start;
  @media (max-width: 700px) {
    grid-template-columns: 1fr 1fr;
    padding-bottom: 0.75rem;
    border-bottom: 1px dashed var(--border);
    margin-bottom: 0.75rem;
  }
`;

const OUTRO = '__outro__';

const VAZIO = {
  cliente: '',
  titulo: '',
  area: 'civel',
  status: 'em_andamento',
  poloCliente: 'ativo',
  parteContraria: '',
  numeroCnj: '',
  tribunal: '',
  orgao: '',
  comarca: '',
  uf: '',
  valorCausa: '',
  dataDistribuicao: '',
  responsaveis: [],
  contrato: {
    dataFechamento: '', tipoHonorario: 'fixo', valorFixo: '', percentualExito: '', formaPagamento: '', observacoes: '',
  },
  observacoes: '',
};

const semNulos = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [k, v ?? '']));

function paraFormulario(processo, clienteInicial, usuarioAtual) {
  if (!processo) {
    return {
      ...VAZIO,
      cliente: clienteInicial || '',
      responsaveis: usuarioAtual && usuarioAtual.papel !== 'assistente'
        ? [{ usuario: usuarioAtual._id, nome: usuarioAtual.nome, percentual: '' }]
        : [],
    };
  }
  return {
    ...VAZIO,
    ...semNulos(processo),
    cliente: processo.cliente?._id || processo.cliente,
    dataDistribuicao: paraInputData(processo.dataDistribuicao),
    responsaveis: (processo.responsaveis || []).map((r) => ({
      usuario: r.usuario?._id || r.usuario || OUTRO,
      nome: r.nome,
      percentual: r.percentual ?? '',
    })),
    contrato: {
      ...VAZIO.contrato,
      ...semNulos(processo.contrato),
      dataFechamento: paraInputData(processo.contrato?.dataFechamento),
    },
  };
}

const CAMPOS_ENVIADOS = Object.keys(VAZIO);

export default function FormularioProcesso({
  processo, clienteInicial, usuarioAtual, onSalvar, onCancelar, textoBotao = 'Salvar',
}) {
  const form = useFormulario(paraFormulario(processo, clienteInicial, usuarioAtual));
  const { valores, set, campo, erros } = form;
  const { dados: usuarios } = useCarregar(() => api('/usuarios'), []);
  const advogados = (usuarios || []).filter((u) => u.ativo && u.papel !== 'assistente');
  const responsaveis = valores.responsaveis;

  const setResponsavel = (i, mudancas) => set('responsaveis', responsaveis.map((r, j) => (j === i ? { ...r, ...mudancas } : r)));

  const escolherUsuario = (i, id) => {
    if (id === OUTRO) return setResponsavel(i, { usuario: OUTRO, nome: '' });
    const u = advogados.find((a) => a._id === id);
    return setResponsavel(i, { usuario: id, nome: u?.nome || '' });
  };

  const enviar = (e) => {
    e.preventDefault();
    form.enviar(async (v) => {
      const corpo = Object.fromEntries(CAMPOS_ENVIADOS.map((k) => [k, v[k]]));
      corpo.responsaveis = v.responsaveis
        .filter((r) => r.nome.trim())
        .map((r) => ({ usuario: r.usuario === OUTRO ? null : r.usuario, nome: r.nome, percentual: r.percentual === '' ? 0 : r.percentual }));
      // Limpa o campo que não se aplica à forma de cobrança escolhida.
      corpo.contrato = {
        ...v.contrato,
        valorFixo: v.contrato.tipoHonorario === 'exito' ? null : v.contrato.valorFixo,
        percentualExito: v.contrato.tipoHonorario === 'fixo' ? null : v.contrato.percentualExito,
      };
      await onSalvar(corpo);
    });
  };

  const exito = valores.contrato.tipoHonorario !== 'fixo';
  const fixo = valores.contrato.tipoHonorario !== 'exito';

  return (
    <form onSubmit={enviar} noValidate>
      <Alerta tipo="erro">{form.erroGeral}</Alerta>
      <Card>
        <CardContent>
          <Fieldset>
            <legend>Cliente e ação</legend>
            <Campo rotulo="Cliente" erro={erros.cliente} obrigatorio>
              <SeletorCliente valor={valores.cliente} onChange={(id) => set('cliente', id)} invalido={!!erros.cliente} />
            </Campo>
            <Grade $colunas={3}>
              <Campo rotulo="Tipo de ação" erro={erros.titulo} obrigatorio className="largura-total-2">
                <Input {...campo('titulo')} placeholder="Ex.: Ação de alimentos, Reclamação trabalhista" />
              </Campo>
              <Campo rotulo="Área" erro={erros.area}>
                <Select {...campo('area')}>
                  {Object.entries(AREAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </Select>
              </Campo>
              <Campo rotulo="Situação" erro={erros.status}>
                <Select {...campo('status')}>
                  {Object.entries(STATUS_PROCESSO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </Select>
              </Campo>
              <Campo rotulo="O cliente é" erro={erros.poloCliente}>
                <Select {...campo('poloCliente')}>
                  {Object.entries(POLOS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </Select>
              </Campo>
              <Campo rotulo="Parte contrária" erro={erros.parteContraria}>
                <Input {...campo('parteContraria')} />
              </Campo>
            </Grade>
          </Fieldset>

          <Fieldset>
            <legend>Dados do processo</legend>
            <Grade $colunas={3}>
              <Campo rotulo="Número (CNJ)" erro={erros.numeroCnj} dica="Deixe em branco se ainda não foi ajuizado." className="largura-total-2">
                <Input
                  {...campo('numeroCnj')}
                  onChange={(e) => set('numeroCnj', mascaraCnj(e.target.value))}
                  placeholder="0000000-00.0000.0.00.0000"
                  inputMode="numeric"
                />
              </Campo>
              <Campo rotulo="Tribunal" erro={erros.tribunal}>
                <Input {...campo('tribunal')} placeholder="Ex.: TJPI, TRT22" />
              </Campo>
              <Campo rotulo="Vara / órgão" erro={erros.orgao}>
                <Input {...campo('orgao')} placeholder="Ex.: 2ª Vara de Família" />
              </Campo>
              <Campo rotulo="Comarca" erro={erros.comarca}><Input {...campo('comarca')} /></Campo>
              <Campo rotulo="UF" erro={erros.uf}>
                <Select {...campo('uf')}>
                  <option value="">—</option>
                  {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </Select>
              </Campo>
              <Campo rotulo="Valor da causa (R$)" erro={erros.valorCausa}>
                <Input type="number" min="0" step="0.01" {...campo('valorCausa')} />
              </Campo>
              <Campo rotulo="Data de distribuição" erro={erros.dataDistribuicao}>
                <Input type="date" {...campo('dataDistribuicao')} />
              </Campo>
            </Grade>
          </Fieldset>

          <Fieldset>
            <legend>Advogados responsáveis</legend>
            {erros.responsaveis && <Alerta tipo="erro">{erros.responsaveis}</Alerta>}
            {responsaveis.map((r, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <LinhaResponsavel key={i}>
                <Campo rotulo={i === 0 ? 'Advogado' : undefined}>
                  <Select value={r.usuario || OUTRO} onChange={(e) => escolherUsuario(i, e.target.value)} aria-label={`Advogado ${i + 1}`}>
                    {advogados.map((u) => <option key={u._id} value={u._id}>{u.nome}</option>)}
                    <option value={OUTRO}>Outro (não usa o sistema)</option>
                  </Select>
                </Campo>
                <Campo rotulo={i === 0 ? 'Nome' : undefined} erro={erros[`responsaveis.${i}.nome`]}>
                  <Input
                    value={r.nome}
                    onChange={(e) => setResponsavel(i, { nome: e.target.value })}
                    disabled={r.usuario !== OUTRO}
                    placeholder="Nome do advogado"
                    aria-label={`Nome do advogado ${i + 1}`}
                  />
                </Campo>
                <Campo rotulo={i === 0 ? '% honorários' : undefined} erro={erros[`responsaveis.${i}.percentual`]}>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={r.percentual}
                    onChange={(e) => setResponsavel(i, { percentual: e.target.value })}
                    aria-label={`Percentual do advogado ${i + 1}`}
                  />
                </Campo>
                <Button
                  type="button"
                  variant="ghost"
                  style={{ marginTop: i === 0 ? '1.6rem' : 0 }}
                  onClick={() => set('responsaveis', responsaveis.filter((_, j) => j !== i))}
                  aria-label={`Remover advogado ${i + 1}`}
                >
                  <Trash2 size={16} />
                </Button>
              </LinhaResponsavel>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              style={{ marginBottom: '1rem' }}
              onClick={() => set('responsaveis', [
                ...responsaveis,
                advogados[0] ? { usuario: advogados[0]._id, nome: advogados[0].nome, percentual: '' } : { usuario: OUTRO, nome: '', percentual: '' },
              ])}
            >
              <Plus size={14} /> Adicionar advogado
            </Button>
          </Fieldset>

          <Fieldset>
            <legend>Contrato de honorários</legend>
            <Grade $colunas={3}>
              <Campo rotulo="Data do fechamento" erro={erros['contrato.dataFechamento']}>
                <Input type="date" {...campo('contrato.dataFechamento')} />
              </Campo>
              <Campo rotulo="Forma de cobrança" erro={erros['contrato.tipoHonorario']}>
                <Select {...campo('contrato.tipoHonorario')}>
                  {Object.entries(TIPOS_HONORARIO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </Select>
              </Campo>
              {fixo && (
                <Campo rotulo="Valor fixo (R$)" erro={erros['contrato.valorFixo']}>
                  <Input type="number" min="0" step="0.01" {...campo('contrato.valorFixo')} />
                </Campo>
              )}
              {exito && (
                <Campo rotulo="% de êxito" erro={erros['contrato.percentualExito']}>
                  <Input type="number" min="0" max="100" step="0.5" {...campo('contrato.percentualExito')} />
                </Campo>
              )}
              <Campo rotulo="Parcelamento / forma de pagamento" erro={erros['contrato.formaPagamento']} className="largura-total-2">
                <Input {...campo('contrato.formaPagamento')} placeholder="Ex.: entrada de R$ 1.000 + 5x de R$ 400" />
              </Campo>
            </Grade>
            <Campo rotulo="Observações do contrato" erro={erros['contrato.observacoes']}>
              <Textarea {...campo('contrato.observacoes')} rows={2} />
            </Campo>
          </Fieldset>

          <Campo rotulo="Observações gerais" erro={erros.observacoes}>
            <Textarea {...campo('observacoes')} rows={4} />
          </Campo>
        </CardContent>
        <CardFooter>
          {onCancelar && <Button type="button" variant="outline" onClick={onCancelar}>Cancelar</Button>}
          <Button type="submit" disabled={form.enviando}>
            {form.enviando ? <><Girando size={16} /> Salvando...</> : textoBotao}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
