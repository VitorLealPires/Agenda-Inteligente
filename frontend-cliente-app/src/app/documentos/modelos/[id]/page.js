'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import styled from 'styled-components';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Campo } from '@/components/ui/campo';
import { Alerta, Carregando, Girando } from '@/components/ui/feedback';
import { CabecalhoPagina, Conteudo } from '@/components/ui/pagina';
import { api } from '@/lib/api';
import { useFormulario } from '@/lib/hooks';
import { CATEGORIAS_MODELO } from '@/lib/formatos';

const Colunas = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 1rem;
  align-items: start;
  @media (max-width: 900px) { grid-template-columns: 1fr; }
`;

const Editor = styled(Textarea)`
  min-height: 55vh;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85rem;
  line-height: 1.5;
`;

const Variaveis = styled.div`
  position: sticky;
  top: calc(var(--header-height) + 1rem);
  max-height: calc(100vh - var(--header-height) - 2rem);
  overflow-y: auto;
  @media (max-width: 900px) { position: static; max-height: none; }
  h4 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--texto-suave); margin: 0.9rem 0 0.35rem; }
  h4:first-child { margin-top: 0; }
  button {
    display: block;
    width: 100%;
    text-align: left;
    background: none;
    border: 1px solid transparent;
    border-radius: var(--radius);
    padding: 0.35rem 0.5rem;
    cursor: pointer;
    color: var(--foreground);
    font-size: 0.82rem;
    &:hover { background: var(--accent); border-color: var(--border); }
    code { font-size: 0.78rem; color: var(--primary); }
    small { display: block; color: var(--texto-suave); }
  }
`;

const Ajuda = styled.ul`
  font-size: 0.82rem;
  color: var(--texto-suave);
  margin: 0 0 0.75rem 1.1rem;
  line-height: 1.6;
  code { color: var(--foreground); }
`;

const VAZIO = { nome: '', categoria: 'outro', descricao: '', conteudo: '' };

function EditarModelo() {
  const { id } = useParams();
  const params = useSearchParams();
  const router = useRouter();
  const novo = id === 'novo';
  const copiar = params.get('copiar');
  const form = useFormulario(VAZIO);
  const [variaveis, setVariaveis] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroCarregar, setErroCarregar] = useState('');
  const editor = useRef(null);

  useEffect(() => {
    const origem = novo ? copiar : id;
    Promise.all([api('/modelos'), origem ? api(`/modelos/${origem}`) : Promise.resolve(null)])
      .then(([lista, modelo]) => {
        setVariaveis(lista.variaveis);
        if (modelo) {
          form.setValores({
            nome: modelo.nome,
            categoria: modelo.categoria || 'outro',
            descricao: modelo.descricao || '',
            conteudo: modelo.conteudo,
          });
        }
      })
      .catch((e) => setErroCarregar(e.message))
      .finally(() => setCarregando(false));
  }, [id, copiar]); // eslint-disable-line react-hooks/exhaustive-deps

  // Insere a variável onde está o cursor.
  const inserir = (chave) => {
    const campo = editor.current;
    const marcador = `{{${chave}}}`;
    const atual = form.valores.conteudo;
    const inicio = campo?.selectionStart ?? atual.length;
    const fim = campo?.selectionEnd ?? atual.length;
    form.set('conteudo', atual.slice(0, inicio) + marcador + atual.slice(fim));
    requestAnimationFrame(() => {
      if (!campo) return;
      campo.focus();
      campo.selectionStart = campo.selectionEnd = inicio + marcador.length;
    });
  };

  const salvar = (e) => {
    e.preventDefault();
    form.enviar(async (v) => {
      const modelo = await api(novo ? '/modelos' : `/modelos/${id}`, { method: novo ? 'POST' : 'PUT', body: v });
      router.push(novo ? `/documentos/modelos/${modelo._id}?salvo=1` : '/documentos');
    });
  };

  if (carregando) return <Conteudo><Carregando /></Conteudo>;

  const grupos = variaveis.reduce((acc, v) => ({ ...acc, [v.grupo]: [...(acc[v.grupo] || []), v] }), {});

  return (
    <Conteudo>
      <CabecalhoPagina
        titulo={novo ? (copiar ? 'Copiar modelo' : 'Novo modelo') : 'Editar modelo'}
        subtitulo="Escreva o texto e clique nas variáveis à direita para inserir os dados que entram sozinhos."
        voltar={{ href: '/documentos', texto: 'Documentos' }}
      />
      <Alerta tipo="erro">{erroCarregar || form.erroGeral}</Alerta>
      {params.get('salvo') && !form.erroGeral && <Alerta tipo="sucesso">Modelo salvo. Ele já aparece na lista de documentos.</Alerta>}

      <form onSubmit={salvar} noValidate>
        <Colunas>
          <Card>
            <CardContent style={{ paddingTop: '1.25rem' }}>
              <Campo rotulo="Nome" obrigatorio erro={form.erros.nome} htmlFor="nome">
                <Input id="nome" {...form.campo('nome')} maxLength={120} />
              </Campo>
              <Campo rotulo="Tipo" htmlFor="categoria">
                <Select id="categoria" {...form.campo('categoria')}>
                  {Object.entries(CATEGORIAS_MODELO).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
                </Select>
              </Campo>
              <Campo rotulo="Descrição" dica="Opcional: quando usar este modelo." erro={form.erros.descricao} htmlFor="descricao">
                <Input id="descricao" {...form.campo('descricao')} maxLength={300} />
              </Campo>
              <Campo rotulo="Texto do modelo" obrigatorio erro={form.erros.conteudo} htmlFor="conteudo">
                <Ajuda>
                  <li><code># Título</code> no começo da linha: título centralizado</li>
                  <li><code>**texto**</code>: negrito · linha em branco: novo parágrafo</li>
                  <li><code>{'{{#se processo.numero}}…{{/se}}'}</code>: o trecho só aparece se houver o dado</li>
                </Ajuda>
                <Editor id="conteudo" ref={editor} {...form.campo('conteudo')} />
              </Campo>
              <Button type="submit" disabled={form.enviando}>
                {form.enviando ? <Girando size={16} /> : <Save size={16} />} Salvar modelo
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Variáveis</CardTitle></CardHeader>
            <CardContent>
              <Variaveis>
                {Object.entries(grupos).map(([grupo, lista]) => (
                  <div key={grupo}>
                    <h4>{grupo}</h4>
                    {lista.map((v) => (
                      <button key={v.chave} type="button" onClick={() => inserir(v.chave)} title="Clique para inserir no texto">
                        <code>{`{{${v.chave}}}`}</code>
                        <small>{v.descricao}</small>
                      </button>
                    ))}
                  </div>
                ))}
              </Variaveis>
            </CardContent>
          </Card>
        </Colunas>
      </form>
    </Conteudo>
  );
}

export default function EditarModeloPage() {
  return <Suspense><EditarModelo /></Suspense>;
}
