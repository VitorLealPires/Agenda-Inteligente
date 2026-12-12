'use client';

import { useParams } from 'next/navigation';
import styled from 'styled-components';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alerta, Carregando } from '@/components/ui/feedback';
import { Conteudo } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useCarregar } from '@/lib/hooks';
import {
  FORMAS_PAGAMENTO, formatarCpfCnpj, formatarData, formatarMoeda, formatarTelefone,
} from '@/lib/formatos';

const Folha = styled.article`
  background: #fff;
  color: #111;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 2.5rem 3rem;
  font-family: Georgia, 'Times New Roman', serif;
  line-height: 1.7;
  @media (max-width: 600px) { padding: 1.5rem 1.25rem; }
  @media print { border: none; padding: 0; }

  .escritorio { text-align: center; border-bottom: 1px solid #ccc; padding-bottom: 1rem; margin-bottom: 1.75rem; }
  .escritorio h1 { font-size: 1.25rem; letter-spacing: 0.02em; }
  .escritorio p { font-size: 0.8rem; color: #555; line-height: 1.4; }
  .titulo { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 1.5rem; gap: 1rem; flex-wrap: wrap; }
  .titulo h2 { font-size: 1.35rem; letter-spacing: 0.08em; }
  .titulo .valor { font-size: 1.3rem; font-weight: 700; border: 2px solid #111; padding: 0.15rem 0.75rem; border-radius: 4px; }
  .texto { text-align: justify; font-size: 1.02rem; }
  .texto + .texto { margin-top: 1rem; }
  .local { margin-top: 2rem; text-align: right; }
  .assinatura { margin: 3.5rem auto 0; width: min(100%, 22rem); text-align: center; border-top: 1px solid #111; padding-top: 0.4rem; line-height: 1.4; }
  .assinatura small { display: block; color: #444; }
`;

const Acoes = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-bottom: 1rem;
`;

const dataPorExtenso = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('pt-BR', {
  timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
});

export default function ReciboPage() {
  const { id } = useParams();
  const { dados: r, carregando, erro } = useCarregar(() => api(`/lancamentos/${id}/recibo`), [id]);

  if (carregando) return <Conteudo><Carregando /></Conteudo>;
  if (erro) return <Conteudo><Alerta tipo="erro">{erro.message}</Alerta></Conteudo>;

  const e = r.escritorio;
  const end = e.endereco || {};
  const enderecoTexto = [
    [end.logradouro, end.numero].filter(Boolean).join(', '), end.bairro, [end.cidade || e.cidade, end.uf || e.uf].filter(Boolean).join('/'),
  ].filter(Boolean).join(' · ');
  const contato = [e.telefone && formatarTelefone(e.telefone), e.email, e.cnpj && `CNPJ ${formatarCpfCnpj(e.cnpj)}`].filter(Boolean).join(' · ');
  const documentoCliente = r.cliente?.cpfCnpj ? `, ${r.cliente.tipoPessoa === 'PJ' ? 'CNPJ' : 'CPF'} ${formatarCpfCnpj(r.cliente.cpfCnpj)}` : '';
  const referente = `${r.descricao}${r.parcela ? ` (parcela ${r.parcela.numero} de ${r.parcela.total})` : ''}`;
  const processo = r.processo?.numeroCnj ? `, processo nº ${r.processo.numeroCnj}` : '';
  const local = [end.cidade || e.cidade, end.uf || e.uf].filter(Boolean).join('/');
  const quem = r.recebedor;

  return (
    <Conteudo $largura="820px">
      <Acoes className="nao-imprimir">
        <Button onClick={() => window.print()}><Printer size={16} /> Imprimir ou salvar em PDF</Button>
      </Acoes>
      <Folha>
        <header className="escritorio">
          <h1>{e.nome}</h1>
          {enderecoTexto && <p>{enderecoTexto}</p>}
          {contato && <p>{contato}</p>}
        </header>

        <div className="titulo">
          <h2>RECIBO Nº {String(r.numero).padStart(4, '0')}/{r.ano}</h2>
          <span className="valor">{formatarMoeda(r.valor)}</span>
        </div>

        <p className="texto">
          Recebi de <strong>{r.cliente?.nome || '____________________'}</strong>{documentoCliente}, a importância de{' '}
          <strong>{formatarMoeda(r.valor)} ({r.valorExtenso})</strong>, referente a {referente}{processo}, paga em{' '}
          {formatarData(r.pagoEm)} por meio de {(FORMAS_PAGAMENTO[r.formaPagamento] || r.formaPagamento || '').toLowerCase()}.
        </p>
        <p className="texto">Para maior clareza, firmo o presente recibo, dando plena quitação do valor recebido.</p>

        <p className="local">{local ? `${local}, ` : ''}{dataPorExtenso(r.pagoEm)}.</p>

        <div className="assinatura">
          {quem?.nome || e.nome}
          {quem?.oab?.numero && <small>OAB/{quem.oab.uf || ''} {quem.oab.numero}</small>}
          {quem?.cpf && <small>CPF {formatarCpfCnpj(quem.cpf)}</small>}
        </div>
      </Folha>
    </Conteudo>
  );
}
