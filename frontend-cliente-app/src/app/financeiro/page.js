'use client';

import { useState } from 'react';
import styled from 'styled-components';
import {
  Plus, ChevronLeft, ChevronRight, TrendingUp, AlertTriangle, CheckCircle2, Layers,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Alerta, Carregando } from '@/components/ui/feedback';
import { Barra, CabecalhoPagina, Conteudo, Paginacao } from '@/components/ui/pagina';
import ListaLancamentos from '@/components/financeiro/ListaLancamentos';
import FormularioLancamento from '@/components/financeiro/FormularioLancamento';
import FormularioParcelamento from '@/components/financeiro/FormularioParcelamento';
import { api } from '@/lib/api';
import { useAtrasado, useCarregar } from '@/lib/hooks';
import { MESES, formatarMoeda, hojeIso } from '@/lib/formatos';

const Indicadores = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 1.25rem;
`;

const Indicador = styled(Card)`
  padding: 1rem 1.25rem;
  display: flex;
  gap: 0.85rem;
  align-items: center;
  .icone { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .icone.azul { background: var(--accent); color: var(--primary); }
  .icone.vermelho { background: var(--erro-fundo); color: var(--erro); }
  .icone.verde { background: var(--sucesso-fundo); color: var(--sucesso); }
  .valor { font-size: 1.3rem; font-weight: 700; }
  .rotulo { font-size: 0.8rem; color: var(--texto-suave); }
`;

const Mes = styled.div`
  display: flex;
  align-items: center;
  gap: 0.35rem;
  span { min-width: 9.5rem; text-align: center; font-weight: 600; }
`;

const LIMITE = 50;

export default function FinanceiroPage() {
  const hoje = hojeIso();
  const [mes, setMes] = useState({ ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) - 1, todos: false });
  const [situacao, setSituacao] = useState('');
  const [tipo, setTipo] = useState('receita');
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(1);
  const [modal, setModal] = useState(null);
  const buscaAtrasada = useAtrasado(busca);

  const de = mes.todos ? '' : `${mes.ano}-${String(mes.mes + 1).padStart(2, '0')}-01`;
  const ate = mes.todos ? '' : new Date(Date.UTC(mes.ano, mes.mes + 1, 0)).toISOString().slice(0, 10);

  const { dados, carregando, erro, recarregar } = useCarregar(
    () => api('/lancamentos', {
      query: {
        de, ate, situacao, tipo, busca: buscaAtrasada, pagina, limite: LIMITE,
        campoData: situacao === 'pago' ? 'pagoEm' : 'vencimento',
      },
    }),
    [de, ate, situacao, tipo, buscaAtrasada, pagina]
  );

  const mudarMes = (delta) => {
    setPagina(1);
    setMes((m) => {
      const d = new Date(Date.UTC(m.ano, m.mes + delta, 1));
      return { ano: d.getUTCFullYear(), mes: d.getUTCMonth(), todos: false };
    });
  };

  const t = dados?.totais?.[tipo] || { aberto: 0, atrasado: 0, pago: 0 };
  const periodo = mes.todos ? 'em todo o período' : `em ${MESES[mes.mes].toLowerCase()}`;

  return (
    <Conteudo>
      <CabecalhoPagina
        titulo="Financeiro"
        subtitulo="Honorários, parcelas, Pix e recibos"
        acoes={(
          <>
            <Button variant="outline" onClick={() => setModal('parcelar')}><Layers size={16} /> Gerar parcelas</Button>
            <Button onClick={() => setModal('novo')}><Plus size={16} /> Novo lançamento</Button>
          </>
        )}
      />

      <Barra>
        <Mes className="fixo">
          <Button variant="outline" size="sm" onClick={() => mudarMes(-1)} aria-label="Mês anterior" disabled={mes.todos}><ChevronLeft size={16} /></Button>
          <span>{mes.todos ? 'Todo o período' : `${MESES[mes.mes]} ${mes.ano}`}</span>
          <Button variant="outline" size="sm" onClick={() => mudarMes(1)} aria-label="Próximo mês" disabled={mes.todos}><ChevronRight size={16} /></Button>
          <Button variant="ghost" size="sm" onClick={() => { setPagina(1); setMes((m) => ({ ...m, todos: !m.todos })); }}>
            {mes.todos ? 'Ver por mês' : 'Ver tudo'}
          </Button>
        </Mes>
        <Select value={tipo} onChange={(e) => { setTipo(e.target.value); setPagina(1); }} aria-label="Tipo">
          <option value="receita">Receitas</option>
          <option value="despesa">Despesas</option>
          <option value="repasse">Repasses</option>
        </Select>
        <Select value={situacao} onChange={(e) => { setSituacao(e.target.value); setPagina(1); }} aria-label="Situação">
          <option value="">Todas as situações</option>
          <option value="pendente">A receber / a pagar</option>
          <option value="atrasado">Atrasados</option>
          <option value="aberto">Em aberto (no prazo)</option>
          <option value="pago">Pagos</option>
        </Select>
        <Input value={busca} onChange={(e) => { setBusca(e.target.value); setPagina(1); }} placeholder="Buscar por cliente ou descrição" aria-label="Buscar" />
      </Barra>

      <Indicadores>
        <Indicador>
          <div className="icone azul"><TrendingUp size={20} /></div>
          <div><div className="valor">{formatarMoeda(t.aberto)}</div><div className="rotulo">{tipo === 'receita' ? 'A receber' : 'A pagar'} {periodo} (no prazo)</div></div>
        </Indicador>
        <Indicador>
          <div className="icone vermelho"><AlertTriangle size={20} /></div>
          <div><div className="valor">{formatarMoeda(t.atrasado)}</div><div className="rotulo">Atrasado {periodo}</div></div>
        </Indicador>
        <Indicador>
          <div className="icone verde"><CheckCircle2 size={20} /></div>
          <div><div className="valor">{formatarMoeda(t.pago)}</div><div className="rotulo">{tipo === 'receita' ? 'Recebido' : 'Pago'} (vencimentos {periodo})</div></div>
        </Indicador>
      </Indicadores>

      <Alerta tipo="erro">{erro?.message}</Alerta>
      <Card>
        <CardContent style={{ paddingTop: '0.5rem', paddingBottom: '0.5rem' }}>
          {carregando && !dados ? <Carregando /> : (
            <ListaLancamentos
              lancamentos={dados?.itens || []}
              onAlterado={recarregar}
              vazio={`Nenhum lançamento ${periodo}.`}
            />
          )}
        </CardContent>
        {dados && <Paginacao pagina={pagina} limite={LIMITE} total={dados.total} onMudar={setPagina} />}
      </Card>

      {modal === 'novo' && <FormularioLancamento onFechar={() => setModal(null)} onSalvo={() => { setModal(null); recarregar(); }} />}
      {modal === 'parcelar' && <FormularioParcelamento onFechar={() => setModal(null)} onSalvo={() => { setModal(null); recarregar(); }} />}
    </Conteudo>
  );
}
