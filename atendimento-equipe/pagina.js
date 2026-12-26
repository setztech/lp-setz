/* B2: menu do celular, mesa de distribuição, "todos ou só os meus" e os movimentos que são só desta página
   (o resto vem de site.js, motions.js e cinema.js). Carrega por último: usa o GSAP que cinema.js registrou
   e só anima com <html class="cine-pronto">. Sem isso, tudo já nasce no estado final do HTML.
     abertura   conversas soltas e fora de foco viram lista, e cada "Você" vira o nome de quem respondeu
     gestos     a câmera se aproxima do ponto do gesto e abre de novo quando ele acontece
     degraus    fio, número e tela de cada passo
     mesa       a rolagem entrega as conversas da fila, uma por pessoa
     espera     aproximação na foto do painel, junto com os 27 s
     medidas    risco do nome antigo e linha azul dos planos
     fecho      as fileiras de "Você" correm em sentidos opostos */
(function () {
  'use strict';

  const CURVA = 'cine';
  const IDA_VOLTA = 'cine-ida-volta';
  const LARGO = '(min-width: 768px) and (hover: hover) and (pointer: fine)';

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

  /** Marca o botão apertado de um grupo e avisa qual foi. */
  function ligarChave(grupo, aoEscolher) {
    const botoes = [...grupo.querySelectorAll('button')];
    botoes.forEach((botao) => botao.addEventListener('click', () => {
      botoes.forEach((b) => b.setAttribute('aria-pressed', String(b === botao)));
      aoEscolher(botao);
    }));
  }

  function ligarVisao(bloco) {
    ligarChave(bloco.querySelector('.chave'), (botao) => bloco.classList.toggle('so-meus', botao.dataset.ver === 'meus'));
  }

  /* ---------- Mesa: estado e DOM. O movimento, quando existe, entra por mesa.aoTrocar. ---------- */

  function criarMesa(el) {
    // Para qual pessoa vai cada conversa, na ordem de chegada.
    const DESTINOS = { rodizio: [0, 1, 2, 0, 1, 2, 0, 1, 2], sorteio: [2, 0, 2, 1, 0, 2, 1, 2, 0] };
    const pessoas = [...el.querySelectorAll('[data-pessoa]')];
    const volta = el.querySelector('.ui-fila-volta');
    const chamados = [...el.querySelectorAll('.chamado')].sort((a, b) => a.dataset.ordem - b.dataset.ordem);
    const mesa = { el, chamados, modo: 'rodizio', aoTrocar: null };

    mesa.contar = (feitas) => {
      const proximo = mesa.modo === 'rodizio' ? feitas % pessoas.length : -1;
      pessoas.forEach((pessoa, i) => {
        const total = DESTINOS[mesa.modo].slice(0, feitas).filter((destino) => destino === i).length;
        pessoa.classList.toggle('eh-proximo', i === proximo);
        pessoa.querySelector('.ui-fila-carga').textContent = i === proximo
          ? 'Recebe a próxima'
          : `${total} ${total === 1 ? 'conversa' : 'conversas'}`;
      });
      el.classList.toggle('mesa--esperando', feitas < chamados.length);
    };
    ligarChave(el.querySelector('.chave'), (botao) => {
      mesa.modo = botao.dataset.modo;
      chamados.forEach((c, i) => pessoas[DESTINOS[mesa.modo][i]].querySelector('.pista').append(c));
      volta.textContent = mesa.modo === 'rodizio' ? 'Depois de Nina, volta para Ana.' : 'No sorteio, a próxima pode cair com qualquer pessoa da fila.';
      if (mesa.aoTrocar) mesa.aoTrocar();
      else mesa.contar(chamados.length);
    });
    return mesa;
  }

  /* ---------- Movimentos ---------- */

  function abertura(gsap, limpezas) {
    const heroi = document.querySelector('.heroi');
    const lista = heroi.querySelector('.lista');
    const linhas = heroi.querySelector('.lista-linhas');
    const corpos = [...lista.querySelectorAll('.linha-corpo')];
    const nomes = corpos.map((c) => c.querySelector('.autor strong'));
    const voces = corpos.map((c) => c.querySelector('.autor-antes'));
    const empilhado = window.innerWidth < 1000;
    const largura = empilhado ? 0 : lista.offsetWidth;

    // Onde cada conversa está solta: x em larguras da lista, o resto em px e graus.
    const SOLTAS = [
      { x: -0.2, y: 190, z: 90, r: -10, ry: 22, b: 2 },
      { x: 0.16, y: -70, z: -260, r: 7, ry: -26, b: 7 },
      { x: -0.3, y: -110, z: -120, r: 12, ry: 18, b: 5 },
      { x: 0.1, y: 70, z: 130, r: -6, ry: -14, b: 3 },
      { x: -0.08, y: -250, z: -340, r: 5, ry: 30, b: 9 },
    ];
    const vultos = [[-34, -6, 9], [38, 34, 13], [-14, 78, 7]].map(([esquerda, topo, desfoque]) => {
      const vulto = document.createElement('span');
      vulto.className = 'vulto';
      vulto.textContent = 'Você';
      vulto.setAttribute('aria-hidden', 'true');
      Object.assign(vulto.style, { left: `${esquerda}%`, top: `${topo}%`, filter: `blur(${desfoque}px)` });
      lista.append(vulto);
      return vulto;
    });
    limpezas.push(() => vultos.forEach((v) => v.remove()));

    gsap.set(linhas, { '--solto': 1 });
    gsap.set(vultos, { opacity: 0 });
    gsap.set(voces, { opacity: 1 });
    gsap.set(nomes, { yPercent: 115 });
    corpos.forEach((corpo, i) => {
      const s = SOLTAS[i];
      gsap.set(corpo, {
        transformPerspective: 1100, x: s.x * largura, y: empilhado ? s.y * 0.6 : s.y, z: s.z - 260, rotation: empilhado ? s.r * 0.6 : s.r,
        rotationY: s.ry, filter: `blur(${s.b + 6}px)`, opacity: 0,
        backgroundColor: '#1F2228', borderColor: '#4A4E56', borderRadius: 12,
      });
    });

    const ORDEM = 1.05; // quando a primeira conversa começa a ir para o lugar
    const linha = gsap.timeline({ paused: true });
    linha.to(vultos, { opacity: 1, duration: 0.9, stagger: 0.1, ease: 'power2.out' }, 0)
      .to(vultos, { opacity: 0, scale: 0.8, duration: 1, stagger: 0.08, ease: 'power2.in' }, ORDEM);
    corpos.forEach((corpo, i) => {
      const s = SOLTAS[i];
      const parte = ORDEM + i * 0.13;
      linha
        .to(corpo, { opacity: 1, z: s.z, filter: `blur(${s.b}px)`, duration: 1, ease: 'power2.out' }, i * 0.07)
        .to(corpo, { x: 0, y: 0, z: 0, rotation: 0, rotationY: 0, filter: 'blur(0px)', duration: 1.15, ease: IDA_VOLTA }, parte)
        .to(corpo, {
          backgroundColor: 'rgba(31, 34, 40, 0)', borderColor: 'rgba(74, 78, 86, 0)', borderBottomColor: '#3A3E47', borderRadius: 0,
          duration: 0.5, ease: 'power1.out',
        }, parte + 0.8)
        .to(voces[i], { yPercent: -115, duration: 0.55, ease: CURVA }, parte + 1)
        .to(nomes[i], { yPercent: 0, duration: 0.7, ease: CURVA }, parte + 1.05);
    });
    linha.to(linhas, { '--solto': 0, duration: 1.3, ease: IDA_VOLTA }, ORDEM)
      .set(corpos, { clearProps: 'all' })
      .set([...nomes, ...voces], { clearProps: 'all' });
    // No celular a lista fica abaixo da dobra: só se arruma quando a pessoa chega nela.
    window.ScrollTrigger.create({ trigger: linhas, start: 'top 72%', once: true, onEnter: () => linha.play() });

    const seguir = (e) => {
      if (linha.progress() === 1) return;
      gsap.to(linhas, {
        '--px': (e.clientX / window.innerWidth) * 2 - 1, '--py': (e.clientY / window.innerHeight) * 2 - 1,
        duration: 0.9, ease: 'power3.out', overwrite: 'auto',
      });
    };
    if (window.matchMedia(LARGO).matches) {
      window.addEventListener('pointermove', seguir, { passive: true });
      limpezas.push(() => window.removeEventListener('pointermove', seguir));
    }

    // Saída: o texto recua e a lista passa à frente, em ritmos diferentes.
    if (empilhado) return;
    gsap.timeline({ defaults: { ease: 'none', duration: 1 }, scrollTrigger: { trigger: heroi, start: 'top top', end: 'bottom top', scrub: 0.5 } })
      .to('.heroi-texto', { y: 140, scale: 0.94, opacity: 0.15, transformOrigin: '0 50%' }, 0)
      .to(lista, { y: -60 }, 0);
  }

  function gestos(gsap, limpezas) {
    const conteiner = document.querySelector('.gestos [data-abas]');
    const telas = [...conteiner.querySelectorAll('.tela-corte')];
    const largo = window.matchMedia(LARGO).matches;
    telas.forEach((tela) => gsap.set(tela.firstElementChild, { transformOrigin: tela.dataset.olho }));

    const vigias = !largo ? [] : telas.map((tela) => {
      const conversa = tela.firstElementChild;
      const vira = conversa.querySelector('.vira');
      const vespera = vira.previousElementSibling;
      let perto = false;
      const vigia = new window.MutationObserver(() => {
        const agora = vira.classList.contains('eh-espera') && !vespera.classList.contains('eh-espera');
        if (agora === perto) return;
        perto = agora;
        gsap.to(conversa, perto
          ? { scale: 1.24, duration: 1.1, delay: 0.25, ease: IDA_VOLTA, overwrite: true }
          : { scale: 1, duration: 0.9, ease: CURVA, overwrite: true });
      });
      [vira, vespera].forEach((el) => vigia.observe(el, { attributes: true, attributeFilter: ['class'] }));
      return vigia;
    });

    // Corte seco: a conversa nova já aparece de perto, no ponto do gesto, e a câmera abre.
    const cortar = ({ detail: { painel } }) => {
      gsap.fromTo(painel.querySelector('.ui-conversa'),
        { scale: largo ? 1.7 : 1.25, filter: 'blur(6px)' },
        { scale: 1, filter: 'blur(0px)', duration: 1.2, ease: CURVA, overwrite: true, clearProps: 'filter' });
      gsap.fromTo(painel.querySelectorAll('.painel-texto > *'),
        { opacity: 0, x: 36 },
        { opacity: 1, x: 0, duration: 0.7, stagger: 0.06, ease: CURVA, overwrite: true, clearProps: 'opacity,transform' });
    };
    conteiner.addEventListener('setz:aba', cortar);
    limpezas.push(() => {
      conteiner.removeEventListener('setz:aba', cortar);
      vigias.forEach((v) => v.disconnect());
      const presos = conteiner.querySelectorAll('.ui-conversa, .painel-texto > *');
      gsap.killTweensOf(presos);
      gsap.set(presos, { clearProps: 'opacity,transform,filter' });
    });
  }

  function degraus(gsap) {
    document.querySelectorAll('.degrau').forEach((degrau) => {
      gsap.timeline({ defaults: { ease: CURVA }, scrollTrigger: { trigger: degrau, start: 'top 82%', once: true } })
        .fromTo(degrau, { '--fio': 0 }, { '--fio': 1, duration: 1.1, ease: IDA_VOLTA }, 0)
        .from(degrau.querySelector('.degrau-numero > span'), { yPercent: 108, duration: 1.1 }, 0.25)
        .from(degrau.querySelector('.degrau-texto').children, { opacity: 0, y: 26, duration: 0.8, stagger: 0.08 }, 0.4)
        .from(degrau.querySelector('.ui-figura'), { opacity: 0, x: 70, rotationY: -16, transformPerspective: 1100, transformOrigin: '100% 50%', duration: 1.1, clearProps: 'transform,opacity' }, 0.4);
    });
  }

  function animarMesa(mesa) {
    return (gsap, limpezas) => {
      const { ScrollTrigger } = window;
      const { el, chamados } = mesa;
      const tela = el.querySelector('.mesa-tela');
      const lugar = el.querySelector('.entrada-lugar');
      const presa = window.matchMedia(LARGO).matches && window.innerHeight >= 640;
      const VAO = 8;
      let pontos = [];
      let feitas = -1;
      let repeticao = null;

      // Posição na tela pelo layout, que os transforms não alteram.
      const posicao = (alvo) => {
        let x = 0;
        let y = 0;
        for (let no = alvo; no && no !== tela; no = no.offsetParent) {
          x += no.offsetLeft;
          y += no.offsetTop;
        }
        return { x, y };
      };
      const medir = () => {
        const inicio = posicao(lugar);
        let soma = 0;
        pontos = chamados.map((c) => {
          const fim = posicao(c);
          const ponto = { filaX: inicio.x + soma - fim.x, filaY: inicio.y - fim.y, largura: c.offsetWidth + VAO };
          soma += ponto.largura;
          return ponto;
        });
      };
      medir();

      // A profundidade da espera: quem está no fim da fila fica mais longe e fora de foco.
      const longe = (k) => ({ scale: 1 - Math.min(k, 6) * 0.045, opacity: Math.max(0.3, 1 - k * 0.13), filter: `blur(${Math.min(k, 6) * 0.45}px)` });
      const linha = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
      const andou = (i, passo) => pontos.slice(0, passo).reduce((x, p) => x - p.largura, pontos[i].filaX);
      chamados.forEach((c, i) => {
        linha.fromTo(c,
          { x: () => pontos[i].filaX, y: () => pontos[i].filaY, backgroundColor: '#EEF0F2', transformOrigin: '0 50%', ...longe(i) },
          { x: () => andou(i, Math.min(1, i)), ...(i ? longe(i - 1) : {}), duration: i ? 0.7 : 0.01, immediateRender: true }, i ? 0.3 : 0);
        for (let passo = 1; passo < i; passo += 1) {
          linha.to(c, { x: () => andou(i, passo + 1), ...longe(i - passo - 1), duration: 0.7 }, passo + 0.3);
        }
        // Voo: x e y com curvas diferentes desenham um arco; no meio a conversa vem para perto da câmera.
        linha
          .to(c, { x: 0, duration: 0.8, ease: 'power2.out' }, i + 0.1)
          .to(c, { y: 0, duration: 0.8, ease: 'power2.in' }, i + 0.1)
          .to(c, { scale: 1.16, backgroundColor: '#C6F04A', duration: 0.35, ease: 'power2.out' }, i + 0.1)
          .to(c, { scale: 1, duration: 0.45, ease: 'power2.in' }, i + 0.45)
          .to(c, { backgroundColor: '#EEF0F2', duration: 0.6, ease: 'none' }, i + 1);
      });
      linha.to({}, { duration: 0.3 });
      const conferir = () => {
        const tempo = linha.time();
        const agora = Math.min(chamados.length, Math.max(0, Math.floor(tempo + 0.1)));
        chamados.forEach((c, i) => c.classList.toggle('eh-indo', tempo > i + 0.1 && tempo < i + 0.95));
        if (agora === feitas) return;
        feitas = agora;
        mesa.contar(feitas);
      };
      linha.eventCallback('onUpdate', conferir);
      conferir();

      const gatilho = ScrollTrigger.create({
        animation: linha,
        trigger: el,
        pin: presa,
        anticipatePin: presa ? 1 : 0,
        start: () => {
          if (!presa) return 'top 50%';
          const nav = document.querySelector('[data-nav]');
          const topo = nav.offsetTop + nav.offsetHeight;
          return `top ${Math.round(Math.max(topo + 12, topo + (window.innerHeight - topo - el.offsetHeight) / 2))}px`;
        },
        end: () => (presa ? `+=${Math.round(window.innerHeight * 2.2)}` : 'bottom 75%'),
        scrub: 0.6,
        invalidateOnRefresh: true,
        onUpdate: () => repeticao && repeticao.kill(),
      });
      ScrollTrigger.addEventListener('refreshInit', medir);
      // Antes de prender, a mesa se levanta e chega perto.
      gsap.from(tela, {
        rotationX: 16, scale: 0.9, transformPerspective: 1400, transformOrigin: '50% 100%', ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 35%', scrub: 0.6 },
      });

      // Trocou o modo: as mesmas conversas são entregues de novo, até onde a rolagem já tinha chegado.
      mesa.aoTrocar = () => {
        const ate = gatilho.progress;
        if (repeticao) repeticao.kill();
        const correndo = gatilho.getTween();
        if (correndo) correndo.kill();
        medir();
        linha.progress(0).invalidate();
        feitas = -1;
        conferir();
        repeticao = gsap.to(linha, { progress: ate, duration: 0.4 + ate * 3.6, ease: 'power1.inOut' });
      };
      limpezas.push(() => {
        ScrollTrigger.removeEventListener('refreshInit', medir);
        if (repeticao) repeticao.kill();
        mesa.aoTrocar = null;
        chamados.forEach((c) => c.classList.remove('eh-indo'));
        mesa.contar(chamados.length);
      });
    };
  }

  function espera(gsap) {
    const janela = document.querySelector('.recorte--cartoes');
    gsap.from(janela.querySelector('img'), {
      xPercent: 0, x: 0, scale: 1, ease: 'power1.inOut',
      scrollTrigger: { trigger: janela, start: 'top 80%', end: 'center 45%', scrub: 0.8 },
    });
  }

  function medidas(gsap) {
    const item = document.querySelector('.ditos > div:last-child');
    gsap.fromTo(item, { '--risco': 0 }, { '--risco': 1, ease: 'none', scrollTrigger: { trigger: item, start: 'center 72%', end: 'center 50%', scrub: 0.5 } });
    gsap.fromTo('.plano', { '--medida': 0 }, {
      '--medida': 1, duration: 1.4, stagger: 0.12, ease: IDA_VOLTA, scrollTrigger: { trigger: '.planos-linhas', start: 'top 80%', once: true },
    });
  }

  function fecho(gsap) {
    const secao = document.querySelector('.fecho');
    const eco = secao.querySelector('.eco');
    const linha = gsap.timeline({ defaults: { ease: 'none', duration: 1 }, scrollTrigger: { trigger: secao, start: 'top bottom', end: 'bottom bottom', scrub: 0.6 } });
    linha.fromTo(eco, { scale: 1.3 }, { scale: 1 }, 0);
    [...eco.children].forEach((fileira, i) => linha.fromTo(fileira, { x: () => window.innerWidth * (i % 2 ? 0.22 : -0.16) }, { x: 0 }, 0));
    window.ScrollTrigger.create({ trigger: secao, start: 'top 35%', end: 'max', toggleClass: { targets: eco, className: 'eco--aceso' } });
  }

  ligarMenu();
  ligarVisao(document.querySelector('[data-visao]'));
  const mesa = criarMesa(document.querySelector('[data-mesa]'));

  if (document.documentElement.classList.contains('cine-pronto')) {
    const { gsap } = window;
    gsap.matchMedia().add({ mexe: '(prefers-reduced-motion: no-preference)', largo: LARGO, lado: '(min-width: 1000px)' }, ({ conditions }) => {
      if (!conditions.mexe) return undefined;
      const limpezas = [];
      [abertura, gestos, degraus, animarMesa(mesa), espera, medidas, fecho].forEach((ligar) => ligar(gsap, limpezas));
      // A mesa cria um pin depois dos gatilhos de cinema.js: põe todos na ordem da página antes de medir.
      window.ScrollTrigger.sort();
      window.ScrollTrigger.refresh();
      return () => limpezas.forEach((limpar) => limpar());
    });
  }
})();
