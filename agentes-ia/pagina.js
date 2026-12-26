/* Agentes de IA: menu do celular, avanço único das abas da abertura e os movimentos próprios desta página
   (janela que sobe do fundo, linha dos passos, rostos, passagem, saldo de créditos).
   O resto vem de site.js, motions.js e cinema.js. Carrega por último: precisa das travas já montadas. */
(function () {
  'use strict';

  function ligarMenu() {
    const botao = document.querySelector('.topo-menu');
    const menu = document.getElementById('menu');
    const abrir = (sim) => {
      menu.classList.toggle('eh-aberto', sim);
      botao.setAttribute('aria-expanded', String(sim));
    };
    botao.addEventListener('click', () => abrir(!menu.classList.contains('eh-aberto')));
    menu.addEventListener('click', (evento) => evento.target.closest('a') && abrir(false));
    document.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Escape' || !menu.classList.contains('eh-aberto')) return;
      abrir(false);
      botao.focus();
    });
  }

  // Passa pelas três telas uma vez e volta à primeira. Qualquer interação da pessoa encerra.
  function passearVitrine() {
    const vitrine = document.querySelector('[data-vitrine]');
    const abas = [...vitrine.querySelectorAll('[role="tab"]')];
    if (!window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || document.documentElement.classList.contains('cine-reduzido')) return;
    let relogio = 0;
    let passo = 0;
    const observador = new IntersectionObserver(([entrada]) => {
      clearInterval(relogio);
      if (entrada.isIntersecting) relogio = setInterval(avancar, 4500);
    }, { threshold: 0.4 });
    const parar = () => {
      clearInterval(relogio);
      observador.disconnect();
    };
    const avancar = () => {
      passo += 1;
      abas[passo % abas.length].click();
      if (passo === abas.length) parar();
    };
    ['pointerover', 'pointerdown', 'focusin', 'keydown'].forEach((tipo) => vitrine.addEventListener(tipo, parar, { once: true }));
    observador.observe(vitrine);
  }

  const todos = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];
  const um = (seletor) => document.querySelector(seletor);

  /* A janela vem do fundo e as duas folhas atrás dela se abrem. A rolagem termina a aproximação. */
  function abrirVitrine(gsap) {
    const palco = um('.vitrine-palco');
    const janela = um('.vitrine-janela');
    const folhas = todos('.vitrine-folha');
    gsap.timeline({ delay: 0.35, defaults: { ease: 'expo.out' } })
      .from(palco, { y: 180, scale: 0.8, opacity: 0, transformOrigin: '50% 0%', duration: 1.25, clearProps: 'transform,opacity' }, 0)
      .from('.vitrine-luz', { opacity: 0, scale: 0.7, duration: 1.4, ease: 'power2.out' }, 0.2)
      .from(folhas, { yPercent: 14, duration: 1.1, stagger: -0.12 }, 0.45);
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.vitrine', start: 'clamp(top 80%)', end: 'top 12%', scrub: 0.6 } })
      .fromTo(janela, { scale: 0.93 }, { scale: 1, transformOrigin: '50% 0%' }, 0)
      .fromTo(folhas, { scale: 0.93 }, { scale: 1, transformOrigin: '50% 0%' }, 0);
    gsap.delayedCall(0.95, () => um('.heroi h1').classList.add('eh-pintado'));
  }

  /* A linha desce, o nó acende na passagem e a tela gira do lado até assentar de frente. */
  function descerPassos(gsap, largo) {
    const lista = um('.passos');
    gsap.fromTo(lista, { '--avanco': 0 }, {
      '--avanco': 1, ease: 'none', scrollTrigger: { trigger: lista, start: 'top 60%', end: 'bottom 60%', scrub: true },
    });
    todos('.passo', lista).forEach((passo) => {
      gsap.timeline({
        scrollTrigger: {
          trigger: passo,
          start: largo ? 'center 60%' : 'top 56%',
          end: 'max',
          toggleClass: { targets: passo, className: 'eh-aceso' },
        },
      });
      gsap.from(passo.querySelector('.passo-tela'), {
        ...(largo ? { x: 110, rotationY: -26, transformPerspective: 1200, transformOrigin: '0% 50%' } : { y: 48 }),
        scale: 0.9,
        opacity: 0.15,
        ease: 'power2.out',
        scrollTrigger: { trigger: passo, start: 'top 92%', end: 'center 60%', scrub: 0.6 },
      });
    });
  }

  function medirTravas(ScrollTrigger) {
    const medir = () => todos('.trava').forEach((trava, i) => {
      trava.style.setProperty('--i', i);
      trava.style.setProperty('--altura', `${trava.offsetHeight}px`);
    });
    medir();
    ScrollTrigger.addEventListener('refreshInit', medir);
    return () => ScrollTrigger.removeEventListener('refreshInit', medir);
  }

  /* Os quatro rostos vêm do fundo da cena. Depois, o assunto atravessa a linha e o segundo agente acorda. */
  function apresentarAgentes(gsap) {
    gsap.from('.rostos > li', {
      z: -700, y: 140, rotationY: 32, opacity: 0, transformPerspective: 1000, duration: 1.3, ease: 'expo.out', stagger: 0.13,
      clearProps: 'transform,opacity', scrollTrigger: { trigger: '.rostos', start: 'top 82%', once: true },
    });
    const [, segundo] = todos('.ui-passagem-agente');
    gsap.timeline({ scrollTrigger: { trigger: '.ui-passagem', start: 'top 72%', once: true } })
      .from('.ui-passagem-linha', { clipPath: 'inset(-8px 100% -8px 0%)', duration: 1.2, ease: 'power3.inOut', clearProps: 'clipPath' }, 0.2)
      .from('.ui-passagem-assunto', { xPercent: -60, duration: 1.2, ease: 'power3.inOut' }, 0.2)
      .from(segundo, { opacity: 0.3, scale: 0.84, filter: 'grayscale(1)', duration: 0.7, ease: 'expo.out', clearProps: 'all' }, 1.1);
  }

  /* Saldo: três respostas descontam, uma falha desconta e volta. Termina no mesmo 989 escrito no HTML. */
  function contarSaldo(gsap) {
    const SALDOS = [992, 991, 990, 989, 988];
    const alvo = um('[data-saldo]');
    const regras = um('.creditos-regras');
    const original = alvo.innerHTML;
    const leitor = Object.assign(document.createElement('span'), { className: 'so-leitor', textContent: original });
    const visor = Object.assign(document.createElement('span'), { className: 'saldo-visor' });
    visor.setAttribute('aria-hidden', 'true');
    const colunas = [0, 1, 2].map((casa) => {
      const digitos = SALDOS.map((saldo) => String(saldo)[casa]);
      const fita = Object.assign(document.createElement('span'), { className: 'saldo-fita' });
      const posicoes = [];
      digitos.forEach((digito, i) => {
        if (digito !== digitos[i - 1]) fita.append(Object.assign(document.createElement('span'), { textContent: digito }));
        posicoes.push(fita.children.length - 1);
      });
      const coluna = Object.assign(document.createElement('span'), { className: 'saldo-coluna' });
      coluna.append(fita);
      visor.append(coluna);
      return { fita, posicoes };
    });
    alvo.replaceChildren(leitor, visor);

    const linha = gsap.timeline({ defaults: { duration: 0.7, ease: 'power3.inOut' }, scrollTrigger: { trigger: alvo, start: 'top 70%', once: true } });
    const irPara = (indice, quando) => colunas.forEach(({ fita, posicoes }) => {
      linha.to(fita, { yPercent: (-100 * posicoes[indice]) / fita.children.length }, quando);
    });
    const vez = (indice, quando) => linha.call(() => {
      regras.classList.toggle('eh-contando', indice >= 0);
      [...regras.children].forEach((regra, i) => regra.classList.toggle('eh-vez', i === indice));
    }, null, quando);
    vez(0, 0.3);
    irPara(1, 0.5);
    irPara(2, 1.4);
    irPara(3, 2.3);
    irPara(4, 3.2);
    vez(1, 4.2);
    irPara(3, 4.6);
    vez(-1, 6);
    return () => {
      alvo.innerHTML = original;
      regras.classList.remove('eh-contando');
    };
  }

  function encherPlanos(gsap) {
    todos('.plano-barra').forEach((barra, i) => gsap.fromTo(barra, { '--cheio': 0 }, {
      '--cheio': 1, duration: 1.5, delay: 0.2 + i * 0.12, ease: 'power3.inOut', scrollTrigger: { trigger: barra, start: 'top 90%', once: true },
    }));
  }

  function ligarCinema() {
    const { gsap, ScrollTrigger } = window;
    if (!gsap || !ScrollTrigger || !document.documentElement.classList.contains('cine-pronto')) return;
    // "ponteiro" repete a condição de cinema.js: quando ele remonta, esta página remonta logo depois dele,
    // e os gatilhos daqui continuam contando a altura que a câmera presa acrescenta.
    gsap.matchMedia().add({
      mexe: '(prefers-reduced-motion: no-preference)',
      largo: '(min-width: 960px)',
      ponteiro: '(min-width: 768px) and (hover: hover) and (pointer: fine)',
    }, ({ conditions }) => {
      if (!conditions.mexe) return undefined;
      abrirVitrine(gsap);
      descerPassos(gsap, conditions.largo);
      apresentarAgentes(gsap);
      encherPlanos(gsap);
      const limpezas = [medirTravas(ScrollTrigger), contarSaldo(gsap)];
      return () => {
        limpezas.forEach((limpar) => limpar());
        todos('.passo.eh-aceso').forEach((passo) => passo.classList.remove('eh-aceso'));
      };
    });
  }

  ligarMenu();
  ligarCinema();
  passearVitrine();
})();
