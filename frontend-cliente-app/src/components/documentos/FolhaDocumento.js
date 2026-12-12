'use client';

import { Fragment } from 'react';
import styled from 'styled-components';
import { formatarCpfCnpj, formatarTelefone } from '@/lib/formatos';

export const Folha = styled.article`
  background: #fff;
  color: #111;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 2.5rem 3rem;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 1rem;
  line-height: 1.7;
  @media (max-width: 600px) { padding: 1.5rem 1.1rem; font-size: 0.95rem; }
  @media print { border: none; padding: 0; font-size: 12pt; }

  .escritorio { text-align: center; border-bottom: 1px solid #ccc; padding-bottom: 0.9rem; margin-bottom: 1.75rem; }
  .escritorio h1 { font-size: 1.2rem; letter-spacing: 0.02em; }
  .escritorio p { font-size: 0.78rem; color: #555; line-height: 1.4; text-align: center; margin: 0.15rem 0 0; }
  h2 { text-align: center; font-size: 1.15rem; letter-spacing: 0.04em; margin: 0.25rem 0 1.5rem; }
  p { text-align: justify; margin: 0 0 1rem; }
  p.assinatura { text-align: center; margin-top: 2.25rem; break-inside: avoid; }
  .lacuna { background: #fff3c4; }
  @media print { .lacuna { background: none; } }
`;

// **negrito** → <strong>. A lacuna de dado que faltou (exatamente 10 "_", gerada
// pelo sistema) ganha destaque amarelo na tela; linhas de assinatura não.
function trechos(linha) {
  return linha.split(/(\*\*[^*]+\*\*|(?<!_)_{10}(?!_))/g).filter(Boolean).map((t, i) => {
    if (t.startsWith('**') && t.endsWith('**')) return <strong key={i}>{t.slice(2, -2)}</strong>;
    if (t === '__________') return <span key={i} className="lacuna">{t}</span>;
    return <Fragment key={i}>{t}</Fragment>;
  });
}

// O texto é dividido em blocos por linhas em branco. "# Título" vira título
// centralizado; blocos com linha de assinatura ficam centralizados.
export function TextoDocumento({ texto }) {
  const blocos = String(texto || '').replace(/\r/g, '').split(/\n\s*\n/);
  return blocos.map((bloco, i) => {
    const linhas = bloco.split('\n');
    if (linhas.length === 1 && linhas[0].startsWith('# ')) return <h2 key={i}>{trechos(linhas[0].slice(2))}</h2>;
    if (!bloco.trim()) return null;
    const assinatura = linhas.some((l) => /^_{15,}\s*$/.test(l.trim()));
    return (
      <p key={i} className={assinatura ? 'assinatura' : undefined}>
        {linhas.map((l, j) => (
          <Fragment key={j}>{j > 0 && <br />}{trechos(l)}</Fragment>
        ))}
      </p>
    );
  });
}

export function CabecalhoEscritorio({ escritorio: e }) {
  if (!e) return null;
  const end = e.endereco || {};
  const endereco = [
    [end.logradouro, end.numero].filter(Boolean).join(', '), end.bairro,
    [end.cidade || e.cidade, end.uf || e.uf].filter(Boolean).join('/'),
  ].filter(Boolean).join(' · ');
  const contato = [e.telefone && formatarTelefone(e.telefone), e.email, e.cnpj && `CNPJ ${formatarCpfCnpj(e.cnpj)}`]
    .filter(Boolean).join(' · ');
  return (
    <header className="escritorio">
      <h1>{e.nome}</h1>
      {endereco && <p>{endereco}</p>}
      {contato && <p>{contato}</p>}
    </header>
  );
}
