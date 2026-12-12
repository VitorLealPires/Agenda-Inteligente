'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import styled from 'styled-components';
import { FileText, Printer, Pencil, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, Textarea } from '@/components/ui/input';
import { Campo, Caixa } from '@/components/ui/campo';
import { Alerta, Carregando, Girando } from '@/components/ui/feedback';
import { CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import SeletorCliente from '@/components/clientes/SeletorCliente';
import SeletorProcesso from '@/components/processos/SeletorProcesso';
import { Folha, TextoDocumento, CabecalhoEscritorio } from '@/components/documentos/FolhaDocumento';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCarregar } from '@/lib/hooks';
import { useUsuarios } from '@/lib/usuarios';

const Grade = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 0 1rem;
`;

const Advogados = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1.25rem;
`;

const BarraAcoes = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin: 1.25rem 0 0.75rem;
  h2 { font-size: 1.05rem; }
  .botoes { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; }
`;

const Faltando = styled.ul`
  margin: 0.35rem 0 0 1.1rem;
  font-size: 0.85rem;
`;

const EditorTexto = styled(Textarea)`
  min-height: 60vh;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85rem;
  line-height: 1.5;
`;

function GerarDocumento() {
  const params = useSearchParams();
  const { escritorio } = useAuth();
  const usuarios = useUsuarios();
  const { dados: modelos, erro: erroModelos } = useCarregar(() => api('/modelos'), []);

  const [modelo, setModelo] = useState(params.get('modelo') || '');
  const [cliente, setCliente] = useState(params.get('cliente') || '');
  const [processo, setProcesso] = useState(params.get('processo') || '');
  const [advogados, setAdvogados] = useState([]);
  const [resultado, setResultado] = useState(null);
  const [texto, setTexto] = useState('');
  const [editando, setEditando] = useState(false);
  const [comCabecalho, setComCabecalho] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState(null);
  const gerouAuto = useRef(false);

  const advogadosDisponiveis = usuarios.filter((u) => u.ativo !== false && u.papel !== 'assistente');

  const gerar = async () => {
    setErro(null);
    if (!modelo) { setErro({ message: 'Escolha o modelo.' }); return; }
    if (!cliente && !processo) { setErro({ message: 'Escolha o cliente ou o processo.' }); return; }
    setGerando(true);
    try {
      const r = await api(`/modelos/${modelo}/gerar`, {
        method: 'POST',
        body: { cliente: processo ? undefined : cliente, processo: processo || undefined, advogados: advogados.length ? advogados : undefined },
      });
      setResultado(r);
      setTexto(r.texto);
      setEditando(false);
    } catch (e) {
      setErro(e);
      setResultado(null);
    } finally {
      setGerando(false);
    }
  };

  // Veio de um processo/cliente com o modelo escolhido: gera direto.
  useEffect(() => {
    if (gerouAuto.current || !modelos) return;
    if (modelo && (cliente || processo)) {
      gerouAuto.current = true;
      gerar();
    }
  }, [modelos]); // eslint-disable-line react-hooks/exhaustive-deps

  // O nome do PDF salvo pelo navegador vem do título da página.
  useEffect(() => {
    if (!resultado) return undefined;
    const anterior = document.title;
    document.title = resultado.titulo;
    return () => { document.title = anterior; };
  }, [resultado]);

  const alternarAdvogado = (id) => setAdvogados((lista) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]));

  if (!modelos && !erroModelos) return <Conteudo><Carregando /></Conteudo>;

  return (
    <Conteudo $largura="900px">
      <div className="nao-imprimir">
        <CabecalhoPagina
          titulo="Gerar documento"
          subtitulo="Escolha o modelo e o cliente. Os dados entram sozinhos; o que faltar fica em branco para completar."
          voltar={{ href: '/documentos', texto: 'Documentos' }}
        />
        <Alerta tipo="erro">{erroModelos?.message}</Alerta>

        <Card>
          <CardContent style={{ paddingTop: '1.25rem' }}>
            <Grade>
              <Campo rotulo="Modelo" obrigatorio htmlFor="modelo">
                <Select id="modelo" value={modelo} onChange={(e) => setModelo(e.target.value)}>
                  <option value="">Escolha…</option>
                  {modelos?.escritorio.length > 0 && (
                    <optgroup label="Do escritório">
                      {modelos.escritorio.map((m) => <option key={m._id} value={m._id}>{m.nome}</option>)}
                    </optgroup>
                  )}
                  <optgroup label="Do sistema">
                    {modelos?.padrao.map((m) => <option key={m._id} value={m._id}>{m.nome}</option>)}
                  </optgroup>
                </Select>
              </Campo>
              <Campo rotulo="Processo" dica="Opcional. Traz número, vara, parte contrária e honorários.">
                <SeletorProcesso valor={processo} onChange={setProcesso} />
              </Campo>
            </Grade>
            {!processo && (
              <Campo rotulo="Cliente" obrigatorio erro={erro?.porCampo?.cliente}>
                <SeletorCliente valor={cliente} onChange={setCliente} />
              </Campo>
            )}
            {advogadosDisponiveis.length > 0 && (
              <Campo rotulo="Advogados que assinam" dica="Sem marcar ninguém, entram os responsáveis pelo processo (ou você).">
                <Advogados>
                  {advogadosDisponiveis.map((u) => (
                    <Caixa key={u._id}>
                      <input type="checkbox" checked={advogados.includes(u._id)} onChange={() => alternarAdvogado(u._id)} />
                      {u.nome}
                    </Caixa>
                  ))}
                </Advogados>
              </Campo>
            )}
            <Alerta tipo="erro">{erro && !erro.porCampo?.cliente ? erro.message : ''}</Alerta>
            <Button onClick={gerar} disabled={gerando}>
              {gerando ? <Girando size={16} /> : <FileText size={16} />} Gerar documento
            </Button>
          </CardContent>
        </Card>
      </div>

      {resultado && (
        <>
          <div className="nao-imprimir">
            {(resultado.avisos.length > 0 || resultado.faltando.length > 0 || resultado.desconhecidas.length > 0) && (
              <div style={{ marginTop: '1rem' }}>
                {resultado.avisos.map((a) => <Alerta key={a} tipo="aviso">{a}</Alerta>)}
                {resultado.faltando.length > 0 && (
                  <Alerta tipo="aviso">
                    Ficaram em branco (marcados em amarelo) para completar à mão ou no cadastro:
                    <Faltando>{resultado.faltando.map((f) => <li key={f.chave}>{f.nome}</li>)}</Faltando>
                  </Alerta>
                )}
                {resultado.desconhecidas.length > 0 && (
                  <Alerta tipo="aviso">
                    Variáveis que o sistema não conhece (confira a grafia no modelo): {resultado.desconhecidas.map((d) => `{{${d}}}`).join(', ')}
                  </Alerta>
                )}
              </div>
            )}
            <BarraAcoes>
              <h2>{resultado.titulo}</h2>
              <div className="botoes">
                <Caixa>
                  <input type="checkbox" checked={comCabecalho} onChange={(e) => setComCabecalho(e.target.checked)} />
                  Cabeçalho do escritório
                </Caixa>
                <Button variant="outline" onClick={() => setEditando((v) => !v)}>
                  {editando ? <><Eye size={16} /> Ver documento</> : <><Pencil size={16} /> Editar texto</>}
                </Button>
                <Button onClick={() => { setEditando(false); setTimeout(() => window.print(), 50); }}>
                  <Printer size={16} /> Imprimir ou salvar em PDF
                </Button>
              </div>
            </BarraAcoes>
          </div>

          {editando ? (
            <Card className="nao-imprimir">
              <CardHeader><CardTitle>Editar só este documento</CardTitle></CardHeader>
              <CardContent>
                <p style={{ fontSize: '0.85rem', color: 'var(--texto-suave)', marginBottom: '0.5rem' }}>
                  As mudanças valem só para esta impressão; o modelo não muda. Use **texto** para negrito e deixe uma
                  linha em branco entre parágrafos.
                </p>
                <EditorTexto value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Texto do documento" />
              </CardContent>
            </Card>
          ) : (
            <Folha>
              {comCabecalho && <CabecalhoEscritorio escritorio={escritorio} />}
              <TextoDocumento texto={texto} />
            </Folha>
          )}
        </>
      )}
    </Conteudo>
  );
}

export default function GerarDocumentoPage() {
  return <Suspense><GerarDocumento /></Suspense>;
}
