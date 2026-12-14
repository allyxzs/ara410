// exemplo.ts — página de demonstração embutida.
//
// Mistura violações reais (para o analisador encontrar) com um trecho
// conforme (para ele aprovar em silêncio). Os mesmos arquivos vivem em
// exemplo/ no repositório; um teste garante que não divergem.

import type { ArquivoFonte } from "./analisador.ts";

export const EXEMPLO_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Padaria Pão Dourado — encomendas</title>
<link rel="stylesheet" href="estilo.css">
</head>
<body>
<header>
  <h1>Padaria Pão Dourado</h1>
  <img src="fachada.jpg">
  <p class="apagado">Aberto todos os dias, das 6h às 20h.</p>
</header>
<main>
  <h3>Encomende seu bolo</h3>
  <form>
    <input id="nome" type="text" placeholder="Seu nome">
    <input id="telefone" type="tel" placeholder="(11) 90000-0000">
    <button class="botao-mini" tabindex="3">Enviar</button>
    <button class="icone" aria-oculto="sim" aria-hidden="talvez">×</button>
  </form>
  <p style="color: #999999; background-color: #ffffff">
    Promoção de terça: pão de queijo em dobro.
  </p>

  <!-- Trecho conforme: o analisador não deve apontar nada aqui. -->
  <h2>Como chegar</h2>
  <img src="mapa.png" alt="Mapa: a padaria fica na esquina da rua das Flores com a avenida Central">
  <img src="divisor.png" alt="">
  <form>
    <label for="email">E-mail para avisos</label>
    <input id="email" type="email">
    <label>Quantidade <input id="qtd" type="number" min="1"></label>
    <input id="busca" type="search" aria-label="Buscar no cardápio">
    <a class="menu" href="#cardapio">Ver o cardápio</a>
  </form>
  <p style="color: #1a1a1a; background-color: #ffffff">
    Rampa na entrada e cardápio em fonte ampliada, é só pedir.
  </p>
</main>
</body>
</html>
`;

export const EXEMPLO_CSS = `/* estilo.css — folha da Padaria Pão Dourado (exemplo do ARA 410) */

body {
  color: #222222;
  background-color: #ffffff;
}

/* Cinza claro demais sobre branco: reprova no contraste. */
.apagado {
  color: #aaaaaa;
  background-color: #ffffff;
}

/* Botão pequeno: 28px fica abaixo dos 44px recomendados. */
button.botao-mini {
  width: 28px;
  height: 28px;
  color: #ffffff;
  background-color: #8a5a00;
}

/* Ícone de fechar minúsculo: 16px reprova até no mínimo de 24px. */
button.icone {
  width: 16px;
  height: 16px;
}

/* Conforme: alvo generoso e contraste folgado. */
a.menu {
  display: inline-block;
  width: 160px;
  height: 48px;
  color: #14213d;
  background-color: #f7c948;
}

/* Texto grande tem mínimo menor (3:1) — e este passa. */
.chamada {
  font-size: 28px;
  font-weight: bold;
  color: #8a8a8a;
  background-color: #ffffff;
}
`;

export function fontesDoExemplo(): ArquivoFonte[] {
  return [
    { nome: "exemplo/pagina.html", conteudo: EXEMPLO_HTML },
    { nome: "exemplo/estilo.css", conteudo: EXEMPLO_CSS },
  ];
}
