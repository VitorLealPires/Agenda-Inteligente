// Permite instalar o sistema no celular como um app (PWA).
// Não guardamos páginas offline de propósito: os dados do escritório são sigilosos
// e devem vir sempre atualizados do servidor.
export default function manifest() {
  return {
    name: 'Agenda Inteligente',
    short_name: 'Agenda',
    description: 'Prazos, agenda, clientes, processos e honorários do escritório',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#1d4ed8',
    lang: 'pt-BR',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
