/* B3 anuncios: menu do celular e os movimentos que são só desta página (o resto vem de site.js, motions.js e
   cinema.js). Carrega por último: usa o GSAP e o trilho que cinema.js já montou.
     clique      o campo do herói se abre, um ponto Lime clica e solta o fio que desce até as origens
     percurso    a Nina anda na linha do trilho, as telas giram em profundidade e o gráfico se desenha
     volta       a linha fecha a volta e o viajante percorre o traço, acendendo cada momento
     toques      a linha das datas se desenha; a aba leva o anel do crédito de um toque ao outro
     pouso       o fio volta no fecho e o campo se abre de novo
   Com movimento reduzido só ficam o menu, a guia do trilho e as abas, com tudo no estado final. */
(function () {
  'use strict';

  const um = (seletor, raiz = document) => raiz.querySelector(seletor);
  const todos = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];
  const limitar = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const misturar = (a, b, t) => a + (b - a) * t;
  const suave = (t) => t * t * (3 - 2 * t);
  const reais = (v) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;

  function criar(classe, texto) {
    const el = document.createElement('span');
    el.className = classe;
    el.setAttribute('aria-hidden', 'true');
    if (texto) el.textContent = texto;
    return el;
  }

  /** Posição entre estações [n0, n1, ...] para um índice quebrado; perto de cada uma o ponto desacelera. */
  function entre(estacoes, f) {
    const i = Math.min(Math.floor(f), estacoes.length - 2);
    return misturar(estacoes[i], estacoes[i + 1], suave(limitar(f - i)));
  }

  /* ---------- Menu do celular ---------- */
  function ligarMenu() {
    const menu = um('.topo-menu');
    menu.addEventListener('click', (evento) => {
      if (evento.target.closest('a, button')) menu.open = false;
    });
    document.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Escape' || !menu.open) return;
      menu.open = false;
      um('summary', menu).focus();
    });
    document.addEventListener('click', (evento) => {
      if (!menu.contains(evento.target)) menu.open = false;
    });
  }

  /* ---------- Trilho das quatro telas ---------- */
  const percurso = um('.percurso');
  const pista = um('.cine-trilho-pista', percurso);
  const etapas = [...pista.children];
  const guia = todos('.percurso-guia a', percurso);
  const gatilhoDoTrilho = () => window.ScrollTrigger
    && window.ScrollTrigger.getAll().find((g) => g.pin && g.trigger === percurso);

  function marcarGuia(indice) {
    guia.forEach((link, i) => {
      if (i === indice) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
  }

  /** Em que tela o carrossel nativo está: 0 a 3, com fração no meio do caminho. */
  function indiceDaPista() {
    const meio = pista.scrollLeft + pista.clientWidth / 2;
    const centros = etapas.map((etapa) => etapa.offsetLeft + etapa.offsetWidth / 2);
    if (meio <= centros[0]) return 0;
    const i = centros.findIndex((centro) => centro > meio);
    if (i < 0) return centros.length - 1;
    return i - 1 + (meio - centros[i - 1]) / (centros[i] - centros[i - 1]);
  }

  function ligarGuia() {
    guia.forEach((link, i) => link.addEventListener('click', (evento) => {
      evento.preventDefault(); // cinema.js trataria a âncora como posição vertical
      const gatilho = gatilhoDoTrilho();
      if (!gatilho) {
        const parado = !document.documentElement.classList.contains('cine-pronto');
        const etapa = etapas[i];
        pista.scrollTo({ left: etapa.offsetLeft - (pista.clientWidth - etapa.offsetWidth) / 2, behavior: parado ? 'auto' : 'smooth' });
        return;
      }
      const alvo = gatilho.start + ((gatilho.end - gatilho.start) * i) / (etapas.length - 1);
      const { lenis } = window.SETZCine;
      if (lenis) lenis.scrollTo(alvo, { duration: 1.4 });
      else window.scrollTo(0, alvo);
    }));
    pista.addEventListener('scroll', () => marcarGuia(Math.round(indiceDaPista())), { passive: true });
  }

  /* Dia de cada compra e altura do degrau, os mesmos números do desenho em index.html (30 dias, R$ 20 mil). */
  const DEGRAUS = [[0, 20], [8, 18.8], [11, 16.4], [14, 14.5], [17, 11.3], [20, 8.6], [23, 4.5], [26, 3], [29, 0.6]];

  function ligarGrafico(limpezas) {
    const grafico = um('.retorno', percurso);
    const gasto = um('[data-gasto]', percurso);
    const ganho = um('[data-ganho]', percurso);
    const finais = [gasto.textContent, ganho.textContent];
    const ponta = criar('retorno-ponta');
    grafico.append(ponta);
    limpezas.push(() => {
      ponta.remove();
      grafico.style.removeProperty('--d');
      grafico.classList.remove('eh-antes');
      [gasto.textContent, ganho.textContent] = finais;
    });
    return (d) => {
      const dia = d * 30;
      const [, y] = DEGRAUS.findLast(([inicio]) => dia >= inicio);
      grafico.style.setProperty('--d', d);
      grafico.classList.toggle('eh-antes', dia < 11);
      ponta.style.left = `${d * 100}%`;
      ponta.style.bottom = `${(20 - y) * 5}%`;
      gasto.textContent = d === 1 ? finais[0] : reais(4850 * d);
      ganho.textContent = d === 1 ? finais[1] : reais((20 - y) * 1000);
    };
  }

  function andar(gsap, limpezas) {
    const { ScrollTrigger } = window;
    const faixaGuia = um('.percurso-guia', percurso);
    const telas = etapas.map((etapa) => um('.tela', etapa));
    const textos = etapas.map((etapa) => um('.etapa-texto', etapa));
    const valor = um('[data-ficha-valor]', percurso);
    const linha = criar('percurso-linha');
    const acesa = document.createElement('i');
    const nina = criar('viajante', 'N');
    const desenharGrafico = ligarGrafico(limpezas);
    const conta = { v: 2400 };
    let estacoes = [];
    let recuo = 0; // quanto o texto se afasta da tela quando sai do centro
    let aoAndar = null; // só no trilho vivo
    let chegada = 0; // 0: o viajante ainda fora da tela; 1: na primeira estação
    let f = 0;
    let contou = false;

    linha.append(acesa);
    faixaGuia.append(linha, nina);
    gsap.set(nina, { y: 23 });
    limpezas.push(() => {
      linha.remove();
      nina.remove();
      gsap.killTweensOf(conta);
      valor.textContent = reais(2400);
      gsap.set([...telas, ...textos], { clearProps: 'transform,opacity' });
      marcarGuia(0);
    });

    const medir = () => {
      const base = faixaGuia.getBoundingClientRect().left;
      estacoes = guia.map((link) => link.getBoundingClientRect().left - base + 22);
      recuo = Math.min(70, parseFloat(window.getComputedStyle(pista).columnGap) * 0.6 || 0);
    };
    const posicionar = () => {
      const x = chegada < 1 ? misturar(-60, estacoes[0], suave(chegada)) : entre(estacoes, f);
      gsap.set(nina, { x });
      gsap.set(acesa, { scaleX: limitar(x / faixaGuia.clientWidth) });
      marcarGuia(Math.round(f));
    };
    const contarFicha = () => {
      if (contou || f < 1.6) return;
      contou = true;
      gsap.fromTo(conta, { v: 0 }, {
        v: 2400, duration: 1.4, delay: 0.25, ease: 'power3.out', onUpdate: () => { valor.textContent = reais(conta.v); },
      });
    };
    valor.textContent = reais(0);

    medir();
    const aoRecalcular = () => {
      medir();
      (aoAndar || posicionar)();
    };
    ScrollTrigger.addEventListener('refresh', aoRecalcular);
    limpezas.push(() => ScrollTrigger.removeEventListener('refresh', aoRecalcular));

    ScrollTrigger.create({
      trigger: percurso, start: 'top 75%', end: 'top 10%', scrub: true,
      onUpdate(self) {
        chegada = self.progress;
        posicionar();
      },
      onRefresh(self) { chegada = self.progress; },
    });

    const gatilho = gatilhoDoTrilho();
    if (!gatilho) {
      // Carrossel nativo: o gráfico se desenha quando a última tela aparece.
      const mes = { d: 0 };
      desenharGrafico(0);
      const rolar = () => {
        f = indiceDaPista();
        posicionar();
        contarFicha();
      };
      const vigia = new IntersectionObserver(([entrada]) => {
        if (!entrada.isIntersecting) return;
        vigia.disconnect();
        gsap.to(mes, { d: 1, duration: 2.4, ease: 'power1.inOut', onUpdate: () => desenharGrafico(mes.d) });
      }, { threshold: 0.5 });
      vigia.observe(um('.retorno', percurso));
      pista.addEventListener('scroll', rolar, { passive: true });
      limpezas.push(() => {
        vigia.disconnect();
        gsap.killTweensOf(mes);
        pista.removeEventListener('scroll', rolar);
      });
      posicionar();
      return;
    }

    const passo = () => {
      gatilho.vars.onUpdate(gatilho); // o realce de cinema.js sai no evento de rolagem; aqui acompanha o scrub até parar
      f = gatilho.animation.progress() * (etapas.length - 1);
      posicionar();
      telas.forEach((tela, i) => {
        const longe = limitar(i - f, -1, 1);
        const fora = Math.abs(longe);
        gsap.set(tela, { rotationY: longe * -16, x: fora * 40, z: fora * -120, transformPerspective: 1300, transformOrigin: longe > 0 ? '0% 50%' : '100% 50%' });
        gsap.set(textos[i], { x: fora * -recuo, opacity: 1 - fora * 0.7 });
      });
      contarFicha();
      desenharGrafico(limitar((f - 2.3) / 0.66));
    };
    aoAndar = passo;
    gatilho.animation.eventCallback('onUpdate', passo);
    limpezas.push(() => gatilho.animation && gatilho.animation.eventCallback('onUpdate', null));
    passo();
  }

  /* ---------- Fio: traço, ponto e anel do clique ---------- */
  function criarFio(dono) {
    const fio = criar('fio');
    const partes = ['traco', 'ponto', 'anel'].map((nome) => criar(`fio-${nome}`));
    fio.append(...partes);
    dono.append(fio);
    const [traco, ponto, anel] = partes;
    return { fio, traco, ponto, anel };
  }

  /** Anda até p (0 a 1) do comprimento: o traço cresce e o ponto vai na frente. */
  function correrFio(gsap, { fio, traco, ponto }, p) {
    gsap.set(traco, { scaleY: p });
    gsap.set(ponto, { y: fio.offsetHeight * p });
  }

  // O campo de telefone se abre do meio para os lados.
  const CAMPO_FECHADO = { clipPath: 'inset(0% 46% 0% 46% round 36px)', scale: 0.86, opacity: 0 };
  const CAMPO_ABERTO = {
    clipPath: 'inset(0% 0% 0% 0% round 36px)', scale: 1, opacity: 1, duration: 1.15, ease: 'cine', clearProps: 'clipPath,transform,opacity',
  };

  function clique(gsap, limpezas) {
    const heroi = um('.heroi');
    const origens = um('.origens');
    const horizonte = um('.horizonte');
    const pecas = criarFio(heroi);
    const { fio, ponto, anel } = pecas;
    const estado = { solto: 0, rolado: 0 };
    limpezas.push(() => fio.remove());

    const medir = () => {
      const base = heroi.getBoundingClientRect().top;
      const topo = horizonte.offsetTop; // o clique acontece na linha do horizonte
      fio.style.top = `${topo}px`;
      fio.style.height = `${um('.faixa', origens).getBoundingClientRect().top - base - topo}px`;
    };
    const correr = () => correrFio(gsap, pecas, Math.max(estado.solto, estado.rolado));
    medir();

    gsap.set(anel, { opacity: 0 });
    const noTopo = window.scrollY < 80;
    const entrada = gsap.timeline({ paused: !noTopo });
    entrada
      .from(horizonte, { y: 260, opacity: 0, duration: 1.7, ease: 'cine' }, 0)
      .fromTo(um('.barra-tel', heroi), CAMPO_FECHADO, { ...CAMPO_ABERTO }, 0.75)
      .from(ponto, { scale: 0, duration: 0.5, ease: 'cine' }, 1.55)
      .to(ponto, { scale: 0.6, duration: 0.12, ease: 'power2.in' }, 2.05)
      .to(ponto, { scale: 1, duration: 0.4, ease: 'cine' }, 2.17)
      .fromTo(anel, { scale: 0.3, opacity: 0.9 }, { scale: 1.5, opacity: 0, duration: 0.9, ease: 'power2.out', immediateRender: false }, 2.12)
      .to(estado, { solto: 0.3, duration: 1.1, ease: 'cine-ida-volta', onUpdate: correr }, 2.3);
    if (!noTopo) entrada.progress(1);

    const descida = gsap.timeline({
      defaults: { ease: 'none', duration: 1 },
      scrollTrigger: { trigger: heroi, start: 'top top', end: () => `+=${window.innerHeight * 0.62}`, scrub: 0.4, invalidateOnRefresh: true, onRefreshInit: medir },
    });
    descida
      .to(estado, { rolado: 1, onUpdate: correr }, 0)
      .to(fio, { opacity: 0, duration: 0.12 }, 0.9)
      .to(horizonte, { scale: 1.12, transformOrigin: '50% 0%' }, 0);
    correr();
  }

  function volta(gsap, limpezas, largo) {
    const caixa = um('.volta');
    const cena = um('.volta-cena');
    const desenho = um('.volta-linha', caixa);
    const traco = um('.volta-acesa', caixa);
    const momentos = todos('.momento', caixa);
    const nina = criar('viajante', 'N');
    const comprimento = traco.getTotalLength();
    const estado = { p: 0 };
    caixa.append(nina);
    limpezas.push(() => {
      nina.remove();
      caixa.style.removeProperty('--p');
      momentos.forEach((momento) => momento.classList.add('aceso'));
    });

    const mover = () => {
      const { p } = estado;
      caixa.style.setProperty('--p', p);
      if (largo) {
        const ponto = traco.getPointAtLength(comprimento * p);
        gsap.set(nina, { x: (ponto.x / 1232) * caixa.clientWidth, y: caixa.clientHeight / 2 - 160 + (ponto.y / 320) * desenho.clientHeight });
      } else {
        gsap.set(nina, { x: 8.5, y: 18 + (caixa.clientHeight - 18) * p });
      }
      momentos.forEach((momento) => {
        const ponto = largo ? Number(momento.dataset.ponto) : (momento.offsetTop) / (caixa.clientHeight - 18);
        momento.classList.toggle('aceso', p >= ponto - 0.006 && (p > 0 || ponto === 0));
      });
    };
    // Com janela alta a volta fica presa (sticky): o percurso termina um pouco antes de ela soltar.
    const fim = () => {
      const folga = parseFloat(window.getComputedStyle(cena, '::after').height) || 0;
      if (!largo) return 'bottom 60%';
      if (!folga) return 'top 7%';
      return `+=${window.innerHeight * 0.55 - parseFloat(window.getComputedStyle(caixa).top) + folga * 0.88}`;
    };
    gsap.to(estado, {
      p: 1, ease: 'none', onUpdate: mover,
      scrollTrigger: { trigger: cena, start: largo ? 'top 55%' : 'top 60%', end: fim, scrub: 0.5, invalidateOnRefresh: true, onRefresh: mover },
    });
    mover();
  }

  function toques(gsap, limpezas) {
    const trilha = um('.trilha');
    const conteiner = trilha.closest('[data-abas]');
    const datas = todos('li', trilha);
    const linha = criar('trilha-linha');
    const nina = criar('viajante', 'N');
    const credito = criar('credito');
    const estado = { f: 0 };
    let pontos = [];
    trilha.append(linha, nina, credito);

    const medir = () => {
      const deitada = window.innerWidth >= 768;
      pontos = datas.map((li) => ({ x: li.offsetLeft + 11, y: li.offsetTop + (deitada ? 11 : 20) }));
    };
    const mover = () => {
      const { f } = estado;
      const deitada = window.innerWidth >= 768;
      const x = entre(pontos.map((p) => p.x), f);
      const y = entre(pontos.map((p) => p.y), f);
      gsap.set(nina, { x, y });
      Object.assign(linha.style, {
        left: `${pontos[0].x - (deitada ? 0 : 1)}px`, top: `${pontos[0].y - (deitada ? 1 : 0)}px`,
        width: `${deitada ? x - pontos[0].x : 2}px`, height: `${deitada ? 2 : y - pontos[0].y}px`,
      });
      datas.forEach((li, i) => li.classList.toggle('aceso', f >= i - 0.12));
    };
    const alvoDoCredito = () => pontos[trilha.dataset.credito === '0' ? 0 : 2];
    const creditar = (evento) => {
      gsap.to(credito, { ...alvoDoCredito(), duration: evento ? 0.9 : 0, ease: 'cine-ida-volta', overwrite: 'auto' });
    };
    medir();
    creditar();
    mover();
    gsap.from(credito, { scale: 2.2, opacity: 0, duration: 0.7, ease: 'cine', scrollTrigger: { trigger: trilha, start: 'top 45%', once: true } });
    gsap.to(estado, {
      f: 3, ease: 'none', onUpdate: mover,
      scrollTrigger: {
        trigger: trilha, start: 'top 82%', end: () => (window.innerWidth >= 768 ? 'top 32%' : 'bottom 62%'), scrub: 0.5, invalidateOnRefresh: true,
        onRefresh() {
          medir();
          mover();
          creditar();
        },
      },
    });
    conteiner.addEventListener('setz:aba', creditar);
    limpezas.push(() => {
      conteiner.removeEventListener('setz:aba', creditar);
      gsap.killTweensOf(credito);
      [linha, nina, credito].forEach((el) => el.remove());
      datas.forEach((li) => li.classList.remove('aceso'));
    });
  }

  function pouso(gsap, limpezas) {
    const fecho = um('.fecho');
    const pecas = criarFio(fecho);
    const { fio, anel } = pecas;
    const estado = { p: 0 };
    limpezas.push(() => fio.remove());
    const medir = () => {
      const titulo = um('.gigante', fecho).getBoundingClientRect().top - fecho.getBoundingClientRect().top;
      fio.style.top = '0px';
      fio.style.height = `${titulo - 44}px`;
    };
    const correr = () => correrFio(gsap, pecas, estado.p);
    medir();
    gsap.set(anel, { opacity: 0, y: () => fio.offsetHeight });
    gsap.timeline({
      scrollTrigger: { trigger: fecho, start: 'top 85%', end: 'top 25%', scrub: 0.4, invalidateOnRefresh: true, onRefreshInit: medir },
    }).fromTo(estado, { p: 0 }, { p: 1, ease: 'none', onUpdate: correr });
    gsap.fromTo(anel, { scale: 0.3, opacity: 0.9 }, {
      scale: 1.7, opacity: 0, duration: 1.1, ease: 'power2.out', immediateRender: false,
      scrollTrigger: { trigger: fecho, start: 'top 23%', once: true },
    });
    const barra = um('.barra-tel', fecho);
    gsap.fromTo(barra, CAMPO_FECHADO, { ...CAMPO_ABERTO, scrollTrigger: { trigger: barra, start: 'top 90%', once: true } });
    correr();
  }

  function ligarCinema() {
    const { gsap } = window;
    todos('.momento').forEach((momento) => momento.classList.add('aceso'));
    if (!gsap || !document.documentElement.classList.contains('cine-pronto')) return;
    // "ponteiro" repete a condição de cinema.js: quando ele remonta, esta página remonta logo depois dele.
    gsap.matchMedia().add({
      mexe: '(prefers-reduced-motion: no-preference)',
      largo: '(min-width: 1024px)',
      ponteiro: '(min-width: 768px) and (hover: hover) and (pointer: fine)',
    }, ({ conditions }) => {
      if (!conditions.mexe) return undefined;
      const limpezas = [];
      clique(gsap, limpezas);
      andar(gsap, limpezas);
      volta(gsap, limpezas, conditions.largo);
      toques(gsap, limpezas);
      pouso(gsap, limpezas);
      return () => limpezas.reverse().forEach((limpar) => limpar());
    });
  }

  /* A aba escolhe qual contato recebe o crédito. Vem antes do cinema, que lê a escolha para mover o anel. */
  function ligarCredito() {
    const trilha = um('.trilha');
    trilha.closest('[data-abas]').addEventListener('setz:aba', (evento) => {
      trilha.dataset.credito = evento.detail.indice === 0 ? '0' : '2';
    });
  }

  ligarMenu();
  ligarGuia();
  ligarCredito();
  ligarCinema();
})();
