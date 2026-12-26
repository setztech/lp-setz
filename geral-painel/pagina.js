// A1 geral-painel: menu do celular, passeio único pelas abas, chave mensal/anual e a coreografia própria da página.
// Carrega depois de cinema.js: usa o GSAP já registrado e a classe .cine-pronto (movimento liberado).
(function () {
  'use strict';

  const raiz = document.documentElement;
  const pouco = window.matchMedia('(prefers-reduced-motion: reduce)');
  const vivo = () => raiz.classList.contains('cine-pronto') && !pouco.matches;

  function ligarMenu() {
    const botao = document.querySelector('.topo-menu');
    const menu = document.getElementById('menu');
    const abrir = (sim) => {
      botao.setAttribute('aria-expanded', String(sim));
      menu.classList.toggle('eh-aberto', sim);
    };
    raiz.classList.add('com-menu');
    botao.addEventListener('click', () => abrir(botao.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', (e) => { if (e.target.closest('a, button')) abrir(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !menu.classList.contains('eh-aberto')) return;
      abrir(false);
      botao.focus();
    });

    const topo = document.querySelector('.topo');
    const marcar = () => topo.classList.toggle('eh-rolado', window.scrollY > 8);
    window.addEventListener('scroll', marcar, { passive: true });
    marcar();
  }

  // Mostra as três telas uma vez e volta à primeira. Qualquer gesto da pessoa encerra o passeio.
  function ligarPasseio() {
    const vitrine = document.querySelector('.vitrine');
    const abas = [...vitrine.querySelectorAll('[role="tab"]')];
    if (!vivo() || !('IntersectionObserver' in window)) return;
    const fila = [1, 2, 0];
    let timer = 0;
    let visivel = false;
    const observador = new IntersectionObserver(([entrada]) => {
      visivel = entrada.isIntersecting;
      clearTimeout(timer);
      if (visivel) agendar();
    }, { threshold: 0.35 });
    const parar = () => {
      clearTimeout(timer);
      fila.length = 0;
      observador.disconnect();
    };
    function agendar() {
      if (!fila.length) return parar();
      timer = setTimeout(() => {
        if (!vivo()) return parar();
        abas[fila.shift()].click();
        agendar();
      }, 4200);
    }
    ['pointerdown', 'pointerover', 'focusin', 'keydown'].forEach((tipo) => vitrine.addEventListener(tipo, parar, { once: true }));
    observador.observe(vitrine.querySelector('.vitrine-janela'));
  }

  // Odômetro da chave: cada dígito rola do preço antigo ao novo. No fim volta a ser texto puro.
  function rolarPreco(el, novo) {
    const { gsap } = window;
    const antigo = el.dataset.mostrando || el.textContent;
    el.dataset.mostrando = novo;
    if (el.rolagem) el.rolagem.kill();
    if (!vivo() || !gsap || antigo === novo) {
      el.textContent = novo;
      return;
    }
    const criar = (classe) => Object.assign(document.createElement('span'), { className: classe });
    const leitor = criar('so-leitor');
    const visor = criar('cine-odometro');
    const fitas = [];
    leitor.textContent = novo;
    visor.setAttribute('aria-hidden', 'true');
    visor.style.setProperty('--cine-lh', '1em');
    const velhos = [...antigo.replace(/\D/g, '')].reverse();
    const novos = novo.replace(/\D/g, '').length;
    let casa = novos;
    [...novo].forEach((letra) => {
      if (!/\d/.test(letra)) {
        visor.append(Object.assign(criar('cine-odometro-fixo'), { textContent: letra }));
        return;
      }
      casa -= 1;
      const de = Number(velhos[casa] || 0);
      const passos = 10 + ((Number(letra) - de + 10) % 10);
      const coluna = criar('cine-digito');
      const fita = criar('cine-digito-fita');
      for (let i = 0; i <= passos; i += 1) fita.append(Object.assign(document.createElement('span'), { textContent: (de + i) % 10 }));
      coluna.append(fita);
      visor.append(coluna);
      fitas.push(fita);
    });
    el.replaceChildren(leitor, visor);
    el.rolagem = gsap.to(fitas, {
      yPercent: (i, fita) => -100 * (1 - 1 / fita.children.length),
      duration: 0.9, ease: 'power3.inOut', stagger: { each: 0.06, from: 'end' },
      onComplete: () => { el.textContent = novo; },
    });
  }

  function ligarChave() {
    const secao = document.getElementById('planos');
    const chave = secao.querySelector('.chave');
    const botoes = [...chave.querySelectorAll('button')];
    const contas = [...secao.querySelectorAll('[data-conta]')].map((el) => ({ el, mensal: el.textContent }));
    const trocar = (periodo) => {
      const anual = periodo === 'anual';
      botoes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.periodo === periodo)));
      secao.querySelectorAll('[data-valor-mensal]').forEach((el) => { rolarPreco(el, anual ? el.dataset.valorAnual : el.dataset.valorMensal); });
      secao.querySelectorAll('[data-periodo-texto]').forEach((el) => { el.textContent = anual ? 'por ano' : 'por mês'; });
      contas.forEach(({ el, mensal }) => { el.textContent = anual ? el.dataset.conta : mensal; });
      secao.querySelector('[data-periodo-aviso]').textContent = anual ? 'Mostrando valores por ano.' : 'Mostrando valores por mês.';
    };
    botoes.forEach((b) => b.addEventListener('click', () => trocar(b.dataset.periodo)));
    chave.hidden = false;
  }

  /* ---------- Coreografia da página ---------- */

  // Uma pincelada só: a palavra é pintada e a mesma tinta atravessa a tela na diagonal.
  function pintarAbertura() {
    if (window.scrollY > 80) return;
    [[document.querySelector('.abertura h1'), 750], [document.querySelector('.vitrine-fundo'), 550]].forEach(([el, espera]) => {
      el.classList.add('eh-armado');
      setTimeout(() => el.classList.remove('eh-armado'), espera);
    });
  }

  function passos(gsap, largo) {
    document.querySelectorAll('.passo').forEach((passo) => {
      gsap.fromTo(passo, { '--traco': 0 }, {
        '--traco': 1, ease: 'none', scrollTrigger: { trigger: passo, start: 'top 62%', end: 'bottom 62%', scrub: true },
      });
      window.ScrollTrigger.create({
        trigger: passo, start: 'top 62%', onEnter: () => passo.classList.remove('eh-apagado'), onLeaveBack: () => passo.classList.add('eh-apagado'),
      });
      passo.classList.add('eh-apagado');
      // Opacidade em ritmo próprio: a janela escura fica sólida cedo e o resto do caminho é só perspectiva.
      const tela = passo.querySelector('.passo-tela');
      const de = largo
        ? { transformPerspective: 1300, transformOrigin: '0% 50%', rotationY: -20, x: 90, scale: 0.92 }
        : { transformPerspective: 1000, transformOrigin: '50% 100%', rotationX: 14, y: 36, scale: 0.96 };
      gsap.timeline({ scrollTrigger: largo
        ? { trigger: passo, start: 'top 88%', end: 'top 38%', scrub: 0.6 }
        : { trigger: tela, start: 'top 98%', end: 'top 62%', scrub: 0.6 } })
        .fromTo(tela, de, { rotationY: 0, rotationX: 0, x: 0, y: 0, scale: 1, duration: 1, ease: 'power2.out' }, 0)
        .fromTo(tela, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'none' }, 0);
    });
    const foto = document.querySelector('.passo-foto');
    gsap.fromTo(foto.firstElementChild, { scale: 1 }, {
      scale: largo ? 1.42 : 1.2, ease: 'power1.inOut', scrollTrigger: { trigger: foto, start: 'center 62%', end: 'center 28%', scrub: 0.8 },
    });
  }

  // A camada só confere a legenda da câmera enquanto a página rola. A foto ainda anda uns 0,8 s depois
  // que a rolagem para, então a legenda também precisa ser conferida a cada passo da animação.
  function acompanharCamera(ScrollTrigger) {
    const gatilho = ScrollTrigger.getAll().find((t) => t.pin && t.trigger.matches('.perto-camera'));
    if (gatilho) gatilho.animation.eventCallback('onUpdate', () => gatilho.vars.onUpdate(gatilho));
  }

  // Presa: primeiro quem trouxe mais leads; depois a mesma tabela na ordem de quem mais virou venda.
  function origem(gsap) {
    const secao = document.querySelector('.origem');
    const linhas = [...secao.querySelectorAll('tbody tr')];
    const coluna = (n) => linhas.map((tr) => tr.children[n]);
    const cabecas = [...secao.querySelectorAll('thead th')];
    const taxa = (tr) => parseFloat(tr.lastElementChild.textContent.replace(',', '.'));
    const ordem = [...linhas].sort((a, b) => taxa(b) - taxa(a));
    const COLUNAS = [1, 2, 3, 4, 5];
    const celulas = (lista) => lista.flatMap((n) => [cabecas[n], ...coluna(n)]);
    // Apaga pela cor, não pela opacidade: as células têm fundo sólido e uma linha passa por cima da outra.
    const APAGADA = '#3D4149';
    const acesa = new Map(celulas(COLUNAS).map((c) => [c, window.getComputedStyle(c).color]));
    const acender = (i, celula) => acesa.get(celula);
    secao.classList.add('origem--presa');
    const linha = gsap.timeline({
      defaults: { ease: 'power2.inOut', duration: 0.5 },
      scrollTrigger: { trigger: secao, pin: true, start: 'top top', end: () => `+=${Math.round(window.innerHeight * 1.5)}`, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true },
    });
    linha.to(celulas(COLUNAS.slice(1)), { color: APAGADA }, 0.1)
      .to(celulas([1]), { color: APAGADA }, 1.1)
      .to(celulas([5]), { color: acender }, 1.1);
    linhas.forEach((tr, i) => {
      gsap.set([...tr.children], { zIndex: linhas.length - ordem.indexOf(tr) });
      // As células andam, não a linha: transform em <tr> não vale em todo navegador.
      linha.to([...tr.children], {
        y: () => linhas[ordem.indexOf(tr)].offsetTop - tr.offsetTop, duration: 1, ease: 'power3.inOut',
      }, 1.5 + (linhas.length - 1 - i) * 0.07);
    });
    linha.to(celulas(COLUNAS), { color: acender }, 3).to({}, { duration: 0.4 });
    return () => secao.classList.remove('origem--presa');
  }

  function linhaDoTempo(gsap, largo) {
    const ol = document.querySelector('.tempo-linha');
    const itens = [...ol.children];
    const animar = (linha, li, t) => linha
      .fromTo(li, { '--marco': 0 }, { '--marco': 1, duration: 0.3, ease: 'power2.out' }, t)
      .fromTo([...li.children], { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, t + 0.05)
      .fromTo(li, { '--traco': 0 }, { '--traco': 1, duration: 1, ease: 'none' }, t + 0.1);
    if (largo) {
      const linha = gsap.timeline({ scrollTrigger: { trigger: ol, start: 'top 82%', end: 'top 34%', scrub: 0.6 } });
      itens.forEach((li, i) => animar(linha, li, i));
    } else {
      itens.forEach((li) => animar(gsap.timeline({ scrollTrigger: { trigger: li, start: 'top 85%', end: 'bottom 60%', scrub: 0.6 } }), li, 0));
    }
  }

  function coreografar() {
    const { gsap, ScrollTrigger } = window;
    if (!vivo() || !gsap || !ScrollTrigger) return;
    pintarAbertura();
    const calmo = '(prefers-reduced-motion: no-preference)';
    gsap.matchMedia().add({
      largo: `${calmo} and (min-width: 768px) and (hover: hover) and (pointer: fine)`,
      estreito: `${calmo} and (max-width: 767.98px), ${calmo} and (hover: none), ${calmo} and (pointer: coarse)`,
      prende: `${calmo} and (min-width: 1000px) and (min-height: 660px) and (hover: hover) and (pointer: fine)`,
    }, ({ conditions: { largo, prende } }) => {
      acompanharCamera(ScrollTrigger);
      passos(gsap, largo);
      if (largo) {
        document.querySelectorAll('.bloco-tela').forEach((tela) => gsap.fromTo(tela, { y: 56 }, {
          y: -56, ease: 'none', scrollTrigger: { trigger: tela.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.5 },
        }));
      }
      const soltar = prende ? origem(gsap) : null;
      linhaDoTempo(gsap, largo);
      document.querySelectorAll('.plano-barra').forEach((barra) => gsap.fromTo(barra, { '--cheio': 0 }, {
        '--cheio': 1, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: barra, start: 'top 88%', once: true },
      }));
      // Cortina com o corte do Z. A cortina da camada trocaria o clip-path da seção por um retângulo.
      gsap.fromTo('.fecho', { '--abre': 0 }, {
        '--abre': 1, ease: 'none', scrollTrigger: { trigger: '.fecho', start: 'top bottom', end: 'top 60%', scrub: true },
      });
      gsap.fromTo('.fecho-z', { x: largo ? 260 : 90 }, {
        x: 0, ease: 'power1.out', scrollTrigger: { trigger: '.fecho', start: 'top 80%', end: 'bottom bottom', scrub: 0.8 },
      });
      // Os gatilhos daqui nascem depois dos da camada: em ordem de página, os espaços presos somam certo.
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      return () => {
        document.querySelectorAll('.passo').forEach((passo) => passo.classList.remove('eh-apagado'));
        if (soltar) soltar();
      };
    });
  }

  ligarMenu();
  ligarPasseio();
  ligarChave();
  coreografar();
})();
