'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Copy, Check, MessageCircle, BadgeCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Alerta, Carregando } from '@/components/ui/feedback';
import { Modal, RodapeModal } from '@/components/ui/modal';
import { LinkBotao } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';
import { TIPOS_CHAVE_PIX, formatarData, formatarMoeda, linkWhatsapp } from '@/lib/formatos';

const Topo = styled.div`
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 1.25rem;
  align-items: center;
  margin-bottom: 1rem;
  img { width: 220px; height: 220px; background: #fff; border-radius: var(--radius); border: 1px solid var(--border); padding: 6px; }
  .valor { font-size: 1.6rem; font-weight: 700; }
  .linha { font-size: 0.9rem; margin-top: 0.35rem; }
  .suave { color: var(--texto-suave); font-size: 0.85rem; }
  @media (max-width: 600px) { grid-template-columns: 1fr; justify-items: center; text-align: center; }
`;

function BotaoCopiar({ texto, rotulo }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      window.prompt('Copie o texto abaixo:', texto);
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };
  return (
    <Button type="button" variant="outline" onClick={copiar}>
      {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? 'Copiado!' : rotulo}
    </Button>
  );
}

// QR Code Pix da parcela para o cliente ler, e mensagem pronta para mandar no WhatsApp.
export default function ModalPix({ lancamento, onFechar, onRegistrarPagamento }) {
  const { dados: pix, carregando, erro } = useCarregar(() => api(`/lancamentos/${lancamento._id}/pix`), [lancamento._id]);

  const whatsapp = pix && (pix.telefoneWhatsapp
    ? `${linkWhatsapp(pix.telefoneWhatsapp)}?text=${encodeURIComponent(pix.mensagem)}`
    : `https://wa.me/?text=${encodeURIComponent(pix.mensagem)}`);

  return (
    <Modal titulo="Cobrar com Pix" onFechar={onFechar} largura="640px">
      {carregando && <Carregando texto="Gerando QR Code..." />}
      <Alerta tipo="erro">{erro?.message}</Alerta>
      {pix && (
        <>
          <Topo>
            <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(pix.qrSvg)}`} alt="QR Code Pix" />
            <div>
              <div className="valor">{formatarMoeda(pix.valor)}</div>
              <div className="linha">{pix.descricao}</div>
              <div className="linha suave">Vencimento: {formatarData(pix.vencimento)}</div>
              <div className="linha">
                <BadgeCheck size={14} style={{ verticalAlign: 'middle', color: 'var(--sucesso)' }} />{' '}
                Recebedor: <strong>{pix.recebedor.nomeRecebedor}</strong>
              </div>
              <div className="linha suave">
                Chave {TIPOS_CHAVE_PIX[pix.recebedor.tipoChave]}: {pix.recebedor.chaveMascarada}
              </div>
            </div>
          </Topo>

          <label htmlFor="copiaecola" style={{ fontSize: '0.85rem', fontWeight: 500 }}>Pix copia e cola</label>
          <Textarea id="copiaecola" readOnly value={pix.payload} rows={3} style={{ fontFamily: 'ui-monospace, monospace', fontSize: '0.75rem', marginTop: '0.35rem' }} onFocus={(e) => e.target.select()} />

          <p style={{ fontSize: '0.8rem', color: 'var(--texto-suave)', margin: '0.75rem 0' }}>
            O cliente lê o QR Code ou cola o código no app do banco. O dinheiro vai direto para a conta de{' '}
            {pix.recebedor.nomeRecebedor}. Quando o pagamento cair, clique em “Já recebi” para dar baixa e gerar o recibo.
          </p>

          <RodapeModal>
            <BotaoCopiar texto={pix.payload} rotulo="Copiar código" />
            <LinkBotao href={whatsapp} target="_blank" rel="noreferrer" $variante="outline">
              <MessageCircle size={16} /> Enviar no WhatsApp
            </LinkBotao>
            <Button type="button" onClick={onRegistrarPagamento}><Check size={16} /> Já recebi</Button>
          </RodapeModal>
        </>
      )}
    </Modal>
  );
}
