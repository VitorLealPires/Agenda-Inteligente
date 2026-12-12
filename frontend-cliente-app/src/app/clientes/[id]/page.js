'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Pencil, Plus, Trash2, MessageCircle, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Alerta, Carregando, Etiqueta, Vazio, TOM_STATUS_CLIENTE, TOM_STATUS_PROCESSO,
} from '@/components/ui/feedback';
import {
  CabecalhoPagina, Conteudo, Detalhes, Item, LinkBotao,
} from '@/components/ui/pagina';
import LinhaDoTempo from '@/components/anotacoes/LinhaDoTempo';
import { FinanceiroDoCliente } from '@/components/processos/SecoesProcesso';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCarregar } from '@/lib/hooks';
import {
  AREAS, STATUS_CLIENTE, STATUS_PROCESSO, TIPOS_TELEFONE, formatarCep, formatarCpfCnpj, formatarData,
  formatarTelefone, linkWhatsapp,
} from '@/lib/formatos';

const Colunas = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 1rem;
  align-items: start;
  > div { display: flex; flex-direction: column; gap: 1rem; }
  @media (max-width: 1000px) { grid-template-columns: 1fr; }
`;

const ListaProcessos = styled.ul`
  list-style: none;
  li { padding: 0.75rem 0; border-bottom: 1px solid var(--border); &:last-child { border-bottom: none; } }
  .linha { display: flex; justify-content: space-between; gap: 0.5rem; align-items: center; }
  .sub { font-size: 0.8rem; color: var(--texto-suave); margin-top: 0.15rem; }
`;

const Telefone = styled.div`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  & + & { margin-top: 0.25rem; }
  a.whats { color: var(--sucesso); display: inline-flex; }
  span { color: var(--texto-suave); font-size: 0.8rem; }
`;

function enderecoCompleto(e) {
  if (!e) return null;
  const partes = [
    [e.logradouro, e.numero].filter(Boolean).join(', '),
    e.complemento,
    e.bairro,
    [e.cidade, e.uf].filter(Boolean).join('/'),
    e.cep && `CEP ${formatarCep(e.cep)}`,
  ].filter(Boolean);
  return partes.length ? partes.join(' — ') : null;
}

export default function ClientePage() {
  const { id } = useParams();
  const router = useRouter();
  const { podeExcluir } = useAuth();
  const [erroExcluir, setErroExcluir] = useState('');
  const { dados: cliente, carregando, erro } = useCarregar(() => api(`/clientes/${id}`), [id]);
  const { dados: processos } = useCarregar(() => api('/processos', { query: { cliente: id, limite: 100 } }), [id]);

  const excluir = async () => {
    if (!window.confirm(`Excluir o cliente "${cliente.nome}"? Esta ação não pode ser desfeita.`)) return;
    try {
      await api(`/clientes/${id}`, { method: 'DELETE' });
      router.push('/clientes');
    } catch (err) {
      setErroExcluir(err.message);
    }
  };

  if (carregando) return <Conteudo><Carregando /></Conteudo>;
  if (erro) return <Conteudo><Alerta tipo="erro">{erro.message}</Alerta></Conteudo>;
  const pj = cliente.tipoPessoa === 'PJ';

  return (
    <Conteudo>
      <CabecalhoPagina
        voltar={{ href: '/clientes', texto: 'Clientes' }}
        titulo={cliente.nome}
        subtitulo={(
          <>
            <Etiqueta $tom={TOM_STATUS_CLIENTE[cliente.status]}>{STATUS_CLIENTE[cliente.status]}</Etiqueta>
            {' '}{pj ? 'Pessoa jurídica' : 'Pessoa física'} · cadastrado em {formatarData(cliente.createdAt)}
          </>
        )}
        acoes={(
          <>
            <LinkBotao href={`/documentos/gerar?cliente=${id}`} $variante="outline"><FileText size={16} /> Documento</LinkBotao>
            <LinkBotao href={`/clientes/${id}/editar`} $variante="outline"><Pencil size={16} /> Editar</LinkBotao>
            {podeExcluir && (
              <Button variant="outline" onClick={excluir}><Trash2 size={16} /> Excluir</Button>
            )}
          </>
        )}
      />
      <Alerta tipo="erro">{erroExcluir}</Alerta>

      <Colunas>
        <div>
          <Card>
            <CardHeader><CardTitle>Dados do cliente</CardTitle></CardHeader>
            <CardContent>
              <Detalhes>
                <Item rotulo={pj ? 'CNPJ' : 'CPF'}>{formatarCpfCnpj(cliente.cpfCnpj)}</Item>
                {!pj && <Item rotulo="RG">{cliente.rg}</Item>}
                {!pj && <Item rotulo="Nascimento">{cliente.dataNascimento && formatarData(cliente.dataNascimento)}</Item>}
                {!pj && <Item rotulo="Estado civil">{cliente.estadoCivil}</Item>}
                {!pj && <Item rotulo="Profissão">{cliente.profissao}</Item>}
                {!pj && <Item rotulo="Nacionalidade">{cliente.nacionalidade}</Item>}
                {cliente.representanteLegal && <Item rotulo="Representante legal">{cliente.representanteLegal}</Item>}
                <Item rotulo="E-mail">{cliente.email && <a className="link" href={`mailto:${cliente.email}`}>{cliente.email}</a>}</Item>
                <Item rotulo="Telefones">
                  {cliente.telefones?.length ? cliente.telefones.map((t) => (
                    <Telefone key={t.numero}>
                      <a className="link" href={`tel:${t.numero}`}>{formatarTelefone(t.numero)}</a>
                      <span>{TIPOS_TELEFONE[t.tipo]}</span>
                      {t.whatsapp && (
                        <a className="whats" href={linkWhatsapp(t.numero)} target="_blank" rel="noreferrer" aria-label="Abrir no WhatsApp">
                          <MessageCircle size={16} />
                        </a>
                      )}
                    </Telefone>
                  )) : null}
                </Item>
                <Item rotulo="Endereço" larguraTotal>{enderecoCompleto(cliente.endereco)}</Item>
                <Item rotulo="Como chegou">{cliente.origem}</Item>
                <Item rotulo="Observações" larguraTotal>{cliente.observacoes}</Item>
              </Detalhes>
            </CardContent>
          </Card>

          <FinanceiroDoCliente clienteId={id} />
          <LinhaDoTempo clienteId={id} />
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle>Processos</CardTitle>
              <LinkBotao href={`/processos/novo?cliente=${id}`} $tamanho="sm"><Plus size={14} /> Novo</LinkBotao>
            </CardHeader>
            <CardContent>
              {!processos ? <Carregando /> : processos.itens.length === 0 ? (
                <Vazio>Nenhum processo para este cliente.</Vazio>
              ) : (
                <ListaProcessos>
                  {processos.itens.map((p) => (
                    <li key={p._id}>
                      <div className="linha">
                        <Link className="link" href={`/processos/${p._id}`}>{p.titulo}</Link>
                        <Etiqueta $tom={TOM_STATUS_PROCESSO[p.status]}>{STATUS_PROCESSO[p.status]}</Etiqueta>
                      </div>
                      <div className="sub">{[p.numeroCnj, AREAS[p.area], p.parteContraria && `x ${p.parteContraria}`].filter(Boolean).join(' · ')}</div>
                    </li>
                  ))}
                </ListaProcessos>
              )}
            </CardContent>
          </Card>
        </div>
      </Colunas>
    </Conteudo>
  );
}
