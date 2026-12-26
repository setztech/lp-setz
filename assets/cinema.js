/* SETZ: camada de cinema. Movimento de palco, luz, câmera e rolagem para as landing pages.
   Demonstração e documentação viva, com o HTML de cada efeito: cinema/index.html.

   COMO LIGAR NUMA PÁGINA (tudo com defer, nesta ordem, depois de config.js, site.js e motions.js)
     <link rel="stylesheet" href="../assets/cinema.css">
     <script src="../assets/vendor/gsap.min.js" defer></script>
     <script src="../assets/vendor/ScrollTrigger.min.js" defer></script>
     <script src="../assets/vendor/SplitText.min.js" defer></script>
     <script src="../assets/vendor/CustomEase.min.js" defer></script>
     <script src="../assets/vendor/lenis.min.js" defer></script>
     <script src="../assets/cinema.js" defer></script>

   EFEITOS: data-cine="nome" (vários separados por espaço, por exemplo data-cine="surgir ima")
     palco  camera  texto  texto-tinta  surgir  cascata  paralaxe  flutuar  luz  inclinar  ima
     holofote  numero  trilho  pilha  cortina  desenhar  faixa  telas

   CHAVES DA PÁGINA
     <html data-cine-rolagem="nativa">   desliga a rolagem suave (Lenis)
     <body data-cine-abertura>           entrada da página: navegação desce, título revela, palco sobe
     <body data-cine-progresso>          barra fina de leitura no topo
     <body data-cine-grao>               grão sutil por cima de tudo (só CSS)
     [data-cine-nav]                     a navegação fixa (sem ele, procura header/.topo fixo ou sticky)
     [data-lenis-prevent]                área com rolagem interna que a rolagem suave deve respeitar
     ?cine=reduzido no endereço          força o modo de movimento reduzido, para conferência

   REGRAS
   - Sem GSAP, sem JavaScript ou com prefers-reduced-motion: reduce, nada anima, nada fica preso e todo o
     conteúdo aparece no estado final. O CSS nunca esconde nada sozinho: quem prepara o estado inicial é
     este arquivo, de forma síncrona, e marca <html class="cine-pronto"> (ou "cine-reduzido").
   - camera e trilho prendem a seção (pin). Não ponha nenhum dos dois dentro de um ancestral com
     transform, filter, perspective ou will-change: isso quebra o position: fixed do pin.
     Nem dentro de [data-cine="cortina"], [data-cine="surgir"] ou [data-cine="pilha"].
   - Um elemento não pode receber dois efeitos que mexem no mesmo eixo (surgir + paralaxe, flutuar + ima).
     Aninhe: o de fora leva um, o de dentro leva o outro.
   - Abaixo de 768 px ou em tela de toque: sem Lenis, sem ponteiro (flutuar, inclinar, ima, holofote),
     a câmera vira uma sequência de recortes e o trilho vira carrossel nativo.

   GLOBAL: window.SETZCine = { iniciar(raiz), atualizar(), lenis }
     iniciar(elemento)  liga os efeitos de conteúdo criado depois
     atualizar()        recalcula posições depois de mudar a altura da página por código */
(function () {
  'use strict';

  const temJanela = typeof window !== 'undefined' && typeof document !== 'undefined';

  /* ---------- Funções puras (testadas em tests/cinema.test.js) ---------- */

  const limitar = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));
  const arredondar = (valor) => Math.round(valor * 1e4) / 1e4;
  const doisDigitos = (n) => String(n).padStart(2, '0');

  function numero(texto, padrao) {
    if (texto === undefined || texto === null || String(texto).trim() === '') return padrao;
    const valor = Number(texto);
    return Number.isFinite(valor) ? valor : padrao;
  }

  /** "x,y,l,a" em % da foto vira { x, y, l, a }, cortado nas bordas. Qualquer outra coisa vira null. */
  function lerFoco(texto) {
    if (typeof texto !== 'string') return null;
    const partes = texto.split(',').map((p) => p.trim());
    if (partes.length !== 4 || partes.some((p) => p === '' || !Number.isFinite(Number(p)))) return null;
    const [x, y, l, a] = partes.map(Number);
    if (l <= 0 || a <= 0) return null;
    const esquerda = Math.max(0, x);
    const topo = Math.max(0, y);
    const direita = Math.min(100, x + l);
    const base = Math.min(100, y + a);
    if (direita <= esquerda || base <= topo) return null;
    return { x: esquerda, y: topo, l: arredondar(direita - esquerda), a: arredondar(base - topo) };
  }

  /** Escala e deslocamento (origem no canto 0 0) que põem o foco no meio da janela, sem mostrar fora da foto.
      janela = { largura, altura }. opcoes.imagem = tamanho da foto em escala 1 (padrão: o da janela). */
  function enquadrar(foco, janela, opcoes = {}) {
    const imagem = opcoes.imagem || janela;
    const margem = opcoes.margem ?? 0.16;
    const cobre = Math.max(janela.largura / imagem.largura, janela.altura / imagem.altura);
    const maxima = Math.max(cobre, opcoes.escalaMax ?? 2.6);
    const larguraFoco = (foco.l / 100) * imagem.largura;
    const alturaFoco = (foco.a / 100) * imagem.altura;
    const cabe = Math.min(
      (janela.largura * (1 - 2 * margem)) / larguraFoco,
      (janela.altura * (1 - 2 * margem)) / alturaFoco,
    );
    const escala = limitar(cabe, cobre, maxima);
    const centroX = ((foco.x + foco.l / 2) / 100) * imagem.largura;
    const centroY = ((foco.y + foco.a / 2) / 100) * imagem.altura;
    return {
      escala,
      x: limitar(janela.largura / 2 - centroX * escala, janela.largura - imagem.largura * escala, 0),
      y: limitar(janela.altura / 2 - centroY * escala, janela.altura - imagem.altura * escala, 0),
    };
  }

  /** Onde o foco cai na janela depois que a câmera (resultado de enquadrar) se move. */
  function projetar(foco, camera, imagem) {
    return {
      x: (foco.x / 100) * imagem.largura * camera.escala + camera.x,
      y: (foco.y / 100) * imagem.altura * camera.escala + camera.y,
      largura: (foco.l / 100) * imagem.largura * camera.escala,
      altura: (foco.a / 100) * imagem.altura * camera.escala,
    };
  }

  function formatarNumero(valor, casas = 0) {
    const n = Number.isFinite(Number(valor)) ? Number(valor) : 0;
    const c = limitar(Math.round(numero(casas, 0)), 0, 6);
    return n.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
  }

  /** Recebe { ate, casas, prefixo, sufixo } e devolve o texto final e as partes: dígito rola, o resto fica. */
  function montarNumero(dados) {
    const ate = dados.ate ?? '0';
    const casas = numero(dados.casas, (String(ate).split('.')[1] || '').length);
    const texto = (dados.prefixo || '') + formatarNumero(ate, casas) + (dados.sufixo || '');
    const partes = [...texto].map((letra) => ({ texto: letra, digito: /\d/.test(letra) ? Number(letra) : null }));
    return { texto, partes };
  }

  /** Qual foco vale num instante da linha do tempo: o último cujo marco já passou. */
  function indiceDoFoco(tempo, marcos) {
    let indice = 0;
    marcos.forEach((marco, i) => { if (tempo >= marco) indice = i; });
    return indice;
  }

  /** Devolve escolher(indice): só chama aoTrocar(de, para) quando o foco muda de verdade.
      Pedir o mesmo foco de novo, ou um índice que não existe, não faz nada. */
  function criarSeletor(aoTrocar, total, inicial = 0) {
    let atual = inicial;
    return function escolher(indice) {
      if (!Number.isInteger(indice) || indice < 0 || indice >= total || indice === atual) return;
      const anterior = atual;
      atual = indice;
      aoTrocar(anterior, indice);
    };
  }

  /* ---------- Estado ---------- */

  const CONDICOES = {
    largo: '(min-width: 768px) and (hover: hover) and (pointer: fine)',
    estreito: '(max-width: 767.98px), (hover: none), (pointer: coarse)',
  };
  const TRACOS = 'path, line, polyline, polygon, circle, ellipse, rect';

  let gsap = null;
  let ScrollTrigger = null;
  let SplitText = null;
  let CURVA = 'expo.out';
  let CURVA_IDA_VOLTA = 'power3.inOut';
  let modo = 'desligado'; // 'vivo' | 'reduzido' | 'desligado'
  let mm = null;
  let lenis = null;
  let primeiraMontagem = true;
  const montados = temJanela && typeof WeakSet !== 'undefined' ? new WeakSet() : null;
  const api = { iniciar, atualizar, lenis: null };

  const raizHtml = () => document.documentElement;

  function movimentoReduzido() {
    const forcado = /[?&]cine=reduzido(&|$)/.test((window.location && window.location.search) || '');
    return forcado || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function quandoPronto(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  }

  function criar(tag, classe) {
    const el = document.createElement(tag);
    el.className = classe;
    el.setAttribute('aria-hidden', 'true');
    return el;
  }

  function alvosDe(raiz, seletor) {
    const lista = [...raiz.querySelectorAll(seletor)];
    if (raiz.matches && raiz.matches(seletor)) lista.unshift(raiz);
    return lista;
  }

  function acharNav() {
    const marcada = document.querySelector('[data-cine-nav]');
    if (marcada) return marcada;
    return [...document.querySelectorAll('body > header, body > nav, .topo')]
      .find((el) => ['fixed', 'sticky'].includes(window.getComputedStyle(el).position)) || null;
  }

  function medirNav() {
    const nav = acharNav();
    const altura = nav ? nav.offsetHeight : 0;
    raizHtml().style.setProperty('--cine-nav', `${altura}px`);
    return altura;
  }

  /** O [data-abas] que envolve as telas ou, se elas ficam ao lado, o mais próximo subindo na página. */
  function conteinerDeAbas(el) {
    const envolve = el.closest('[data-abas]');
    if (envolve) return envolve;
    for (let pai = el.parentElement; pai && pai !== document.body; pai = pai.parentElement) {
      const vizinho = pai.querySelector('[data-abas]');
      if (vizinho) return vizinho;
    }
    return null;
  }

  /* ---------- Ponteiro: um ouvinte só para a página inteira ---------- */

  const ponteiro = { ouvintes: new Set(), ligado: false };

  function aoMoverPonteiro(evento) {
    const x = (evento.clientX / window.innerWidth) * 2 - 1;
    const y = (evento.clientY / window.innerHeight) * 2 - 1;
    ponteiro.ouvintes.forEach((ouvinte) => ouvinte(x, y));
  }

  function ouvirPonteiro(ouvinte, cena) {
    if (!ponteiro.ligado) {
      window.addEventListener('pointermove', aoMoverPonteiro, { passive: true });
      ponteiro.ligado = true;
    }
    ponteiro.ouvintes.add(ouvinte);
    cena.limpezas.push(() => ponteiro.ouvintes.delete(ouvinte));
  }

  function ouvir(el, tipo, fn, cena) {
    el.addEventListener(tipo, fn, { passive: true });
    cena.limpezas.push(() => el.removeEventListener(tipo, fn));
  }

  /* ---------- Peças comuns ---------- */

  /** Na abertura da página, quem está na primeira tela entra em fila: no máximo 0,4 s de espera,
      que com a entrada mais longa (palco, 1,2 s) fecha a abertura em 1,6 s. */
  function atrasoDaAbertura(el, cena) {
    if (!cena.abertura || el.getBoundingClientRect().top > window.innerHeight) return 0;
    cena.fila += 1;
    return Math.min(cena.fila * 0.08, 0.4);
  }

  const atrasoDe = (el, cena) => numero(el.dataset.cineAtraso, 0) / 1000 + atrasoDaAbertura(el, cena);

  function entrada(gatilho, alvos, atraso, passo) {
    if (!alvos.length) return;
    const desfoque = alvos.length <= 8;
    const de = { opacity: 0, y: 40, scale: 0.98, willChange: 'transform, opacity' };
    const ate = {
      opacity: 1, y: 0, scale: 1, duration: 0.9, ease: CURVA, delay: atraso, stagger: passo, paused: true,
      clearProps: 'transform,opacity,filter,willChange',
    };
    if (desfoque) {
      de.filter = 'blur(8px)';
      ate.filter = 'blur(0px)';
    }
    gsap.set(alvos, de);
    const animacao = gsap.to(alvos, ate);
    ScrollTrigger.create({ trigger: gatilho, start: 'top 92%', once: true, onEnter: () => animacao.play() });
  }

  /* ---------- Efeitos. Cada um recebe (elemento, cena). cena = { largo, limpezas, abertura, fila } ---------- */

  const EFEITOS = {
    /* A moldura (primeiro filho) nasce inclinada em perspectiva e assenta com a rolagem. */
    palco(el, cena) {
      const tela = el.firstElementChild;
      if (!tela) return;
      const atraso = atrasoDe(el, cena);
      const halo = criar('span', 'cine-halo');
      const reflexo = criar('span', 'cine-reflexo');
      el.classList.add('cine-palco');
      tela.classList.add('cine-palco-tela');
      el.prepend(halo);
      tela.append(reflexo);
      cena.limpezas.push(() => {
        halo.remove();
        reflexo.remove();
        el.classList.remove('cine-palco');
        tela.classList.remove('cine-palco-tela');
      });

      const graus = numero(el.dataset.cineGraus, 24);
      gsap.set(el, { opacity: 0 });
      gsap.set(halo, { opacity: 0, scale: 0.8 });
      gsap.set(reflexo, { xPercent: -140 });
      gsap.set(tela, {
        transformPerspective: 1400, transformOrigin: '50% 100%', rotationX: graus, scale: 0.9, y: 0, yPercent: 8,
        willChange: 'transform',
      });

      const chegada = gsap.timeline({ paused: true, delay: atraso })
        .to(el, { opacity: 1, duration: 0.8, ease: 'power2.out' }, 0)
        .to(tela, { yPercent: 0, duration: 1.1, ease: CURVA }, 0)
        .to(halo, { opacity: 1, scale: 1, duration: 1.1, ease: 'power2.out' }, 0.1)
        .to(reflexo, { xPercent: 360, duration: 1, ease: 'power2.inOut' }, 0.2)
        .set(reflexo, { autoAlpha: 0 });
      ScrollTrigger.create({ trigger: el, start: 'top 96%', once: true, onEnter: () => chegada.play() });

      gsap.to(tela, {
        rotationX: 0, scale: 1, y: 0, ease: 'none',
        scrollTrigger: {
          trigger: el, start: 'clamp(top 85%)', end: 'clamp(top 14%)', scrub: 0.7,
          onLeave: () => gsap.set(tela, { willChange: 'auto' }),
          onEnterBack: () => gsap.set(tela, { willChange: 'transform' }),
        },
      });
    },

    /* Seção presa: a câmera viaja pela foto, foco a foco. No celular, um recorte ampliado por foco. */
    camera(el, cena) {
      const quadro = el.querySelector('.cine-camera-quadro');
      const foto = quadro && quadro.querySelector('img');
      const lista = el.querySelector('.cine-focos');
      if (!foto || !lista) return;
      const itens = [...lista.children]
        .map((li) => ({ li, foco: lerFoco(li.dataset.foco) }))
        .filter((item) => item.foco);
      if (!itens.length) return;

      const proporcao = (numero(foto.getAttribute('width'), 0) || foto.naturalWidth || 16)
        / (numero(foto.getAttribute('height'), 0) || foto.naturalHeight || 10);
      const imagem = { largura: 100, altura: 100 / proporcao };
      const copiar = () => {
        const copia = foto.cloneNode(false);
        copia.removeAttribute('id');
        copia.removeAttribute('loading');
        copia.setAttribute('alt', '');
        copia.setAttribute('aria-hidden', 'true');
        return copia;
      };
      quadro.style.setProperty('--cine-prop', String(arredondar(proporcao)));
      cena.limpezas.push(() => quadro.style.removeProperty('--cine-prop'));

      if (!cena.largo) {
        const janela = { largura: 100, altura: 75 };
        const recortes = itens.map(({ li, foco }) => {
          const recorte = criar('span', 'cine-recorte');
          const copia = copiar();
          const c = enquadrar(foco, janela, { imagem, margem: 0.1, escalaMax: 4 });
          copia.style.transform = `translate(${arredondar(c.x)}%, ${arredondar((c.y / imagem.altura) * 100)}%) scale(${arredondar(c.escala)})`;
          recorte.append(copia);
          li.prepend(recorte);
          entrada(li, [li], 0, 0);
          return recorte;
        });
        el.classList.add('cine-camera--serie');
        cena.limpezas.push(() => {
          recortes.forEach((r) => r.remove());
          el.classList.remove('cine-camera--serie');
        });
        return;
      }

      const sombra = criar('span', 'cine-camera-sombra');
      const anel = criar('span', 'cine-camera-anel');
      const janelaClara = criar('span', 'cine-camera-janela');
      const copia = copiar();
      const contador = criar('p', 'cine-camera-contador');
      const atual = criar('span', 'cine-camera-atual');
      const barra = criar('span', 'cine-camera-barra');
      const enchimento = criar('span', 'cine-camera-enchimento');
      janelaClara.append(copia);
      quadro.append(sombra, anel, janelaClara);
      barra.append(enchimento);
      atual.textContent = '01';
      contador.append(atual, ` / ${doisDigitos(itens.length)}`, barra);
      lista.after(contador);
      el.classList.add('cine-camera--viva');

      const fotos = [foto, copia];
      const lis = itens.map((item) => item.li);
      const ABERTA = { '--cine-t': 0, '--cine-r': 0, '--cine-b': 0, '--cine-l': 0 };
      const zoom = numero(el.dataset.cineZoom, 2.6);
      const FOLGA = 1.2; // respiro do recorte de luz em volta do foco, em % da largura do quadro
      const planos = itens.map(({ foco }) => {
        const c = enquadrar(foco, imagem, { escalaMax: zoom });
        const r = projetar(foco, c, imagem);
        const pct = (v) => (v / imagem.altura) * 100;
        return {
          camera: { xPercent: c.x, yPercent: pct(c.y), scale: c.escala },
          luz: {
            '--cine-t': Math.max(0, pct(r.y) - FOLGA * proporcao),
            '--cine-l': Math.max(0, r.x - FOLGA),
            '--cine-b': Math.max(0, 100 - pct(r.y + r.altura) - FOLGA * proporcao),
            '--cine-r': Math.max(0, 100 - (r.x + r.largura) - FOLGA),
          },
        };
      });

      gsap.set(fotos, { transformOrigin: '0 0', xPercent: 0, yPercent: 0, scale: 1 });
      gsap.set(quadro, ABERTA);
      gsap.set([sombra, anel], { opacity: 0 });
      gsap.set(lis.slice(1), { opacity: 0 });
      gsap.set(enchimento, { scaleX: 1 / itens.length, transformOrigin: '0 50%' });

      const trocar = criarSeletor((anterior, indice) => {
        const sai = lis[anterior];
        const entra = lis[indice];
        const subindo = indice > anterior;
        lis.forEach((li) => { if (li !== sai && li !== entra) gsap.set(li, { opacity: 0 }); });
        gsap.to(sai, { opacity: 0, y: subindo ? -16 : 16, filter: 'blur(4px)', duration: 0.28, ease: 'power2.in', overwrite: true });
        gsap.fromTo(entra,
          { opacity: 0, y: subindo ? 20 : -20, filter: 'blur(4px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.6, ease: CURVA, delay: 0.14, overwrite: true });
        atual.textContent = doisDigitos(indice + 1);
        gsap.to(enchimento, { scaleX: (indice + 1) / itens.length, duration: 0.6, ease: CURVA, overwrite: true });
      }, itens.length);

      // A legenda segue o tempo real da linha, que chega atrasado em relação à rolagem por causa do scrub.
      // Por isso a conferência roda a cada quadro da linha, e de novo quando o scrub assenta e no refresh.
      const VIAGEM = 1;
      const PAUSA = 0.75;
      const marcos = [];
      const sincronizar = () => trocar(indiceDoFoco(linha.time(), marcos));
      const linha = gsap.timeline({ defaults: { duration: VIAGEM, ease: CURVA_IDA_VOLTA }, onUpdate: sincronizar });
      let t = 0.1;
      planos.forEach((plano, i) => {
        marcos.push(i ? t + VIAGEM * 0.45 : 0);
        linha.to(fotos, plano.camera, t).to(quadro, plano.luz, t);
        if (i === 0) linha.to(sombra, { opacity: 0.74 }, t).to(anel, { opacity: 1, duration: 0.4 }, t + 0.6);
        t += VIAGEM + PAUSA;
      });
      linha.to(fotos, { xPercent: 0, yPercent: 0, scale: 1 }, t)
        .to(quadro, ABERTA, t)
        .to(sombra, { opacity: 0 }, t)
        .to(anel, { opacity: 0, duration: 0.3 }, t)
        .to({}, { duration: 0.15 });

      ScrollTrigger.create({
        animation: linha,
        trigger: el,
        pin: true,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * (itens.length * 0.8 + 0.7))}`,
        scrub: 0.8,
        anticipatePin: 1,
        onUpdate: sincronizar,
        onScrubComplete: sincronizar,
        onRefresh: sincronizar,
        onToggle: (self) => gsap.set(fotos, { willChange: self.isActive ? 'transform' : 'auto' }),
      });

      cena.limpezas.push(() => {
        gsap.killTweensOf([...lis, enchimento]);
        gsap.set(lis, { clearProps: 'opacity,transform,filter' });
        [sombra, anel, janelaClara, contador].forEach((peca) => peca.remove());
        el.classList.remove('cine-camera--viva');
      });
    },

    /* Linhas (ou palavras) sobem de dentro de uma máscara. */
    texto(el, cena) {
      if (!SplitText) return;
      const porPalavra = el.dataset.cineTexto === 'palavras';
      const atraso = atrasoDe(el, cena);
      let tocou = false;
      let animacao = null;
      const divisao = SplitText.create(el, {
        type: porPalavra ? 'words' : 'lines',
        mask: porPalavra ? 'words' : 'lines',
        linesClass: 'cine-linha',
        wordsClass: 'cine-palavra',
        autoSplit: true,
        onSplit(self) {
          animacao = gsap.from(porPalavra ? self.words : self.lines, {
            yPercent: 112, duration: 1, ease: CURVA, stagger: porPalavra ? 0.035 : 0.09,
            delay: tocou ? 0 : atraso, paused: !tocou,
          });
          return animacao;
        },
      });
      ScrollTrigger.create({
        trigger: el,
        start: 'top 92%',
        once: true,
        onEnter() {
          tocou = true;
          if (animacao) animacao.play();
        },
      });
      cena.limpezas.push(() => divisao.revert());
    },

    /* Parágrafo grande: as palavras acendem conforme a rolagem. */
    'texto-tinta'(el, cena) {
      if (!SplitText) return;
      const divisao = SplitText.create(el, {
        type: 'words',
        wordsClass: 'cine-palavra',
        autoSplit: true,
        onSplit: (self) => gsap.fromTo(self.words, { opacity: 0.16 }, {
          opacity: 1, ease: 'none', stagger: 0.12,
          scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 50%', scrub: 0.5 },
        }),
      });
      cena.limpezas.push(() => divisao.revert());
    },

    surgir(el, cena) {
      entrada(el, [el], atrasoDe(el, cena), 0);
    },

    cascata(el, cena) {
      entrada(el, [...el.children], atrasoDe(el, cena), numero(el.dataset.cinePasso, 90) / 1000);
    },

    /* Desloca com a rolagem. vel negativo sobe mais rápido que a página (frente); positivo atrasa (fundo). */
    paralaxe(el) {
      const vel = numero(el.dataset.cineVel, -0.15);
      gsap.to(el, {
        y: () => vel * window.innerHeight,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'clamp(top bottom)', end: 'bottom top', scrub: 0.4, invalidateOnRefresh: true },
      });
    },

    /* Camada que reage ao ponteiro, com profundidade em px. */
    flutuar(el, cena) {
      if (!cena.largo) return;
      const profundidade = numero(el.dataset.cineProf, 16);
      const x = gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3.out' });
      const y = gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3.out' });
      ouvirPonteiro((px, py) => {
        x(-px * profundidade);
        y(-py * profundidade);
      }, cena);
    },

    /* Fundo de palco. O desenho é todo CSS; aqui só o ponteiro e a pausa fora da tela. */
    luz(el, cena) {
      let naTela = false;
      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'bottom top',
        onToggle(self) {
          naTela = self.isActive;
          el.classList.toggle('cine-luz--fora', !naTela);
        },
      });
      cena.limpezas.push(() => el.classList.remove('cine-luz--fora'));
      if (!cena.largo) return;
      ouvirPonteiro((px, py) => {
        if (naTela) gsap.to(el, { '--cine-lx': px * 36, '--cine-ly': py * 22, duration: 1.2, ease: 'power2.out', overwrite: 'auto' });
      }, cena);
    },

    /* Moldura inclina em 3D atrás do ponteiro, com brilho especular. */
    inclinar(el, cena) {
      if (!cena.largo) return;
      const maximo = numero(el.dataset.cineGraus, 6);
      const brilho = criar('span', 'cine-brilho');
      const estatico = window.getComputedStyle(el).position === 'static';
      if (estatico) el.style.position = 'relative';
      el.append(brilho);
      gsap.set(el, { transformPerspective: 1100 });
      gsap.set(brilho, { opacity: 0 });
      const rx = gsap.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3.out' });
      const ry = gsap.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3.out' });
      ouvir(el, 'pointerenter', () => gsap.to(brilho, { opacity: 1, duration: 0.3, overwrite: true }), cena);
      ouvir(el, 'pointermove', (evento) => {
        const caixa = el.getBoundingClientRect();
        const px = limitar((evento.clientX - caixa.left) / caixa.width, 0, 1);
        const py = limitar((evento.clientY - caixa.top) / caixa.height, 0, 1);
        ry((px - 0.5) * 2 * maximo);
        rx(-(py - 0.5) * 2 * maximo);
        brilho.style.setProperty('--cine-bx', `${px * 100}%`);
        brilho.style.setProperty('--cine-by', `${py * 100}%`);
      }, cena);
      ouvir(el, 'pointerleave', () => {
        rx(0);
        ry(0);
        gsap.to(brilho, { opacity: 0, duration: 0.5, overwrite: true });
      }, cena);
      cena.limpezas.push(() => {
        gsap.killTweensOf(brilho);
        brilho.remove();
        if (estatico) el.style.position = '';
      });
    },

    /* Botão puxado alguns px na direção do ponteiro. .cine-ima-rotulo dentro dele anda um pouco mais. */
    ima(el, cena) {
      if (!cena.largo) return;
      const forca = numero(el.dataset.cineForca, 0.28);
      const rotulo = el.querySelector('.cine-ima-rotulo');
      const mover = (alvo) => alvo && {
        x: gsap.quickTo(alvo, 'x', { duration: 0.45, ease: 'power3.out' }),
        y: gsap.quickTo(alvo, 'y', { duration: 0.45, ease: 'power3.out' }),
      };
      const botao = mover(el);
      const texto = mover(rotulo);
      const ir = (dx, dy) => {
        botao.x(dx);
        botao.y(dy);
        if (texto) {
          texto.x(dx * 0.4);
          texto.y(dy * 0.4);
        }
      };
      ouvir(el, 'pointermove', (evento) => {
        const caixa = el.getBoundingClientRect();
        ir(
          limitar((evento.clientX - caixa.left - caixa.width / 2) * forca, -10, 10),
          limitar((evento.clientY - caixa.top - caixa.height / 2) * forca, -8, 8),
        );
      }, cena);
      ouvir(el, 'pointerleave', () => ir(0, 0), cena);
    },

    /* Grupo em que a borda e um brilho de cada filho seguem o ponteiro (--cine-mx / --cine-my). */
    holofote(el, cena) {
      if (!cena.largo) return;
      const itens = [...el.children];
      ouvir(el, 'pointerenter', () => el.classList.add('cine-holofote--ativo'), cena);
      ouvir(el, 'pointerleave', () => el.classList.remove('cine-holofote--ativo'), cena);
      ouvir(el, 'pointermove', (evento) => {
        itens.forEach((item) => {
          const caixa = item.getBoundingClientRect();
          item.style.setProperty('--cine-mx', `${Math.round(evento.clientX - caixa.left)}px`);
          item.style.setProperty('--cine-my', `${Math.round(evento.clientY - caixa.top)}px`);
        });
      }, cena);
      cena.limpezas.push(() => el.classList.remove('cine-holofote--ativo'));
    },

    /* Odômetro: cada dígito numa coluna que desliza até o valor. */
    numero(el, cena) {
      const original = el.innerHTML;
      const { texto, partes } = montarNumero(el.dataset);
      const estilo = window.getComputedStyle(el);
      const linha = parseFloat(estilo.lineHeight) / parseFloat(estilo.fontSize);
      const leitor = document.createElement('span');
      const visor = criar('span', 'cine-odometro');
      const fitas = [];
      leitor.className = 'cine-so-leitor';
      leitor.textContent = texto;
      if (Number.isFinite(linha)) visor.style.setProperty('--cine-lh', `${arredondar(linha)}em`);
      partes.forEach((parte) => {
        if (parte.digito === null) {
          const fixo = criar('span', 'cine-odometro-fixo');
          fixo.textContent = parte.texto;
          visor.append(fixo);
          return;
        }
        const coluna = criar('span', 'cine-digito');
        const fita = criar('span', 'cine-digito-fita');
        const casas = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
        for (let d = 0; d <= parte.digito; d += 1) casas.push(d);
        casas.forEach((d) => {
          const casa = document.createElement('span');
          casa.textContent = d;
          fita.append(casa);
        });
        fita.dataset.passos = casas.length;
        coluna.append(fita);
        visor.append(coluna);
        fitas.push(fita);
      });
      el.textContent = '';
      el.append(leitor, visor);
      cena.limpezas.push(() => { el.innerHTML = original; });

      const animacao = gsap.to(fitas, {
        yPercent: (i, fita) => -100 * (1 - 1 / Number(fita.dataset.passos)),
        duration: 1.5,
        ease: CURVA_IDA_VOLTA,
        stagger: { each: 0.09, from: 'end' },
        delay: numero(el.dataset.cineAtraso, 0) / 1000,
        paused: true,
      });
      ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => animacao.play() });
    },

    /* Seção presa: os filhos de .cine-trilho-pista correm na horizontal. No celular, carrossel nativo. */
    trilho(el, cena) {
      const pista = el.querySelector('.cine-trilho-pista');
      if (!pista || !cena.largo) return;
      const itens = [...pista.children];
      let centros = [];
      el.classList.add('cine-trilho--vivo');
      cena.limpezas.push(() => {
        el.classList.remove('cine-trilho--vivo');
        gsap.set(itens, { clearProps: 'transform,opacity' });
      });

      const distancia = () => Math.max(0, pista.offsetWidth - el.clientWidth);
      const medir = () => {
        centros = itens.map((item) => pista.offsetLeft + item.offsetLeft + item.offsetWidth / 2);
      };
      const realcar = () => {
        const x = Number(gsap.getProperty(pista, 'x')) || 0;
        const meio = el.clientWidth / 2;
        itens.forEach((item, i) => {
          const longe = limitar(Math.abs(centros[i] + x - meio) / (el.clientWidth * 0.7), 0, 1);
          gsap.set(item, { scale: 1 - 0.06 * longe, opacity: 1 - 0.4 * longe });
        });
      };
      medir();
      gsap.to(pista, {
        x: () => -distancia(),
        ease: 'none',
        scrollTrigger: {
          trigger: el, pin: true, start: 'top top', end: () => `+=${Math.round(distancia())}`, scrub: 0.7,
          anticipatePin: 1, invalidateOnRefresh: true, onUpdate: realcar,
          onRefresh() {
            medir();
            realcar();
          },
        },
      });
      realcar();
    },

    /* Cartões que empilham: cada filho gruda no topo e o anterior recua e escurece. */
    pilha(el, cena) {
      const itens = [...el.children];
      if (itens.length < 2) return;
      const topo = (i) => 24 + i * 14;
      el.classList.add('cine-pilha--viva');
      itens.forEach((item, i) => { item.style.top = `calc(var(--cine-nav, 0px) + ${topo(i)}px)`; });
      cena.limpezas.push(() => {
        el.classList.remove('cine-pilha--viva');
        itens.forEach((item) => { item.style.top = ''; });
      });
      itens.slice(0, -1).forEach((item, i) => {
        // O ponto de partida do filtro vai escrito: sem ele a interpolação sairia de brightness(0).
        gsap.fromTo(item, { scale: 1, filter: 'brightness(1)' }, {
          scale: Math.max(0.88, 1 - (itens.length - 1 - i) * 0.035),
          filter: 'brightness(0.55)',
          transformOrigin: '50% 0%',
          ease: 'none',
          scrollTrigger: {
            trigger: itens[i + 1], start: 'top bottom', end: () => `top ${medirNav() + topo(i + 1)}px`, scrub: true,
            invalidateOnRefresh: true,
          },
        });
      });
    },

    /* A seção entra abrindo por clip-path, com os cantos de cima arredondados que viram 0. */
    cortina(el) {
      gsap.fromTo(el,
        { clipPath: 'inset(12% 7% 0% 7% round 48px 48px 0px 0px)' },
        {
          clipPath: 'inset(0% 0% 0% 0% round 0px 0px 0px 0px)',
          ease: 'none',
          scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 30%', scrub: true },
        });
    },

    /* Traços de SVG desenhados com a rolagem, um depois do outro. */
    desenhar(el) {
      const tracos = alvosDe(el, TRACOS).filter((traco) => {
        const estilo = window.getComputedStyle(traco);
        return typeof traco.getTotalLength === 'function' && estilo.stroke !== 'none' && !('cineFixo' in traco.dataset);
      });
      if (!tracos.length) return;
      const linha = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 55%', scrub: 0.6 },
      });
      tracos.forEach((traco) => {
        const comprimento = Math.ceil(traco.getTotalLength()) + 1;
        gsap.set(traco, { strokeDasharray: comprimento, strokeDashoffset: comprimento });
        linha.to(traco, { strokeDashoffset: 0, duration: comprimento });
      });
    },

    /* Marquee infinito: a rolagem acelera e inclina; o ponteiro em cima pausa. */
    faixa(el, cena) {
      const lista = el.firstElementChild;
      if (!lista || !lista.offsetWidth) return;
      const copias = [];
      const quantas = Math.min(8, Math.ceil(el.offsetWidth / lista.offsetWidth) + 1);
      for (let i = 0; i < quantas; i += 1) {
        const copia = lista.cloneNode(true);
        copia.setAttribute('aria-hidden', 'true');
        copia.querySelectorAll('[id]').forEach((comId) => comId.removeAttribute('id'));
        copia.querySelectorAll('a, button').forEach((foco) => foco.setAttribute('tabindex', '-1'));
        copias.push(copia);
      }
      el.append(...copias);
      el.classList.add('cine-faixa--viva');

      const estado = { ritmo: 1, inclinacao: 0 };
      let pausada = false;
      const correr = gsap.to([lista, ...copias], {
        xPercent: -100, duration: numero(el.dataset.cineDuracao, 30), ease: 'none', repeat: -1, paused: true,
      });
      const aplicar = () => {
        correr.timeScale(pausada ? 0 : estado.ritmo);
        gsap.set(el, { skewX: estado.inclinacao });
      };
      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => correr.paused(!self.isActive),
        onUpdate(self) {
          const velocidade = self.getVelocity();
          gsap.killTweensOf(estado);
          gsap.timeline()
            .to(estado, {
              ritmo: 1 + Math.min(5, Math.abs(velocidade) / 500), inclinacao: limitar(-velocidade / 450, -5, 5),
              duration: 0.2, ease: 'power2.out', onUpdate: aplicar,
            })
            .to(estado, { ritmo: 1, inclinacao: 0, duration: 0.9, ease: 'power2.out', onUpdate: aplicar });
        },
      });
      ouvir(el, 'pointerenter', () => {
        pausada = true;
        aplicar();
      }, cena);
      ouvir(el, 'pointerleave', () => {
        pausada = false;
        aplicar();
      }, cena);
      cena.limpezas.push(() => {
        gsap.killTweensOf(estado);
        copias.forEach((copia) => copia.remove());
        el.classList.remove('cine-faixa--viva');
      });
    },

    /* Filhos empilhados que trocam ao ouvir "setz:aba", com corte de câmera. */
    telas(el, cena) {
      const telas = [...el.children];
      if (telas.length < 2) return;
      let atual = 0;
      let escolhida = false;
      let espera = null;
      gsap.set(telas.slice(1), { autoAlpha: 0 });
      const mostrar = (indice) => {
        if (indice === atual || !telas[indice]) return;
        const sai = telas[atual];
        const entra = telas[indice];
        atual = indice;
        telas.forEach((tela) => { if (tela !== sai && tela !== entra) gsap.set(tela, { autoAlpha: 0 }); });
        gsap.to(sai, { autoAlpha: 0, scale: 0.94, filter: 'blur(8px)', duration: 0.4, ease: 'power2.in', overwrite: true });
        gsap.fromTo(entra,
          { autoAlpha: 0, scale: 1.06, filter: 'blur(8px)' },
          { autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: 0.8, ease: CURVA, delay: 0.1, overwrite: true, clearProps: 'filter,transform' });
      };
      const abas = conteinerDeAbas(el);
      const aoTrocar = (evento) => {
        escolhida = true;
        if (espera) espera.kill();
        mostrar(Number(evento.detail && evento.detail.indice));
      };
      if (abas) abas.addEventListener('setz:aba', aoTrocar);

      // data-cine-auto="4000": passa pelas telas uma vez, sozinho, até alguém escolher uma aba.
      const auto = numero(el.dataset.cineAuto, 0) / 1000;
      if (auto > 0) {
        const seguir = () => {
          if (escolhida || atual >= telas.length - 1) return;
          const botoes = abas ? abas.querySelectorAll('[role="tab"]') : [];
          if (botoes[atual + 1]) {
            botoes[atual + 1].click();
            escolhida = false;
          } else {
            mostrar(atual + 1);
          }
          espera = gsap.delayedCall(auto, seguir);
        };
        ScrollTrigger.create({
          trigger: el, start: 'top 70%', once: true, onEnter: () => { espera = gsap.delayedCall(auto, seguir); },
        });
      }
      cena.limpezas.push(() => {
        if (abas) abas.removeEventListener('setz:aba', aoTrocar);
        if (espera) espera.kill();
        gsap.killTweensOf(telas);
        gsap.set(telas, { clearProps: 'opacity,visibility,transform,filter' });
      });
    },
  };

  /* ---------- Montagem ---------- */

  function montar(raiz, cena) {
    alvosDe(raiz, '[data-cine]').forEach((el) => {
      if (montados.has(el)) return;
      montados.add(el);
      cena.limpezas.push(() => montados.delete(el));
      el.dataset.cine.split(/\s+/).filter(Boolean).forEach((nome) => {
        if (!Object.prototype.hasOwnProperty.call(EFEITOS, nome)) return;
        try {
          EFEITOS[nome](el, cena);
        } catch (erro) {
          // Um efeito com defeito não pode deixar conteúdo escondido.
          gsap.set(el, { clearProps: 'opacity,visibility,transform,filter,clipPath' });
          if (window.console) window.console.warn(`SETZCine: "${nome}" falhou`, erro);
        }
      });
    });
  }

  /** Com movimento reduzido só sobra o que é função: trocar a tela quando a aba muda, sem animação. */
  function montarReduzido(raiz) {
    alvosDe(raiz, '[data-cine~="telas"]').forEach((el) => {
      if (montados.has(el)) return;
      montados.add(el);
      const telas = [...el.children];
      const mostrar = (indice) => {
        if (telas[indice]) telas.forEach((tela, i) => { tela.hidden = i !== indice; });
      };
      const abas = conteinerDeAbas(el);
      if (!abas || telas.length < 2) return;
      mostrar(0);
      abas.addEventListener('setz:aba', (evento) => mostrar(Number(evento.detail && evento.detail.indice)));
    });
  }

  function iniciar(raiz) {
    const alvo = raiz || document;
    if (modo === 'reduzido') {
      montarReduzido(alvo);
      return;
    }
    if (modo !== 'vivo') return;
    mm.add(CONDICOES, (contexto) => {
      const corpo = document.body;
      const cena = {
        largo: Boolean(contexto.conditions.largo),
        limpezas: [],
        abertura: primeiraMontagem && alvo === document && 'cineAbertura' in corpo.dataset && window.scrollY < 80,
        fila: 0,
      };
      primeiraMontagem = false;
      if (cena.abertura) {
        const nav = acharNav();
        if (nav) gsap.from(nav, { yPercent: -100, duration: 0.8, ease: CURVA, clearProps: 'transform' });
      }
      montar(alvo, cena);
      return () => cena.limpezas.reverse().forEach((limpar) => limpar());
    });
  }

  function atualizar() {
    if (modo !== 'vivo') return;
    ScrollTrigger.refresh();
  }

  /* ---------- Página: rolagem suave, âncoras, barra de progresso e recálculo ---------- */

  function ligarRolagem(cena) {
    if (!cena.largo || typeof window.Lenis !== 'function' || raizHtml().dataset.cineRolagem === 'nativa') return;
    lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    api.lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    const bater = (tempo) => lenis.raf(tempo * 1000);
    gsap.ticker.add(bater);
    gsap.ticker.lagSmoothing(0);

    // Formulário aberto: a página para e a rolagem de dentro do <dialog> continua valendo.
    const conferirDialogo = () => {
      const aberto = document.querySelector('dialog[open]');
      if (aberto) {
        aberto.setAttribute('data-lenis-prevent', '');
        lenis.stop();
      } else {
        lenis.start();
      }
    };
    const vigia = new window.MutationObserver(conferirDialogo);
    vigia.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['open'] });
    conferirDialogo();

    cena.limpezas.push(() => {
      vigia.disconnect();
      gsap.ticker.remove(bater);
      lenis.destroy();
      lenis = null;
      api.lenis = null;
    });
  }

  // O desconto da navegação vem do scroll-padding-top de .cine-pronto, que o Lenis e o navegador respeitam.
  function irPara(alvo, imediato) {
    medirNav();
    if (lenis) lenis.scrollTo(alvo, { duration: 1.2, immediate: Boolean(imediato) });
    else alvo.scrollIntoView({ behavior: imediato ? 'auto' : 'smooth', block: 'start' });
  }

  function aoClicarAncora(evento) {
    if (modo !== 'vivo' || evento.defaultPrevented || evento.button || evento.metaKey || evento.ctrlKey || evento.shiftKey) return;
    const link = evento.target instanceof window.Element && evento.target.closest('a[href^="#"]');
    const id = link && decodeURIComponent(link.getAttribute('href').slice(1));
    const alvo = id ? document.getElementById(id) : null;
    if (!alvo) return;
    evento.preventDefault();
    irPara(alvo, false);
    if (window.history && window.history.pushState) window.history.pushState(null, '', `#${id}`);
    if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1');
    alvo.focus({ preventScroll: true });
  }

  function ligarPagina() {
    const corpo = document.body;
    document.addEventListener('click', aoClicarAncora);

    mm.add(CONDICOES, (contexto) => {
      const cena = { largo: Boolean(contexto.conditions.largo), limpezas: [] };
      ligarRolagem(cena);
      if ('cineProgresso' in corpo.dataset) {
        const barra = criar('div', 'cine-progresso');
        corpo.append(barra);
        gsap.fromTo(barra, { scaleX: 0 }, {
          scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 },
        });
        cena.limpezas.push(() => barra.remove());
      }
      return () => cena.limpezas.reverse().forEach((limpar) => limpar());
    });

    // Recalcula quando a altura da página muda de verdade: fontes, imagens, perguntas abertas.
    let altura = corpo.offsetHeight;
    let espera = 0;
    ScrollTrigger.addEventListener('refreshInit', medirNav);
    ScrollTrigger.addEventListener('refresh', () => {
      altura = corpo.offsetHeight;
      if (lenis) lenis.resize();
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => modo === 'vivo' && ScrollTrigger.refresh());
    window.addEventListener('load', () => {
      if (modo !== 'vivo') return;
      ScrollTrigger.refresh();
      const alvo = window.location.hash.length > 1 && document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (alvo) irPara(alvo, true);
    }, { once: true });
    if (window.ResizeObserver) {
      new window.ResizeObserver(() => {
        window.clearTimeout(espera);
        espera = window.setTimeout(() => {
          if (modo === 'vivo' && Math.abs(corpo.offsetHeight - altura) > 1) ScrollTrigger.refresh();
        }, 250);
      }).observe(corpo);
    }
  }

  /** A pessoa pediu menos movimento com a página aberta: desfaz tudo e mostra o estado final. */
  function desligar() {
    if (modo !== 'vivo') return;
    modo = 'reduzido';
    mm.revert();
    ScrollTrigger.getAll().forEach((gatilho) => gatilho.kill());
    raizHtml().classList.remove('cine-pronto');
    raizHtml().classList.add('cine-reduzido');
    montarReduzido(document);
  }

  function ligar() {
    if (movimentoReduzido()) {
      modo = 'reduzido';
      raizHtml().classList.add('cine-reduzido');
      quandoPronto(() => montarReduzido(document));
      return;
    }
    gsap = window.gsap;
    ScrollTrigger = window.ScrollTrigger;
    if (!gsap || !ScrollTrigger) return; // sem as bibliotecas a página fica como está: tudo visível

    SplitText = window.SplitText || null;
    gsap.registerPlugin(...[ScrollTrigger, SplitText, window.CustomEase].filter(Boolean));
    if (window.CustomEase) {
      CURVA = window.CustomEase.create('cine', '0.16, 1, 0.3, 1');
      CURVA_IDA_VOLTA = window.CustomEase.create('cine-ida-volta', '0.65, 0, 0.35, 1');
    }
    ScrollTrigger.config({ ignoreMobileResize: true });
    mm = gsap.matchMedia();
    modo = 'vivo';
    raizHtml().classList.add('cine-pronto');
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (evento) => {
      if (evento.matches) desligar();
    });

    quandoPronto(() => {
      medirNav();
      ligarPagina();
      iniciar(document);
    });
  }

  if (temJanela) {
    window.SETZCine = api;
    ligar();
  }

  if (typeof module !== 'undefined') {
    module.exports = {
      lerFoco, enquadrar, projetar, formatarNumero, montarNumero, indiceDoFoco, criarSeletor,
      efeitos: Object.keys(EFEITOS),
    };
  }
})();
