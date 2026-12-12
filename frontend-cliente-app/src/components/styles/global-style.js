"use client"

import { createGlobalStyle } from "styled-components"

const GlobalStyle = createGlobalStyle`
  :root {
    --background: #ffffff;
    --foreground: #1a1a1a;
    --texto-suave: #5f6b7a;
    --card-background: #f8f9fb;
    --primary: #1d4ed8;
    --primary-foreground: #ffffff;
    --secondary: #f1f3f6;
    --secondary-foreground: #1a1a1a;
    --accent: #e8efff;
    --border: #e2e8f0;
    --input: #d5dce6;
    --ring: #1d4ed8;
    --erro: #c53030;
    --erro-fundo: #fdecec;
    --sucesso: #1f7a43;
    --sucesso-fundo: #e5f6ec;
    --aviso: #92600a;
    --aviso-fundo: #fdf3dc;
    --radius: 0.5rem;
    --header-height: 60px;
    --sidebar-width: 250px;
  }

  .dark {
    --background: #121417;
    --foreground: #f1f3f5;
    --texto-suave: #9aa5b4;
    --card-background: #1b1e23;
    --primary: #5b8cff;
    --primary-foreground: #0b1020;
    --secondary: #262a31;
    --secondary-foreground: #f1f3f5;
    --accent: #1c2a4a;
    --border: #2b3038;
    --input: #363c46;
    --ring: #5b8cff;
    --erro: #ff7b7b;
    --erro-fundo: #3a1d1d;
    --sucesso: #6fd49a;
    --sucesso-fundo: #173323;
    --aviso: #f4c66b;
    --aviso-fundo: #3a2e14;
  }

  * {
    box-sizing: border-box;
    padding: 0;
    margin: 0;
  }

  html,
  body {
    max-width: 100vw;
    overflow-x: hidden;
    background-color: var(--background);
    color: var(--foreground);
  }

  a {
    color: inherit;
    text-decoration: none;
  }

  a.link {
    color: var(--primary);
    &:hover { text-decoration: underline; }
  }

  button, input, select, textarea {
    font-family: inherit;
  }

  :focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
  }

  /* Impressão (recibo): só o conteúdo, sem menu e cabeçalho. */
  @media print {
    aside, header, .nao-imprimir { display: none !important; }
    main { margin-left: 0 !important; }
    html, body { background: #fff !important; color: #000 !important; }
    @page { margin: 1.5cm; }
  }
`

export default GlobalStyle
