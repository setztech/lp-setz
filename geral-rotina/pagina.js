/* A3 geral-rotina: menu, barra de telefone que abre, passeio preso e linha do ciclo.
   Carrega depois de cinema.js, que já decidiu se a página se move (.cine-pronto) ou não. */
(function () {
  'use strict';

  const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cine = window.SETZCine;
  const vivo = () => document.documentElement.classList.contains('cine-pronto');

  /* ---------- Menu do celular ---------- */
  const menu = document.querySelector('.topo-menu');
  menu.addEventListener('click', (evento) => {
    if (evento.target.closest('a, button')) menu.open = false;
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || !menu.open) return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });
  document.addEventListener('click', (evento) => {
    if (!menu.contains(evento.target)) menu.open = false;
  });

  /* ---------- Barra de telefone que abre, câmera entrando pelo herói e cortina do passeio ---------- */
  if (vivo()) {
    const { gsap, ScrollTrigger } = window;
    const barras = [...document.querySelectorAll('.barra-tel')];
    const recua = document.querySelector('[data-recua]');
    barras.forEach((barra, i) => {
      // -4px: folga para o contorno de foco do botão. clearProps devolve a barra inteira no fim.
      gsap.set(barra, { clipPath: 'inset(-4px 100% -4px 0% round 40px)' });
      const abrir = gsap.to(barra, {
        clipPath: 'inset(-4px 0% -4px 0% round 40px)', duration: 1.3, delay: i ? 0.3 : 0.6, ease: 'cine-ida-volta', paused: true, clearProps: 'clipPath',
      });
      ScrollTrigger.create({ trigger: barra, start: 'top 96%', once: true, onEnter: () => abrir.play() });
      barra.addEventListener('focusin', () => abrir.progress(1), { once: true });
    });
    gsap.to(recua, {
      scale: 1.1, opacity: 0, transformOrigin: '50% 60%', ease: 'none',
      scrollTrigger: { trigger: recua.parentElement, start: 'top top', end: 'bottom 30%', scrub: 0.6 },
    });
    // A mesma cortina da camada, mas em px: em % ela chegaria tarde numa seção de seis telas de altura.
    const passeio = document.querySelector('.passeio');
    const lado = window.innerWidth < 768 ? '4%' : '7%'; // a margem do texto é menor no celular
    gsap.fromTo(passeio, { clipPath: `inset(96px ${lado} 0px ${lado} round 48px 48px 0px 0px)` }, {
      clipPath: 'inset(0px 0% 0px 0% round 0px 0px 0px 0px)', ease: 'none',
      scrollTrigger: { trigger: passeio, start: 'top bottom', end: 'top 30%', scrub: true },
    });
    menosMovimento.addEventListener('change', () => {
      gsap.killTweensOf([...barras, recua, passeio]);
      gsap.set([...barras, recua, passeio], { clearProps: 'all' });
    });
  }

  /* ---------- Passeio ----------
     No HTML cada tela mora no seu bloco, como lista. Com espaço, as telas vão para o palco preso,
     onde a camada de cinema faz a troca com corte de câmera (data-cine="telas"). */
  const corpo = document.querySelector('.passeio-corpo');
  const palco = corpo.querySelector('[data-palco]');
  const abas = [...corpo.querySelectorAll('[role="tab"]')];
  const blocos = [...corpo.querySelectorAll('[data-etapa]')];
  const lugares = blocos.map((bloco) => bloco.querySelector('.tela-lugar'));
  const telas = blocos.map((bloco) => bloco.querySelector('.tela'));
  const cena = palco.querySelector('.palco-cena');
  const cabePreso = window.matchMedia('(min-width: 1024px) and (min-height: 600px)');
  let pelaRolagem = false; // a troca veio da rolagem, então não rola de novo
  let destino = null; // rolagem pedida por uma aba: ignora os blocos do caminho
  let limite = 0;
  let guarda = 0;
  let pilha = null;

  const abaAtual = () => Math.max(0, abas.findIndex((aba) => aba.getAttribute('aria-selected') === 'true'));

  function arrumarPasseio() {
    const preso = cabePreso.matches;
    const atual = abaAtual();
    corpo.classList.toggle('eh-preso', preso);
    window.clearTimeout(guarda);
    if (pilha) pilha.remove();
    pilha = null;
    if (preso) {
      pilha = document.createElement('div');
      pilha.className = 'palco-telas';
      pilha.dataset.cine = 'telas';
      cena.prepend(pilha);
    }
    telas.forEach((tela, i) => {
      if (vivo()) window.gsap.set(tela, { clearProps: 'all' });
      (preso ? pilha : lugares[i]).append(tela);
      tela.setAttribute('role', preso ? 'tabpanel' : 'group');
      tela.hidden = preso && i !== atual;
    });
    if (!preso || !cine) return;
    cine.iniciar(pilha);
    // A camada começa na primeira tela; se a página já estava em outra, avisa qual é.
    if (atual) corpo.dispatchEvent(new CustomEvent('setz:aba', { detail: { indice: atual, arrumando: true } }));
  }
  arrumarPasseio();
  cabePreso.addEventListener('change', arrumarPasseio);

  const observador = new IntersectionObserver((entradas) => {
    if (!corpo.classList.contains('eh-preso')) return;
    entradas.forEach((entrada) => {
      const i = blocos.indexOf(entrada.target);
      if (!entrada.isIntersecting || (destino !== null && destino !== i)) return;
      destino = null;
      pelaRolagem = true;
      abas[i].click();
      pelaRolagem = false;
    });
  }, { rootMargin: '-50% 0px -50% 0px' });
  blocos.forEach((bloco) => observador.observe(bloco));

  /* site.js esconde na hora a tela que sai. Aqui ela fica até a câmera terminar de sair (0,4 s) e só
     então some de verdade, para o motion de dentro recomeçar na próxima visita. */
  let visivel = abaAtual();
  corpo.addEventListener('setz:aba', (evento) => {
    const atual = evento.detail.indice;
    if (vivo() && pilha && visivel !== atual) {
      telas[visivel].hidden = false;
      window.clearTimeout(guarda);
      guarda = window.setTimeout(() => telas.forEach((tela, i) => { tela.hidden = pilha !== null && i !== atual; }), 450);
    }
    visivel = atual;
    if (pelaRolagem || evento.detail.arrumando) return;
    destino = evento.detail.indice;
    window.clearTimeout(limite);
    limite = window.setTimeout(() => { destino = null; }, 1500);
    const caixa = blocos[destino].getBoundingClientRect();
    const topo = window.scrollY + caixa.top - (window.innerHeight - caixa.height) / 2;
    if (cine && cine.lenis) cine.lenis.scrollTo(topo, { duration: 1.2 });
    else window.scrollTo({ top: topo, behavior: vivo() ? 'smooth' : 'auto' });
  });

  /* ---------- Ciclo ----------
     Deitada, quem desenha a linha é a camada (data-cine="desenhar"); aqui a luz segue a ponta do traço e
     acende cada momento quando ela chega. Em pé, no celular, a linha acompanha o meio da tela. */
  const trilha = document.querySelector('[data-ciclo]');
  const momentos = [...trilha.querySelectorAll('.momento')];
  const horas = momentos.map((momento) => momento.querySelector('.momento-hora'));
  const traco = trilha.querySelector('.ciclo-aceso');
  const luz = trilha.querySelector('.ciclo-luz');
  const deitada = window.matchMedia('(min-width: 1024px)');
  const PASSO = 176; // distância entre dois momentos no desenho, que tem 1232 de largura
  const comprimento = traco.getTotalLength();

  function acenderMomento(i, aceso) {
    momentos[i].classList.toggle('aceso', aceso);
    const hora = horas[i];
    if (!aceso || !vivo() || hora.dataset.cine) return;
    hora.dataset.cine = 'numero'; // o horário gira uma vez, quando a linha chega
    cine.iniciar(hora);
  }

  function acender() {
    if (!vivo()) {
      trilha.style.setProperty('--p', 1);
      momentos.forEach((_, i) => acenderMomento(i, true));
      return;
    }
    if (deitada.matches) {
      const falta = parseFloat(traco.style.strokeDashoffset);
      const ponta = traco.getPointAtLength(comprimento - (Number.isFinite(falta) ? falta : 0));
      luz.style.transform = `translate(${(ponta.x / 1232) * trilha.clientWidth}px, ${ponta.y}px)`;
      momentos.forEach((_, i) => acenderMomento(i, ponta.x >= i * PASSO - 4));
      return;
    }
    const caixa = trilha.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (window.innerHeight * 0.62 - caixa.top) / caixa.height));
    trilha.style.setProperty('--p', p);
    momentos.forEach((momento, i) => acenderMomento(i, p >= (momento.offsetTop + 30) / caixa.height));
  }
  acender();

  if (vivo()) {
    // O traço anda com atraso suave, por isso a leitura é por quadro, só com a trilha por perto.
    new IntersectionObserver(([entrada]) => {
      window.gsap.ticker.remove(acender);
      if (entrada.isIntersecting) window.gsap.ticker.add(acender);
      else acender();
    }, { rootMargin: '20% 0px' }).observe(trilha);
    menosMovimento.addEventListener('change', () => {
      window.gsap.ticker.remove(acender);
      acender();
    });
  }
})();
