'use client';

import styled from 'styled-components';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Campo } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Grade } from '@/components/ui/pagina';
import { Modal, RodapeModal } from '@/components/ui/modal';
import SeletorProcesso from '@/components/processos/SeletorProcesso';
import { api } from '@/lib/api';
import { useFormulario } from '@/lib/hooks';
import { useUsuarios } from '@/lib/usuarios';
import {
  CATEGORIAS_LANCAMENTO, formatarData, formatarMoeda, hojeIso, lerValor, valorParaCampo,
} from '@/lib/formatos';

const Previa = styled.div`
  border: 1px solid var(--border);
  border-radius: var(--radius);
  max-height: 220px;
  overflow-y: auto;
  margin-bottom: 1rem;
  font-size: 0.85rem;
  div { display: flex; justify-content: space-between; padding: 0.4rem 0.75rem; border-bottom: 1px solid var(--border); }
  div:last-child { border-bottom: none; }
`;

// Mesmo cálculo do servidor, só para mostrar a prévia.
function somarMeses(dataIso, meses) {
  const [a, m, d] = dataIso.split('-').map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString();
}

function previa({ valorTotal, entrada, parcelas, primeiroVencimento, vencimentoEntrada }) {
  const total = lerValor(valorTotal);
  const ent = lerValor(entrada) || 0;
  const n = Number(parcelas);
  if (!total || Number.isNaN(total) || !(n >= 1 && n <= 120) || !primeiroVencimento || ent >= total) return [];
  const centavos = Math.round((total - ent) * 100);
  const base = Math.floor(centavos / n);
  const sobra = centavos - base * n;
  const lista = ent ? [{ rotulo: 'Entrada', valor: ent, vencimento: vencimentoEntrada || hojeIso() }] : [];
  for (let i = 0; i < n; i++) {
    lista.push({ rotulo: `Parcela ${i + 1}/${n}`, valor: (base + (i === 0 ? sobra : 0)) / 100, vencimento: somarMeses(primeiroVencimento, i) });
  }
  return lista;
}

// Gera todas as parcelas dos honorários de um processo de uma vez.
export default function FormularioParcelamento({ processo, onFechar, onSalvo }) {
  const usuarios = useUsuarios();
  const form = useFormulario({
    processo: processo?._id || '',
    descricao: '',
    categoria: 'honorario_contratual',
    valorTotal: valorParaCampo(processo?.contrato?.valorFixo),
    entrada: '',
    vencimentoEntrada: hojeIso(),
    parcelas: '1',
    primeiroVencimento: hojeIso(),
    recebedor: '',
  });
  const { valores: v, campo, erros } = form;
  const itens = previa(v);

  const salvar = (e) => {
    e.preventDefault();
    form.enviar(async (d) => {
      const valorTotal = lerValor(d.valorTotal);
      const entrada = lerValor(d.entrada);
      if (!valorTotal || Number.isNaN(valorTotal)) {
        throw Object.assign(new Error('Informe o valor total.'), { porCampo: { valorTotal: 'Use o formato 1.234,56.' } });
      }
      const r = await api('/lancamentos/parcelar', {
        method: 'POST',
        body: {
          ...d, valorTotal, entrada: entrada || null, vencimentoEntrada: entrada ? d.vencimentoEntrada : null,
          parcelas: Number(d.parcelas), recebedor: d.recebedor || null, descricao: d.descricao || null,
        },
      });
      onSalvo(r);
    });
  };

  return (
    <Modal titulo="Gerar parcelas de honorários" onFechar={onFechar} largura="680px">
      <form onSubmit={salvar} noValidate>
        <Alerta tipo="erro">{form.erroGeral}</Alerta>
        <Campo rotulo="Processo" obrigatorio erro={erros.processo}>
          <SeletorProcesso valor={v.processo} onChange={(id) => form.set('processo', id)} bloqueado={!!processo} />
        </Campo>
        <Grade $colunas={3}>
          <Campo rotulo="Valor total (R$)" obrigatorio erro={erros.valorTotal} htmlFor="valorTotal">
            <Input id="valorTotal" inputMode="decimal" {...campo('valorTotal')} placeholder="0,00" />
          </Campo>
          <Campo rotulo="Entrada (R$)" erro={erros.entrada} htmlFor="entrada" dica="Opcional">
            <Input id="entrada" inputMode="decimal" {...campo('entrada')} placeholder="0,00" />
          </Campo>
          {lerValor(v.entrada) > 0 ? (
            <Campo rotulo="Vencimento da entrada" htmlFor="vencEntrada">
              <Input id="vencEntrada" type="date" {...campo('vencimentoEntrada')} />
            </Campo>
          ) : <div />}
          <Campo rotulo="Nº de parcelas" obrigatorio erro={erros.parcelas} htmlFor="parcelas">
            <Input id="parcelas" type="number" min="1" max="120" inputMode="numeric" {...campo('parcelas')} />
          </Campo>
          <Campo rotulo="1º vencimento" obrigatorio erro={erros.primeiroVencimento} htmlFor="primeiro">
            <Input id="primeiro" type="date" {...campo('primeiroVencimento')} />
          </Campo>
          <Campo rotulo="Categoria" htmlFor="catP">
            <Select id="catP" {...campo('categoria')}>
              {['honorario_contratual', 'honorario_exito', 'consulta', 'outro'].map((k) => (
                <option key={k} value={k}>{CATEGORIAS_LANCAMENTO[k]}</option>
              ))}
            </Select>
          </Campo>
        </Grade>
        <Grade>
          <Campo rotulo="Descrição" htmlFor="descP" dica="Em branco: “Honorários — tipo da ação”">
            <Input id="descP" {...campo('descricao')} />
          </Campo>
          <Campo rotulo="Quem recebe" htmlFor="recebedorP" erro={erros.recebedor} dica="Chave Pix e recibo desta pessoa">
            <Select id="recebedorP" {...campo('recebedor')}>
              <option value="">Advogado responsável do processo</option>
              {usuarios.filter((u) => u.ativo).map((u) => (
                <option key={u._id} value={u._id}>{u.nome}{u.temPix ? '' : ' (sem Pix cadastrado)'}</option>
              ))}
            </Select>
          </Campo>
        </Grade>

        {itens.length > 0 && (
          <Previa aria-label="Prévia das parcelas">
            {itens.map((i) => (
              <div key={i.rotulo}><span>{i.rotulo} · {formatarData(i.vencimento)}</span><strong>{formatarMoeda(i.valor)}</strong></div>
            ))}
          </Previa>
        )}

        <RodapeModal>
          <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button type="submit" disabled={form.enviando}>{form.enviando && <Girando size={16} />} Gerar {itens.length || ''} lançamento(s)</Button>
        </RodapeModal>
      </form>
    </Modal>
  );
}
