'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Plus, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Campo, Caixa } from '@/components/ui/campo';
import { Alerta, Carregando, Etiqueta, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCarregar, useFormulario } from '@/lib/hooks';
import { ABRANGENCIAS_FERIADO, formatarDiaSemana, hojeIso } from '@/lib/formatos';

const Lista = styled.ul`
  list-style: none;
  li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0;
    border-bottom: 1px solid var(--border);
    font-size: 0.9rem;
    &:last-child { border-bottom: none; }
  }
  .data { color: var(--texto-suave); min-width: 9.5rem; display: inline-block; text-transform: capitalize; }
`;

const ORIGEM = { nacional: ['Nacional', 'neutro'], opcional: ['Marcado', 'azul'], escritorio: ['Do escritório', 'amarelo'] };

// Feriados usados na contagem dos prazos.
export default function Feriados() {
  const { escritorio, setEscritorio, ehAdmin, podeExcluir } = useAuth();
  const [ano, setAno] = useState(Number(hojeIso().slice(0, 4)));
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const { dados, carregando, recarregar } = useCarregar(() => api('/feriados', { query: { ano } }), [ano]);
  const form = useFormulario({ data: '', descricao: '', recorrente: true, abrangencia: 'municipal' });

  const marcados = escritorio?.feriadosOpcionais || [];
  const alternarOpcional = async (chave) => {
    setErro('');
    const lista = marcados.includes(chave) ? marcados.filter((c) => c !== chave) : [...marcados, chave];
    const anterior = escritorio;
    setEscritorio({ ...escritorio, feriadosOpcionais: lista }); // marca na hora; desfaz se der erro
    try {
      const { nome, cnpj, email, telefone, cidade, uf } = escritorio;
      const atualizado = await api('/escritorio', {
        method: 'PUT', body: { nome, cnpj, email, telefone, cidade, uf, feriadosOpcionais: lista },
      });
      setEscritorio(atualizado);
      recarregar();
    } catch (err) {
      setEscritorio(anterior);
      setErro(err.message);
    }
  };

  const adicionar = (e) => {
    e.preventDefault();
    setMensagem('');
    form.enviar(async (v) => {
      await api('/feriados', { method: 'POST', body: v });
      form.setValores({ data: '', descricao: '', recorrente: true, abrangencia: v.abrangencia });
      setMensagem('Feriado cadastrado. Os próximos prazos já consideram este dia.');
      recarregar();
    });
  };

  const excluir = async (f) => {
    if (!window.confirm(`Excluir o feriado "${f.descricao}"?`)) return;
    try {
      await api(`/feriados/${f._id}`, { method: 'DELETE' });
      recarregar();
    } catch (err) { setErro(err.message); }
  };

  return (
    <>
      <Alerta tipo="info">
        Os prazos contam fins de semana, feriados nacionais e o recesso de 20/12 a 20/01. Cadastre aqui os feriados
        estaduais, municipais e as suspensões de expediente do seu tribunal. Se faltar algum feriado, o prazo calculado
        fica mais cedo, nunca mais tarde. Prazos já cadastrados não mudam sozinhos.
      </Alerta>
      <Alerta tipo="erro">{erro}</Alerta>

      <Card style={{ marginBottom: '1rem' }}>
        <CardHeader>
          <div>
            <CardTitle>Dias sem expediente nos tribunais onde vocês atuam</CardTitle>
            <CardDescription>Marque os que valem para o seu tribunal{!ehAdmin && ' (só administradores alteram)'}.</CardDescription>
          </div>
        </CardHeader>
        <CardContent style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1.5rem' }}>
          {(dados?.opcionais || []).map((o) => (
            <Caixa key={o.chave}>
              <input type="checkbox" checked={marcados.includes(o.chave)} disabled={!ehAdmin} onChange={() => alternarOpcional(o.chave)} />
              {o.descricao}
            </Caixa>
          ))}
        </CardContent>
      </Card>

      {podeExcluir && (
        <form onSubmit={adicionar} noValidate>
          <Card style={{ marginBottom: '1rem' }}>
            <CardHeader><CardTitle>Cadastrar feriado ou suspensão</CardTitle></CardHeader>
            <CardContent>
              <Alerta tipo="erro">{form.erroGeral}</Alerta>
              <Alerta tipo="sucesso">{mensagem}</Alerta>
              <Grade $colunas={3}>
                <Campo rotulo="Data" obrigatorio erro={form.erros.data} htmlFor="dataFer">
                  <Input id="dataFer" type="date" {...form.campo('data')} />
                </Campo>
                <Campo rotulo="Descrição" obrigatorio erro={form.erros.descricao} htmlFor="descFer">
                  <Input id="descFer" {...form.campo('descricao')} placeholder="Ex.: Aniversário de Teresina" />
                </Campo>
                <Campo rotulo="Abrangência" htmlFor="abrFer">
                  <Select id="abrFer" {...form.campo('abrangencia')}>
                    {Object.entries(ABRANGENCIAS_FERIADO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
                  </Select>
                </Campo>
              </Grade>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <Caixa>
                  <input type="checkbox" checked={form.valores.recorrente} onChange={(e) => form.set('recorrente', e.target.checked)} />
                  Repete todo ano nesta data
                </Caixa>
                <Button type="submit" disabled={form.enviando}>{form.enviando ? <Girando size={16} /> : <Plus size={16} />} Cadastrar</Button>
              </div>
            </CardContent>
          </Card>
        </form>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Feriados de {ano}</CardTitle>
          <div style={{ display: 'flex', gap: '0.25rem' }}>
            <Button size="sm" variant="outline" onClick={() => setAno(ano - 1)} aria-label="Ano anterior"><ChevronLeft size={16} /></Button>
            <Button size="sm" variant="outline" onClick={() => setAno(ano + 1)} aria-label="Próximo ano"><ChevronRight size={16} /></Button>
          </div>
        </CardHeader>
        <CardContent>
          {carregando && !dados ? <Carregando /> : (
            <Lista>
              {(dados?.feriados || []).map((f) => {
                const cadastrado = f.origem === 'escritorio'
                  && dados.cadastrados.find((c) => c.descricao === f.descricao && (c.recorrente ? c.data.slice(5, 10) === f.data.slice(5) : c.data.slice(0, 10) === f.data));
                return (
                  <li key={`${f.data}-${f.descricao}`}>
                    <span><span className="data">{formatarDiaSemana(f.data)}</span> {f.descricao}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Etiqueta $tom={ORIGEM[f.origem][1]}>{ORIGEM[f.origem][0]}</Etiqueta>
                      {cadastrado && podeExcluir && (
                        <Button size="sm" variant="ghost" onClick={() => excluir(cadastrado)} aria-label={`Excluir ${f.descricao}`}>
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </span>
                  </li>
                );
              })}
            </Lista>
          )}
        </CardContent>
      </Card>
    </>
  );
}
