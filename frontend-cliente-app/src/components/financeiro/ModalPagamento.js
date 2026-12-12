'use client';

import { useState } from 'react';
import { Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Campo } from '@/components/ui/campo';
import { Alerta, Girando } from '@/components/ui/feedback';
import { Grade, LinkBotao } from '@/components/ui/pagina';
import { Modal, RodapeModal } from '@/components/ui/modal';
import { api } from '@/lib/api';
import { useFormulario } from '@/lib/hooks';
import {
  FORMAS_PAGAMENTO, formatarMoeda, hojeIso, lerValor, valorParaCampo,
} from '@/lib/formatos';

// Registra que a parcela foi paga (Pix, espécie...). Receitas geram recibo numerado.
export default function ModalPagamento({ lancamento, formaInicial = 'pix', onFechar, onPago }) {
  const [pago, setPago] = useState(null);
  const form = useFormulario({
    pagoEm: hojeIso(), formaPagamento: formaInicial, valorPago: valorParaCampo(lancamento.valor), observacoes: '',
  });
  const { campo, erros } = form;

  const salvar = (e) => {
    e.preventDefault();
    form.enviar(async (v) => {
      const valor = lerValor(v.valorPago);
      if (Number.isNaN(valor)) {
        throw Object.assign(new Error('Valor inválido.'), { porCampo: { valorPago: 'Use o formato 1.234,56.' } });
      }
      const atualizado = await api(`/lancamentos/${lancamento._id}/pagar`, {
        method: 'POST', body: { ...v, valorPago: valor },
      });
      setPago(atualizado);
      onPago(atualizado);
    });
  };

  if (pago) {
    return (
      <Modal titulo="Pagamento registrado" onFechar={onFechar} largura="480px">
        <Alerta tipo="sucesso">
          {formatarMoeda(pago.valorPago)} recebido em {FORMAS_PAGAMENTO[pago.formaPagamento]?.toLowerCase()}.
          {pago.recibo?.numero && ` Recibo nº ${pago.recibo.numero}/${pago.recibo.ano} gerado.`}
        </Alerta>
        <RodapeModal>
          <Button variant="outline" onClick={onFechar}>Fechar</Button>
          {pago.recibo?.numero && (
            <LinkBotao href={`/financeiro/recibo/${pago._id}`} target="_blank"><Receipt size={16} /> Abrir recibo</LinkBotao>
          )}
        </RodapeModal>
      </Modal>
    );
  }

  return (
    <Modal titulo="Registrar pagamento" onFechar={onFechar} largura="520px">
      <form onSubmit={salvar} noValidate>
        <p style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>
          <strong>{lancamento.descricao}</strong>
          {lancamento.parcela?.numero && ` — parcela ${lancamento.parcela.numero}/${lancamento.parcela.total}`}
          <br />
          <span style={{ color: 'var(--texto-suave)' }}>{lancamento.cliente?.nome} · {formatarMoeda(lancamento.valor)}</span>
        </p>
        <Alerta tipo="erro">{form.erroGeral}</Alerta>
        <Grade>
          <Campo rotulo="Data do pagamento" obrigatorio erro={erros.pagoEm} htmlFor="pagoEm">
            <Input id="pagoEm" type="date" {...campo('pagoEm')} />
          </Campo>
          <Campo rotulo="Valor recebido (R$)" erro={erros.valorPago} htmlFor="valorPago">
            <Input id="valorPago" inputMode="decimal" {...campo('valorPago')} />
          </Campo>
        </Grade>
        <Campo rotulo="Forma de pagamento" obrigatorio erro={erros.formaPagamento} htmlFor="forma">
          <Select id="forma" {...campo('formaPagamento')}>
            {Object.entries(FORMAS_PAGAMENTO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
          </Select>
        </Campo>
        <Campo rotulo="Observação" htmlFor="obsPag">
          <Textarea id="obsPag" rows={2} {...campo('observacoes')} placeholder="Ex.: pago no escritório, comprovante no WhatsApp" />
        </Campo>
        <RodapeModal>
          <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button type="submit" disabled={form.enviando}>{form.enviando && <Girando size={16} />} Confirmar pagamento</Button>
        </RodapeModal>
      </form>
    </Modal>
  );
}
