/* A2: menu do celular e os movimentos que são só desta página (o resto vem de site.js, motions.js e cinema.js).
   Carrega por último: usa o GSAP que cinema.js já registrou e só roda com <html class="cine-pronto">.
     corte        as peças do Z deslizam para o lugar na abertura e se afastam quando a rolagem sai do herói;
                  no fecho acontece o contrário: as peças se juntam conforme a pessoa chega
     abas         corte de câmera entre as conversas e fundo que desliza de uma aba para a outra
     passos       o fio e os pontos acendem com a rolagem
     legenda      mantém a legenda da câmera em dia com a foto
     aviso        o resumo de segunda chega como notificação e se abre na conversa */
(function () {
  'use strict';

  function ligarMenu() {
    const nav = document.querySelector('[data-nav]');
    const botao = nav.querySelector('.nav-menu');
    const abrir = (sim) => {
      nav.classList.toggle('aberta', sim);
      botao.setAttribute('aria-expanded', String(sim));
    };
    botao.addEventListener('click', () => abrir(!nav.classList.contains('aberta')));
    nav.querySelector('.nav-links').addEventListener('click', (e) => e.target.closest('a, button') && abrir(false));
    document.addEventListener('click', (e) => !nav.contains(e.target) && abrir(false));
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !nav.classList.contains('aberta')) return;
      abrir(false);
      botao.focus();
    });
  }

  const CURVA = 'cine';

  // Para onde cada peça do corte vai quando o Z se abre, em unidades do SVG (1440 x 900).
  const ABERTO = {
    barra: { x: -260, y: -110, scale: 1.12 },
    base: { x: 260, y: 130, scale: 1.12 },
    haste: { x: 70, y: -40, scale: 1.32 },
    fio: { x: 210, y: -150, scale: 1.6 },
  };

  function pecasDe(secao) {
    return Object.fromEntries([...secao.querySelectorAll('[data-peca]')].map((g) => [g.dataset.peca, g]));
  }

  function esconderFio(gsap, traco) {
    const comprimento = Math.ceil(traco.getTotalLength()) + 1;
    gsap.set(traco, { strokeDasharray: comprimento, strokeDashoffset: comprimento });
  }

  function abertura(gsap) {
    const heroi = document.querySelector('.heroi');
    const pecas = pecasDe(heroi);
    const miolo = (nome) => pecas[nome].firstElementChild;
    const fios = [...pecas.fio.children];

    // Entrada: nos <path>. Só quando a página abre no topo.
    if (window.scrollY < 80) {
      fios.forEach((traco) => esconderFio(gsap, traco));
      gsap.timeline({ defaults: { duration: 1.25, ease: CURVA } })
        .from(miolo('barra'), { x: -1500 }, 0)
        .from(miolo('base'), { x: 1100 }, 0.08)
        .from(miolo('haste'), { x: 1212, y: -1000 }, 0.16)
        .to(fios, { strokeDashoffset: 0, duration: 1.1, ease: 'cine-ida-volta' }, 0.55);
    }

    // Saída: nos <g>, para não disputar com a entrada. A câmera passa por dentro do corte.
    const saida = gsap.timeline({
      defaults: { ease: 'none', duration: 1 },
      scrollTrigger: { trigger: heroi, start: 'top top', end: 'bottom top', scrub: 0.5 },
    });
    Object.entries(ABERTO).forEach(([nome, destino]) => saida.to(pecas[nome], { ...destino, svgOrigin: '720 450' }, 0));
    saida
      .to(heroi.querySelector('.heroi-miolo'), { y: 110, scale: 0.92 }, 0)
      .to(heroi.querySelector('.heroi-miolo'), { opacity: 0.1, duration: 0.55 }, 0.3);
  }

  function fecho(gsap) {
    const secao = document.querySelector('.fecho');
    const pecas = pecasDe(secao);
    const fios = [...pecas.fio.children];
    fios.forEach((traco) => esconderFio(gsap, traco));
    const linha = gsap.timeline({
      defaults: { ease: 'power2.out', duration: 1 },
      scrollTrigger: { trigger: secao, start: 'top 90%', end: 'clamp(top 5%)', scrub: 0.6 },
    });
    Object.entries(ABERTO).forEach(([nome, origem]) => {
      if (nome !== 'fio') linha.from(pecas[nome], { ...origem, x: origem.x * 2, y: origem.y * 2, svgOrigin: '720 450' }, 0);
    });
    linha.to(fios, { strokeDashoffset: 0, duration: 0.6, ease: 'none' }, 0.4);
  }

  function abas(gsap, limpezas) {
    const conteiner = document.querySelector('.passeio [data-abas]');
    const lista = conteiner.querySelector('.segmento');
    const botoes = [...lista.querySelectorAll('[role="tab"]')];
    const paineis = [...conteiner.querySelectorAll('[role="tabpanel"]')];
    let atual = Math.max(0, botoes.findIndex((b) => b.getAttribute('aria-selected') === 'true'));
    let saida = null;

    const pino = document.createElement('span');
    pino.className = 'segmento-pino';
    pino.setAttribute('aria-hidden', 'true');
    lista.prepend(pino);
    lista.classList.add('segmento--viva');
    const posicionar = (duracao) => {
      const b = botoes[atual];
      gsap.to(pino, { x: b.offsetLeft, y: b.offsetTop, width: b.offsetWidth, height: b.offsetHeight, duration: duracao, ease: CURVA, overwrite: true });
    };
    posicionar(0);
    const vigia = new window.ResizeObserver(() => posicionar(0));
    vigia.observe(lista);

    // site.js esconde o painel antigo antes de avisar. A foto de quem sai é tirada um instante antes, na captura.
    const fotografar = (evento) => {
      if (!evento.target.closest('[role="tab"]')) return;
      const tela = paineis[atual].querySelector('.tela');
      if (!tela || !tela.offsetWidth) return;
      const copia = tela.cloneNode(true);
      copia.removeAttribute('style');
      copia.querySelectorAll('[data-motion], [data-cine]').forEach((el) => {
        el.removeAttribute('data-motion');
        el.removeAttribute('data-cine');
      });
      copia.classList.add('tela-fantasma');
      copia.setAttribute('aria-hidden', 'true');
      const rolagens = [...tela.querySelectorAll('.ui-mensagens')].map((m) => m.scrollTop);
      saida = { copia, rolagens };
    };
    const trocar = (evento) => {
      const { indice, painel } = evento.detail;
      if (indice === atual || !painel) return;
      const lado = indice > atual ? 1 : -1;
      atual = indice;
      posicionar(0.6);

      const tela = painel.querySelector('.tela');
      conteiner.querySelectorAll('.tela-fantasma').forEach((f) => f.remove());
      if (saida) {
        const { copia, rolagens } = saida;
        Object.assign(copia.style, { top: `${tela.offsetTop}px`, left: `${tela.offsetLeft}px`, width: `${tela.offsetWidth}px` });
        painel.append(copia);
        copia.querySelectorAll('.ui-mensagens').forEach((m, i) => { m.scrollTop = rolagens[i]; });
        gsap.to(copia, {
          autoAlpha: 0, scale: 0.88, xPercent: -10 * lado, filter: 'blur(10px)', duration: 0.42, ease: 'power2.in',
          onComplete: () => copia.remove(),
        });
        saida = null;
      }
      gsap.fromTo(tela,
        { autoAlpha: 0, scale: 1.14, xPercent: 9 * lado, filter: 'blur(12px)' },
        { autoAlpha: 1, scale: 1, xPercent: 0, filter: 'blur(0px)', duration: 0.95, delay: 0.14, ease: CURVA, overwrite: true, clearProps: 'all' });
      gsap.fromTo(painel.querySelectorAll('.painel-texto > :not(.fios), .painel-texto .fios > li'),
        { opacity: 0, y: 22 },
        { opacity: 1, y: 0, duration: 0.6, stagger: 0.045, ease: CURVA, overwrite: true, clearProps: 'all' });
    };
    conteiner.addEventListener('click', fotografar, true);
    conteiner.addEventListener('keydown', fotografar, true);
    conteiner.addEventListener('setz:aba', trocar);

    limpezas.push(() => {
      conteiner.removeEventListener('click', fotografar, true);
      conteiner.removeEventListener('keydown', fotografar, true);
      conteiner.removeEventListener('setz:aba', trocar);
      vigia.disconnect();
      pino.remove();
      lista.classList.remove('segmento--viva');
      conteiner.querySelectorAll('.tela-fantasma').forEach((f) => f.remove());
      const presos = conteiner.querySelectorAll('.tela, .painel-texto > *, .painel-texto li');
      gsap.killTweensOf(presos);
      gsap.set(presos, { clearProps: 'all' });
    });
  }

  function passos(gsap) {
    const trilha = document.querySelector('.trilha');
    const linha = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: trilha, start: 'top 82%', end: () => (window.innerWidth >= 960 ? 'top 30%' : 'bottom 70%'), scrub: 0.6, invalidateOnRefresh: true },
    });
    [...trilha.children].forEach((passo) => {
      linha
        .fromTo(passo, { '--ponto': 0 }, { '--ponto': 1, duration: 0.22, ease: 'power2.out' })
        .fromTo(passo, { '--fio': 0 }, { '--fio': 1, duration: 1 }, '<0.08');
    });
  }

  // cinema.js troca a legenda no evento de rolagem, mas a câmera segue andando um pouco depois dele (scrub).
  // Sem isto, quem para de rolar no meio da viagem fica com a legenda do foco anterior.
  function legendaDaCamera(gsap, limpezas) {
    const { ScrollTrigger } = window;
    const ligar = () => {
      const gatilho = ScrollTrigger.getAll().find((g) => g.pin && g.trigger.matches('.ia-camera'));
      if (gatilho) gatilho.animation.eventCallback('onUpdate', () => gatilho.vars.onUpdate(gatilho));
    };
    ligar();
    ScrollTrigger.addEventListener('refresh', ligar);
    limpezas.push(() => ScrollTrigger.removeEventListener('refresh', ligar));
  }

  function aviso(gsap, limpezas) {
    const figura = document.querySelector('[data-aviso]');
    const conversa = figura.querySelector('.ui-conversa');
    const caixa = document.createElement('div');
    caixa.className = 'ui-notificacao semana-notificacao';
    caixa.setAttribute('aria-hidden', 'true');
    caixa.innerHTML = '<span class="ui-avatar"><img src="../assets/icons/SETZ_Icone_Branco.svg" width="38" height="38" alt=""></span>'
      + '<div class="ui-notificacao-texto"><p class="ui-notificacao-nome">SETZ <span class="ui-notificacao-hora">08:00</span></p>'
      + '<p class="ui-notificacao-mensagem">Bom dia, Ana. Esta foi a sua semana</p></div>';
    figura.append(caixa);
    limpezas.push(() => caixa.remove());

    gsap.set(conversa, { opacity: 0, scale: 0.8, y: 30 });
    gsap.timeline({ scrollTrigger: { trigger: figura, start: 'top 72%', once: true } })
      .fromTo(caixa, { opacity: 0, y: -150, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.8, ease: CURVA })
      .to(caixa, { opacity: 0, scale: 1.16, duration: 0.35, ease: 'power2.in' }, 1.25)
      .to(conversa, { opacity: 1, scale: 1, y: 0, duration: 0.9, ease: CURVA, clearProps: 'opacity,transform' }, 1.4)
      .set(caixa, { display: 'none' });
  }

  ligarMenu();
  if (document.documentElement.classList.contains('cine-pronto')) {
    const { gsap } = window;
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      const limpezas = [];
      [abertura, abas, passos, legendaDaCamera, aviso, fecho].forEach((ligar) => ligar(gsap, limpezas));
      return () => limpezas.forEach((limpar) => limpar());
    });
  }
})();
