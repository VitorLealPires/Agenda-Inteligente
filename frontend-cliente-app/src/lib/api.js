// Único ponto de contato com o backend. Todas as telas usam `api(...)`.
// - coloca o token de login automaticamente
// - converte erros em ApiError com mensagem amigável e erros por campo
// - se a sessão expirar (401), limpa o login e manda para a tela de login

const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const CHAVE_TOKEN = 'token';

export class ApiError extends Error {
  constructor(status, message, detalhes = []) {
    super(message);
    this.status = status;
    this.detalhes = detalhes;
  }

  // { "endereco.cep": "CEP deve ter 8 dígitos." }
  get porCampo() {
    return Object.fromEntries(this.detalhes.map((d) => [d.campo, d.mensagem]));
  }
}

export const lerToken = () => (typeof window === 'undefined' ? null : localStorage.getItem(CHAVE_TOKEN));
export const salvarToken = (token) => localStorage.setItem(CHAVE_TOKEN, token);
export const apagarToken = () => localStorage.removeItem(CHAVE_TOKEN);

function montarUrl(caminho, query) {
  const url = new URL(`${BASE_URL}${caminho}`);
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });
  return url.toString();
}

export async function api(caminho, { method = 'GET', body, query, semRedirecionar = false } = {}) {
  const token = lerToken();
  let resposta;
  try {
    resposta = await fetch(montarUrl(caminho, query), {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Não foi possível falar com o servidor. Verifique sua internet e tente de novo (o servidor pode levar até 1 minuto para acordar).');
  }

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    if (resposta.status === 401 && token && !semRedirecionar) {
      apagarToken();
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.href = `/login?expirou=1&voltar=${encodeURIComponent(window.location.pathname)}`;
      }
    }
    throw new ApiError(resposta.status, dados.message || 'Algo deu errado. Tente novamente.', dados.detalhes || []);
  }
  return dados;
}
