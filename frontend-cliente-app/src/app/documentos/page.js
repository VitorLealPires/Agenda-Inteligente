'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { FileText, Plus, Copy, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alerta, Carregando, Etiqueta, Vazio } from '@/components/ui/feedback';
import { CabecalhoPagina, Conteudo, LinkBotao } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCarregar } from '@/lib/hooks';
import { CATEGORIAS_MODELO, formatarData } from '@/lib/formatos';

const Lista = styled.ul`
  list-style: none;
  container-type: inline-size;
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.85rem 0;
    border-bottom: 1px solid var(--border);
  }
  li:last-child { border-bottom: none; }
  .nome { font-weight: 600; line-height: 1.4; }
  .nome svg { vertical-align: -2px; margin-right: 0.4rem; }
  .nome span { margin-left: 0.4rem; vertical-align: 1px; }
  .sub { font-size: 0.85rem; color: var(--texto-suave); margin-top: 0.15rem; }
  .acoes { display: flex; gap: 0.4rem; flex-shrink: 0; }
  @container (max-width: 560px) {
    li { flex-direction: column; align-items: stretch; }
    .acoes { flex-wrap: wrap; }
  }
`;

function Modelo({ m, children }) {
  return (
    <li>
      <div>
        <div className="nome">
          <FileText size={16} /> {m.nome} <Etiqueta>{CATEGORIAS_MODELO[m.categoria] || m.categoria}</Etiqueta>
        </div>
        {m.descricao && <div className="sub">{m.descricao}</div>}
        {!m.padrao && m.updatedAt && (
          <div className="sub">Atualizado em {formatarData(m.updatedAt)}{m.atualizadoPor?.nome ? ` por ${m.atualizadoPor.nome}` : ''}</div>
        )}
      </div>
      <div className="acoes">{children}</div>
    </li>
  );
}

export default function DocumentosPage() {
  const { usuario } = useAuth();
  const podeExcluir = usuario.papel !== 'assistente';
  const { dados, carregando, erro, recarregar } = useCarregar(() => api('/modelos'), []);
  const [erroAcao, setErroAcao] = useState('');

  const excluir = async (m) => {
    if (!window.confirm(`Excluir o modelo "${m.nome}"? Os documentos já impressos não são afetados.`)) return;
    try {
      await api(`/modelos/${m._id}`, { method: 'DELETE' });
      recarregar();
    } catch (e) {
      setErroAcao(e.message);
    }
  };

  return (
    <Conteudo $largura="960px">
      <CabecalhoPagina
        titulo="Documentos"
        subtitulo="Procurações, contratos e declarações preenchidos com os dados do cliente e do processo"
        acoes={(
          <>
            <LinkBotao href="/documentos/modelos/novo" $variante="outline"><Plus size={16} /> Novo modelo</LinkBotao>
            <LinkBotao href="/documentos/gerar"><FileText size={16} /> Gerar documento</LinkBotao>
          </>
        )}
      />
      <Alerta tipo="erro">{erro?.message || erroAcao}</Alerta>
      {carregando && <Carregando />}

      {dados && (
        <>
          <Card style={{ marginBottom: '1rem' }}>
            <CardHeader>
              <div>
                <CardTitle>Modelos do escritório</CardTitle>
                <CardDescription>Modelos criados ou adaptados por vocês.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {dados.escritorio.length === 0 ? (
                <Vazio>
                  Nenhum modelo próprio ainda. Use &quot;Copiar para editar&quot; em um modelo do sistema para adaptá-lo
                  ao jeito do escritório, ou crie um do zero.
                </Vazio>
              ) : (
                <Lista>
                  {dados.escritorio.map((m) => (
                    <Modelo key={m._id} m={m}>
                      <LinkBotao href={`/documentos/gerar?modelo=${m._id}`} $tamanho="sm">Gerar</LinkBotao>
                      <LinkBotao href={`/documentos/modelos/${m._id}`} $variante="outline" $tamanho="sm"><Pencil size={14} /> Editar</LinkBotao>
                      {podeExcluir && (
                        <Button size="sm" variant="ghost" onClick={() => excluir(m)} aria-label={`Excluir ${m.nome}`}>
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </Modelo>
                  ))}
                </Lista>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Modelos do sistema</CardTitle>
                <CardDescription>Pontos de partida. Revise o texto antes de usar e adapte ao seu caso.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Lista>
                {dados.padrao.map((m) => (
                  <Modelo key={m._id} m={m}>
                    <LinkBotao href={`/documentos/gerar?modelo=${m._id}`} $tamanho="sm">Gerar</LinkBotao>
                    <LinkBotao href={`/documentos/modelos/novo?copiar=${m._id}`} $variante="outline" $tamanho="sm">
                      <Copy size={14} /> Copiar para editar
                    </LinkBotao>
                  </Modelo>
                ))}
              </Lista>
            </CardContent>
          </Card>
        </>
      )}
    </Conteudo>
  );
}
