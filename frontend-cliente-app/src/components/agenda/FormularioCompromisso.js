'use client';

import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Campo, Caixa } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import { Modal, RodapeModal } from '@/components/ui/modal';
import SeletorProcesso from '@/components/processos/SeletorProcesso';
import SeletorCliente from '@/components/clientes/SeletorCliente';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFormulario } from '@/lib/hooks';
import { useUsuarios } from '@/lib/usuarios';
import { STATUS_COMPROMISSO, TIPOS_COMPROMISSO, paraInputDataHora } from '@/lib/formatos';

function inicial(c, { data, processoId, usuarioId }) {
  if (c) {
    return {
      titulo: c.titulo, tipo: c.tipo, status: c.status,
      inicio: c.diaInteiro ? paraInputDataHora(c.inicio).slice(0, 10) : paraInputDataHora(c.inicio),
      fim: c.fim ? paraInputDataHora(c.fim) : '',
      diaInteiro: c.diaInteiro, local: c.local || '', link: c.link || '',
      processo: c.processo?._id || '', cliente: c.cliente?._id || '',
      participantes: (c.participantes || []).map((p) => p._id || p), observacoes: c.observacoes || '',
    };
  }
  return {
    titulo: '', tipo: 'audiencia', status: 'agendado', inicio: data ? `${data}T09:00` : '', fim: '', diaInteiro: false,
    local: '', link: '', processo: processoId || '', cliente: '', participantes: usuarioId ? [usuarioId] : [], observacoes: '',
  };
}

// Converte o valor do campo (horário do aparelho) para ISO.
const paraIso = (valor, diaInteiro) => {
  if (!valor) return null;
  return new Date(diaInteiro ? `${valor.slice(0, 10)}T00:00` : valor).toISOString();
};

export default function FormularioCompromisso({ compromisso, data, processoId, onFechar, onSalvo }) {
  const { usuario, podeExcluir } = useAuth();
  const usuarios = useUsuarios();
  const form = useFormulario(inicial(compromisso, { data, processoId, usuarioId: usuario._id }));
  const { valores: v, campo, erros } = form;

  const salvar = (e) => {
    e.preventDefault();
    form.enviar(async (d) => {
      const corpo = {
        ...d,
        inicio: paraIso(d.inicio, d.diaInteiro),
        fim: d.diaInteiro ? null : paraIso(d.fim, false),
        processo: d.processo || null,
        cliente: d.cliente || null,
      };
      if (!corpo.inicio) throw Object.assign(new Error('Informe a data e a hora.'), { porCampo: { inicio: 'Informe a data e a hora.' } });
      const salvo = await api(compromisso ? `/compromissos/${compromisso._id}` : '/compromissos', {
        method: compromisso ? 'PUT' : 'POST', body: corpo,
      });
      onSalvo(salvo);
    });
  };

  const excluir = async () => {
    if (!window.confirm(`Excluir "${compromisso.titulo}" da agenda?`)) return;
    try {
      await api(`/compromissos/${compromisso._id}`, { method: 'DELETE' });
      onSalvo(null);
    } catch (err) {
      form.setErroGeral(err.message);
    }
  };

  const alternarParticipante = (id) => {
    const atual = v.participantes;
    form.set('participantes', atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]);
  };

  return (
    <Modal titulo={compromisso ? 'Editar compromisso' : 'Novo compromisso'} onFechar={onFechar} largura="720px">
      <form onSubmit={salvar} noValidate>
        <Alerta tipo="erro">{form.erroGeral}</Alerta>
        <Grade $colunas={3}>
          <Campo rotulo="Título" obrigatorio erro={erros.titulo} className="largura-total-2" htmlFor="titulo">
            <Input id="titulo" {...campo('titulo')} placeholder="Ex.: Audiência de instrução" />
          </Campo>
          <Campo rotulo="Tipo" htmlFor="tipo">
            <Select id="tipo" {...campo('tipo')}>
              {Object.entries(TIPOS_COMPROMISSO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
            </Select>
          </Campo>
        </Grade>

        <Caixa style={{ marginBottom: '0.75rem' }}>
          <input type="checkbox" checked={v.diaInteiro} onChange={(e) => form.set('diaInteiro', e.target.checked)} />
          Dia inteiro
        </Caixa>
        <Grade $colunas={3}>
          <Campo rotulo={v.diaInteiro ? 'Data' : 'Início'} obrigatorio erro={erros.inicio} htmlFor="inicio">
            <Input id="inicio" type={v.diaInteiro ? 'date' : 'datetime-local'} {...campo('inicio')} />
          </Campo>
          {!v.diaInteiro && (
            <Campo rotulo="Fim" erro={erros.fim} htmlFor="fim">
              <Input id="fim" type="datetime-local" {...campo('fim')} />
            </Campo>
          )}
          {compromisso && (
            <Campo rotulo="Situação" htmlFor="status">
              <Select id="status" {...campo('status')}>
                {Object.entries(STATUS_COMPROMISSO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
              </Select>
            </Campo>
          )}
        </Grade>

        <Grade>
          <Campo rotulo="Local" erro={erros.local} htmlFor="local">
            <Input id="local" {...campo('local')} placeholder="Ex.: Fórum, 2ª Vara Cível, sala 3" />
          </Campo>
          <Campo rotulo="Link (audiência virtual)" erro={erros.link} htmlFor="link">
            <Input id="link" type="url" {...campo('link')} placeholder="https://..." />
          </Campo>
        </Grade>

        <Campo rotulo="Processo" erro={erros.processo}>
          <SeletorProcesso valor={v.processo} onChange={(id) => form.set('processo', id)} bloqueado={!!processoId} />
        </Campo>
        {!v.processo && (
          <Campo rotulo="Cliente (se não for de um processo)" erro={erros.cliente}>
            <SeletorCliente valor={v.cliente} onChange={(id) => form.set('cliente', id)} />
          </Campo>
        )}

        <Campo rotulo="Quem participa" erro={erros.participantes}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1.25rem' }}>
            {usuarios.filter((u) => u.ativo).map((u) => (
              <Caixa key={u._id}>
                <input type="checkbox" checked={v.participantes.includes(u._id)} onChange={() => alternarParticipante(u._id)} />
                {u.nome}
              </Caixa>
            ))}
          </div>
        </Campo>

        <Campo rotulo="Observações" htmlFor="obs">
          <Textarea id="obs" rows={3} {...campo('observacoes')} />
        </Campo>

        <RodapeModal>
          {compromisso && podeExcluir && (
            <Button type="button" variant="ghost" onClick={excluir} style={{ marginRight: 'auto', color: 'var(--erro)' }}>
              <Trash2 size={16} /> Excluir
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button type="submit" disabled={form.enviando}>{form.enviando && <Girando size={16} />} Salvar</Button>
        </RodapeModal>
      </form>
    </Modal>
  );
}
