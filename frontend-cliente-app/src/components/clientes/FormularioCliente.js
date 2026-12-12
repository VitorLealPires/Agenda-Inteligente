'use client';

import { Plus, Trash2 } from 'lucide-react';
import styled from 'styled-components';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Campo, Caixa, Fieldset } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import { useFormulario } from '@/lib/hooks';
import {
  STATUS_CLIENTE, TIPOS_TELEFONE, UFS, buscarCep, formatarTelefone, mascaraCep, mascaraCpfCnpj,
  mascaraTelefone, paraInputData, formatarCpfCnpj, formatarCep,
} from '@/lib/formatos';

const LinhaTelefone = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 140px auto auto;
  gap: 0.75rem;
  align-items: start;
  margin-bottom: 0.5rem;
  > label { height: 2.5rem; }
  @media (max-width: 600px) {
    grid-template-columns: 1fr 1fr;
    padding-bottom: 0.75rem;
    border-bottom: 1px dashed var(--border);
  }
`;

const VAZIO = {
  tipoPessoa: 'PF',
  nome: '',
  cpfCnpj: '',
  rg: '',
  dataNascimento: '',
  nacionalidade: '',
  estadoCivil: '',
  profissao: '',
  representanteLegal: '',
  email: '',
  telefones: [{ numero: '', tipo: 'celular', whatsapp: true }],
  endereco: { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' },
  origem: '',
  status: 'ativo',
  observacoes: '',
};

// Converte o cliente vindo da API para o formato do formulário.
function paraFormulario(cliente) {
  if (!cliente) return VAZIO;
  return {
    ...VAZIO,
    ...Object.fromEntries(Object.entries(cliente).map(([k, v]) => [k, v ?? ''])),
    cpfCnpj: formatarCpfCnpj(cliente.cpfCnpj),
    dataNascimento: paraInputData(cliente.dataNascimento),
    telefones: cliente.telefones?.length
      ? cliente.telefones.map((t) => ({ ...t, numero: formatarTelefone(t.numero), observacao: t.observacao ?? '' }))
      : VAZIO.telefones,
    endereco: {
      ...VAZIO.endereco,
      ...Object.fromEntries(Object.entries(cliente.endereco || {}).map(([k, v]) => [k, v ?? ''])),
      cep: formatarCep(cliente.endereco?.cep),
    },
  };
}

const CAMPOS_ENVIADOS = Object.keys(VAZIO);

export default function FormularioCliente({ cliente, onSalvar, onCancelar, textoBotao = 'Salvar' }) {
  const form = useFormulario(paraFormulario(cliente));
  const { valores, set, campo, erros } = form;
  const pj = valores.tipoPessoa === 'PJ';

  const preencherCep = async () => {
    const endereco = await buscarCep(valores.endereco.cep);
    if (!endereco) return;
    form.setValores((v) => ({
      ...v,
      endereco: {
        ...v.endereco,
        logradouro: v.endereco.logradouro || endereco.logradouro,
        bairro: v.endereco.bairro || endereco.bairro,
        cidade: endereco.cidade,
        uf: endereco.uf,
      },
    }));
  };

  const telefones = valores.telefones;
  const setTelefone = (i, chave, valor) => set('telefones', telefones.map((t, j) => (j === i ? { ...t, [chave]: valor } : t)));

  const enviar = (e) => {
    e.preventDefault();
    form.enviar(async (v) => {
      const corpo = Object.fromEntries(CAMPOS_ENVIADOS.map((k) => [k, v[k]]));
      corpo.telefones = v.telefones.filter((t) => t.numero.trim());
      await onSalvar(corpo);
    });
  };

  return (
    <form onSubmit={enviar} noValidate>
      <Alerta tipo="erro">{form.erroGeral}</Alerta>
      <Card>
        <CardContent>
          <Fieldset>
            <legend>Identificação</legend>
            <Grade $colunas={3}>
              <Campo rotulo="Tipo" erro={erros.tipoPessoa}>
                <Select {...campo('tipoPessoa')} onChange={(e) => { set('tipoPessoa', e.target.value); set('cpfCnpj', ''); }}>
                  <option value="PF">Pessoa física</option>
                  <option value="PJ">Pessoa jurídica</option>
                </Select>
              </Campo>
              <Campo rotulo={pj ? 'Razão social' : 'Nome completo'} erro={erros.nome} obrigatorio>
                <Input {...campo('nome')} autoFocus />
              </Campo>
              <Campo rotulo="Situação" erro={erros.status} dica={valores.status === 'prospecto' ? 'Ainda não fechou contrato.' : undefined}>
                <Select {...campo('status')}>
                  {Object.entries(STATUS_CLIENTE).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </Select>
              </Campo>
            </Grade>
            <Grade $colunas={3}>
              <Campo rotulo={pj ? 'CNPJ' : 'CPF'} erro={erros.cpfCnpj}>
                <Input
                  {...campo('cpfCnpj')}
                  onChange={(e) => set('cpfCnpj', mascaraCpfCnpj(e.target.value, valores.tipoPessoa))}
                  inputMode="numeric"
                  placeholder={pj ? '00.000.000/0000-00' : '000.000.000-00'}
                />
              </Campo>
              {pj ? (
                <Campo rotulo="Representante legal" erro={erros.representanteLegal} className="largura-total">
                  <Input {...campo('representanteLegal')} />
                </Campo>
              ) : (
                <>
                  <Campo rotulo="RG" erro={erros.rg}><Input {...campo('rg')} /></Campo>
                  <Campo rotulo="Data de nascimento" erro={erros.dataNascimento}>
                    <Input type="date" {...campo('dataNascimento')} />
                  </Campo>
                  <Campo rotulo="Estado civil" erro={erros.estadoCivil}>
                    <Select {...campo('estadoCivil')}>
                      <option value="">—</option>
                      {['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Separado(a)', 'Viúvo(a)'].map((e) => (
                        <option key={e} value={e}>{e}</option>
                      ))}
                    </Select>
                  </Campo>
                  <Campo rotulo="Profissão" erro={erros.profissao}><Input {...campo('profissao')} /></Campo>
                  <Campo rotulo="Nacionalidade" erro={erros.nacionalidade}><Input {...campo('nacionalidade')} placeholder="Brasileira" /></Campo>
                  <Campo rotulo="Representante legal" erro={erros.representanteLegal} dica="Para menores ou incapazes." className="largura-total">
                    <Input {...campo('representanteLegal')} />
                  </Campo>
                </>
              )}
            </Grade>
          </Fieldset>

          <Fieldset>
            <legend>Contato</legend>
            <Campo rotulo="E-mail" erro={erros.email}>
              <Input type="email" {...campo('email')} />
            </Campo>
            {telefones.map((t, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <LinhaTelefone key={i}>
                <Campo rotulo={i === 0 ? 'Telefone' : undefined} erro={erros[`telefones.${i}.numero`]}>
                  <Input
                    value={t.numero}
                    onChange={(e) => setTelefone(i, 'numero', mascaraTelefone(e.target.value))}
                    placeholder="(00) 00000-0000"
                    inputMode="tel"
                    aria-label={`Telefone ${i + 1}`}
                    aria-invalid={erros[`telefones.${i}.numero`] ? 'true' : undefined}
                  />
                </Campo>
                <Campo rotulo={i === 0 ? 'Tipo' : undefined}>
                  <Select value={t.tipo} onChange={(e) => setTelefone(i, 'tipo', e.target.value)} aria-label={`Tipo do telefone ${i + 1}`}>
                    {Object.entries(TIPOS_TELEFONE).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                  </Select>
                </Campo>
                <Caixa style={{ marginTop: i === 0 ? '1.6rem' : 0 }}>
                  <input type="checkbox" checked={!!t.whatsapp} onChange={(e) => setTelefone(i, 'whatsapp', e.target.checked)} />
                  WhatsApp
                </Caixa>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  style={{ marginTop: i === 0 ? '1.6rem' : 0 }}
                  onClick={() => set('telefones', telefones.filter((_, j) => j !== i))}
                  aria-label={`Remover telefone ${i + 1}`}
                  disabled={telefones.length === 1 && !t.numero}
                >
                  <Trash2 size={16} />
                </Button>
              </LinhaTelefone>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => set('telefones', [...telefones, { numero: '', tipo: 'celular', whatsapp: false }])}
              style={{ marginBottom: '1rem' }}
            >
              <Plus size={14} /> Adicionar telefone
            </Button>
          </Fieldset>

          <Fieldset>
            <legend>Endereço</legend>
            <Grade $colunas={4}>
              <Campo rotulo="CEP" erro={erros['endereco.cep']} dica="Preenche o endereço sozinho.">
                <Input
                  {...campo('endereco.cep')}
                  onChange={(e) => set('endereco.cep', mascaraCep(e.target.value))}
                  onBlur={preencherCep}
                  inputMode="numeric"
                  placeholder="00000-000"
                />
              </Campo>
              <Campo rotulo="Logradouro" erro={erros['endereco.logradouro']} className="largura-total-2">
                <Input {...campo('endereco.logradouro')} />
              </Campo>
              <Campo rotulo="Número" erro={erros['endereco.numero']}><Input {...campo('endereco.numero')} /></Campo>
              <Campo rotulo="Complemento" erro={erros['endereco.complemento']}><Input {...campo('endereco.complemento')} /></Campo>
              <Campo rotulo="Bairro" erro={erros['endereco.bairro']}><Input {...campo('endereco.bairro')} /></Campo>
              <Campo rotulo="Cidade" erro={erros['endereco.cidade']}><Input {...campo('endereco.cidade')} /></Campo>
              <Campo rotulo="UF" erro={erros['endereco.uf']}>
                <Select {...campo('endereco.uf')}>
                  <option value="">—</option>
                  {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </Select>
              </Campo>
            </Grade>
          </Fieldset>

          <Fieldset>
            <legend>Outras informações</legend>
            <Campo rotulo="Como chegou ao escritório" erro={erros.origem}>
              <Input {...campo('origem')} placeholder="Indicação de..., Instagram, Google..." />
            </Campo>
            <Campo rotulo="Observações" erro={erros.observacoes}>
              <Textarea {...campo('observacoes')} rows={4} />
            </Campo>
          </Fieldset>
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
