'use client';

import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Campo } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import { Modal, RodapeModal } from '@/components/ui/modal';
import SeletorProcesso from '@/components/processos/SeletorProcesso';
import SeletorCliente from '@/components/clientes/SeletorCliente';
import { api } from '@/lib/api';
import { useFormulario } from '@/lib/hooks';
import { useUsuarios } from '@/lib/usuarios';
import {
  CATEGORIAS_LANCAMENTO, TIPOS_LANCAMENTO, diaIso, hojeIso, lerValor, valorParaCampo,
} from '@/lib/formatos';

const CATEGORIAS_POR_TIPO = {
  receita: ['honorario_contratual', 'honorario_exito', 'honorario_sucumbencia', 'consulta', 'despesa_reembolsavel', 'outro'],
  despesa: ['custas', 'despesa_reembolsavel', 'despesa_escritorio', 'outro'],
  repasse: ['repasse_advogado', 'outro'],
};

function inicial(l, processoId, clienteId) {
  if (l) {
    return {
      tipo: l.tipo, categoria: l.categoria, descricao: l.descricao, valor: valorParaCampo(l.valor),
      vencimento: diaIso(l.vencimento), processo: l.processo?._id || '', cliente: l.cliente?._id || '',
      recebedor: l.recebedor?._id || '', beneficiario: l.beneficiario || '', observacoes: l.observacoes || '',
    };
  }
  return {
    tipo: 'receita', categoria: 'honorario_contratual', descricao: '', valor: '', vencimento: hojeIso(),
    processo: processoId || '', cliente: clienteId || '', recebedor: '', beneficiario: '', observacoes: '',
  };
}

// Lançamento avulso: uma receita (consulta, êxito), uma despesa (custas) ou um repasse.
export default function FormularioLancamento({ lancamento, processoId, clienteId, onFechar, onSalvo }) {
  const usuarios = useUsuarios();
  const form = useFormulario(inicial(lancamento, processoId, clienteId));
  const { valores: v, campo, erros } = form;

  const mudarTipo = (tipo) => {
    form.set('tipo', tipo);
    if (!CATEGORIAS_POR_TIPO[tipo].includes(v.categoria)) form.set('categoria', CATEGORIAS_POR_TIPO[tipo][0]);
  };

  const salvar = (e) => {
    e.preventDefault();
    form.enviar(async (d) => {
      const valor = lerValor(d.valor);
      if (!valor || Number.isNaN(valor)) {
        throw Object.assign(new Error('Informe o valor.'), { porCampo: { valor: 'Use o formato 1.234,56.' } });
      }
      const corpo = {
        ...d, valor, processo: d.processo || null, cliente: d.processo ? null : d.cliente || null,
        recebedor: d.tipo === 'receita' ? d.recebedor || null : null,
      };
      const salvo = await api(lancamento ? `/lancamentos/${lancamento._id}` : '/lancamentos', {
        method: lancamento ? 'PUT' : 'POST', body: corpo,
      });
      onSalvo(salvo);
    });
  };

  return (
    <Modal titulo={lancamento ? 'Editar lançamento' : 'Novo lançamento'} onFechar={onFechar} largura="680px">
      <form onSubmit={salvar} noValidate>
        <Alerta tipo="erro">{form.erroGeral}</Alerta>
        <Grade $colunas={3}>
          <Campo rotulo="Tipo" htmlFor="tipo">
            <Select id="tipo" value={v.tipo} onChange={(e) => mudarTipo(e.target.value)}>
              {Object.entries(TIPOS_LANCAMENTO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
            </Select>
          </Campo>
          <Campo rotulo="Categoria" htmlFor="categoria" className="largura-total-2">
            <Select id="categoria" {...campo('categoria')}>
              {CATEGORIAS_POR_TIPO[v.tipo].map((k) => <option key={k} value={k}>{CATEGORIAS_LANCAMENTO[k]}</option>)}
            </Select>
          </Campo>
        </Grade>
        <Campo rotulo="Descrição" obrigatorio erro={erros.descricao} htmlFor="descricao">
          <Input id="descricao" {...campo('descricao')} placeholder="Ex.: Consulta inicial, Custas de distribuição" />
        </Campo>
        <Grade>
          <Campo rotulo="Valor (R$)" obrigatorio erro={erros.valor} htmlFor="valor">
            <Input id="valor" inputMode="decimal" {...campo('valor')} placeholder="0,00" />
          </Campo>
          <Campo rotulo="Vencimento" obrigatorio erro={erros.vencimento} htmlFor="vencimento">
            <Input id="vencimento" type="date" {...campo('vencimento')} />
          </Campo>
        </Grade>
        <Campo rotulo="Processo (opcional)" erro={erros.processo}>
          <SeletorProcesso valor={v.processo} onChange={(id) => form.set('processo', id)} bloqueado={!!processoId} />
        </Campo>
        {!v.processo && (
          <Campo rotulo="Cliente (opcional)" erro={erros.cliente}>
            <SeletorCliente valor={v.cliente} onChange={(id) => form.set('cliente', id)} />
          </Campo>
        )}
        {v.tipo === 'receita' ? (
          <Campo
            rotulo="Quem recebe"
            erro={erros.recebedor}
            htmlFor="recebedor"
            dica="A chave Pix e o recibo serão desta pessoa. Em branco: o advogado responsável pelo processo."
          >
            <Select id="recebedor" {...campo('recebedor')}>
              <option value="">Automático</option>
              {usuarios.filter((u) => u.ativo).map((u) => (
                <option key={u._id} value={u._id}>{u.nome}{u.temPix ? '' : ' (sem Pix cadastrado)'}</option>
              ))}
            </Select>
          </Campo>
        ) : (
          <Campo rotulo={v.tipo === 'repasse' ? 'Para quem (repasse)' : 'Pago a (fornecedor, cartório...)'} htmlFor="beneficiario">
            <Input id="beneficiario" {...campo('beneficiario')} />
          </Campo>
        )}
        <Campo rotulo="Observações" htmlFor="obsL">
          <Textarea id="obsL" rows={2} {...campo('observacoes')} />
        </Campo>
        <RodapeModal>
          <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button type="submit" disabled={form.enviando}>{form.enviando && <Girando size={16} />} Salvar</Button>
        </RodapeModal>
      </form>
    </Modal>
  );
}
