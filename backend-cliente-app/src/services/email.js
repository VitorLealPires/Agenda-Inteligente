// Envio de e-mails pela API do Brevo (https://developers.brevo.com/reference/sendtransacemail).
// Usa HTTPS e não SMTP, porque o plano grátis do Render bloqueia as portas de SMTP.
const URL_BREVO = 'https://api.brevo.com/v3/smtp/email';

// Devolve uma função enviar({ para, nome, assunto, html, texto }) ou null se o e-mail
// não estiver configurado (sem BREVO_API_KEY).
function criarEnviador({ brevoApiKey, remetente, nomeRemetente } = {}, { fetch: buscar = fetch } = {}) {
  if (!brevoApiKey || !remetente) return null;

  return async function enviar({ para, nome, assunto, html, texto }) {
    const resposta = await buscar(URL_BREVO, {
      method: 'POST',
      headers: { 'api-key': brevoApiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: remetente, name: nomeRemetente },
        to: [{ email: para, ...(nome && { name: nome }) }],
        subject: assunto,
        htmlContent: html,
        textContent: texto,
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!resposta.ok) {
      const corpo = await resposta.text().catch(() => '');
      const err = new Error(`Brevo respondeu ${resposta.status}: ${corpo.slice(0, 300)}`);
      err.status = resposta.status;
      throw err;
    }
    return resposta.json().catch(() => ({}));
  };
}

module.exports = { criarEnviador, URL_BREVO };
