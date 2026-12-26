/* Comportamento só desta página: quadro, menu, ações da automação, busca nas perguntas e, no fim, o cinema
   que assets/cinema.js não tem (luz em colunas, cartões caindo na mesa, gargalo, peças dos blocos).
   Carrega ANTES de motions.js, que lê o quadro assim que inicia; por isso o cinema daqui espera o
   DOMContentLoaded, quando cinema.js já montou a parte dele. */
(function () {
  'use strict';

  const um = (seletor, raiz = document) => raiz.querySelector(seletor);
  const todos = (seletor) => [...document.querySelectorAll(seletor)];

  const parado = /[?&]cine=reduzido(&|$)/.test(window.location.search)
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const comCinema = !parado && Boolean(window.gsap && window.ScrollTrigger && window.SplitText);

  // O quadro só começa a mover cartões depois que a mesa fica plana (armarQuadro devolve o atributo).
  const quadro = um('.palco-quadro .ui-quadro');
  if (comCinema) quadro.removeAttribute('data-motion');

  /* ---------- Quadro: no celular só o Beto anda, para o cartão parado da Lia continuar à vista ---------- */

  if (window.matchMedia('(max-width: 640px)').matches) {
    um('[data-mover-para="ganho"]').removeAttribute('data-mover-para');
  }

  // No celular a câmera vira recortes pequenos: a parte da linha que conta a história, não a linha inteira.
  if (window.matchMedia('(max-width: 767.98px)').matches) {
    todos('[data-foco-celular]').forEach((li) => { li.dataset.foco = li.dataset.focoCelular; });
  }

  /* ---------- Menu do celular ---------- */

  const nav = um('.nav');
  const menu = um('.nav-menu');

  function abrirMenu(aberto) {
    nav.classList.toggle('eh-aberta', aberto);
    menu.setAttribute('aria-expanded', String(aberto));
    menu.textContent = aberto ? 'Fechar' : 'Menu';
  }

  menu.addEventListener('click', () => abrirMenu(!nav.classList.contains('eh-aberta')));
  document.addEventListener('click', (evento) => {
    const noItem = evento.target.closest('.nav-gaveta a, .nav-gaveta button');
    if (noItem || !nav.contains(evento.target)) abrirMenu(false);
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || !nav.classList.contains('eh-aberta')) return;
    abrirMenu(false);
    menu.focus();
  });

  /* ---------- Automação: cada botão liga ou desliga uma ação da regra ---------- */

  const acoes = todos('[data-acao]');
  acoes.forEach((botao) => botao.addEventListener('click', () => {
    const ligada = botao.getAttribute('aria-pressed') !== 'true';
    botao.setAttribute('aria-pressed', String(ligada));
    const acao = um(`#acao-${botao.dataset.acao}`);
    acao.hidden = !ligada;
    if (ligada && comCinema) puxarFio([acao]);
    const ligadas = todos('.ui-acao').filter((item) => !item.hidden).length;
    um('.ui-acoes').classList.toggle('eh-cheia', ligadas > 4);
    um('.automacao-vazia').hidden = ligadas > 0;
  }));

  /* ---------- Busca nas perguntas, sem diferenciar acento nem maiúscula ---------- */

  const simples = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const perguntas = todos('.perguntas-lista .pergunta').map((el) => ({ el, texto: simples(el.textContent) }));
  const situacao = um('.perguntas-situacao');

  um('#busca-perguntas').addEventListener('input', (evento) => {
    const palavras = simples(evento.target.value).split(/\s+/).filter(Boolean);
    let achadas = 0;
    perguntas.forEach(({ el, texto }) => {
      el.hidden = !palavras.every((palavra) => texto.includes(palavra));
      if (!el.hidden) achadas += 1;
    });
    um('.perguntas-vazio').hidden = achadas > 0;
    situacao.textContent = achadas === 1 ? '1 pergunta' : `${achadas} perguntas`;
  });

  /* ================= Cinema desta página. Sem ele, tudo já está no estado final. ================= */

  const { gsap, ScrollTrigger, SplitText } = window;
  const limitar = (v, de, ate) => Math.min(ate, Math.max(de, v));

  /** Peça visual escondida do leitor de tela, com o texto verdadeiro ao lado. */
  function vestir(el, texto) {
    const leitor = document.createElement('span');
    const visor = document.createElement('span');
    leitor.className = 'cine-so-leitor';
    leitor.textContent = texto;
    visor.className = 'cine-odometro';
    visor.setAttribute('aria-hidden', 'true');
    const { lineHeight, fontSize } = window.getComputedStyle(el);
    if (parseFloat(lineHeight)) visor.style.setProperty('--cine-lh', `${parseFloat(lineHeight) / parseFloat(fontSize)}em`);
    el.replaceChildren(leitor, visor);
    return visor;
  }

  /** Coluna de um dígito: casas é a lista de valores empilhados. */
  function coluna(visor, casas) {
    const digito = document.createElement('span');
    const fita = document.createElement('span');
    digito.className = 'cine-digito';
    fita.className = 'cine-digito-fita';
    casas.forEach((casa) => fita.append(Object.assign(document.createElement('span'), { textContent: casa })));
    digito.append(fita);
    visor.append(digito);
    return fita;
  }

  /** Troca um valor por outro rolando só os dígitos que mudaram. No fim sobra o texto puro. */
  function rolar(el, de, para) {
    const antes = [...de.padStart(para.length, ' ')].slice(-para.length);
    const visor = vestir(el, para);
    const fitas = [];
    [...para].forEach((letra, i) => {
      if (letra === antes[i] || !/\d/.test(letra)) {
        visor.append(Object.assign(document.createElement('span'), { className: 'cine-odometro-fixo', textContent: letra }));
      } else {
        fitas.push(coluna(visor, [/\d/.test(antes[i]) ? antes[i] : ' ', letra]));
      }
    });
    gsap.fromTo(fitas, { yPercent: 0 }, {
      yPercent: -50, duration: 0.8, ease: 'power3.inOut', stagger: { each: 0.06, from: 'end' },
      onComplete: () => { if (visor.isConnected) el.textContent = para; },
    });
  }

  /** O fio da automação: desce do gatilho, dobra e chega na ação; o texto acende quando ele encosta. */
  function puxarFio(acoesLigadas) {
    const linha = gsap.timeline();
    acoesLigadas.forEach((acao, i) => {
      linha.fromTo(acao, { '--fio': 0 }, { '--fio': 1, duration: 0.55, ease: 'power2.inOut', clearProps: '--fio' }, i * 0.38)
        .fromTo(acao.querySelectorAll('.ui-icone, .ui-acao-texto'), { opacity: 0, x: -10 },
          { opacity: 1, x: 0, duration: 0.5, ease: 'expo.out', clearProps: 'opacity,transform' }, i * 0.38 + 0.4);
    });
    return linha;
  }

  /* ---------- Abertura: colunas de luz, título, cartões caindo na mesa ---------- */

  function abertura() {
    gsap.from('.palco .luz i', { scaleY: 0, opacity: 0, duration: 1.5, ease: 'expo.out', stagger: 0.13, delay: 0.1 });
    gsap.to('.palco .luz', {
      opacity: 0.55, ease: 'none',
      scrollTrigger: { trigger: '.palco-mesa', start: 'top 70%', end: 'bottom 60%', scrub: 0.6 },
    });

    // A mesa gira pela borda de cima: ela já aparece na primeira tela e a borda de baixo vem para a frente.
    gsap.set('.palco-mesa > .ui-moldura', { transformOrigin: '50% 0%' });

    // A segunda linha do título é a que trava: entra depois e mais devagar.
    let tocou = false;
    const divisao = SplitText.create('h1', {
      type: 'lines', mask: 'lines', linesClass: 'cine-linha', autoSplit: true,
      onSplit(self) {
        if (tocou) return undefined;
        tocou = true;
        const lenta = (linha) => Boolean(linha.closest('em') || linha.querySelector('em'));
        return gsap.timeline()
          .from(self.lines.filter((l) => !lenta(l)), { yPercent: 112, duration: 1, ease: 'expo.out', stagger: 0.09 }, 0.15)
          .from(self.lines.filter(lenta), { yPercent: 112, duration: 2, ease: 'power4.out', stagger: 0.16 }, 0.45);
      },
    });

    // Vistos de cima, os cartões caem: nascem grandes (perto da câmera) e pousam. A primeira fileira cai
    // na chegada; as outras, conforme a mesa assenta.
    const listas = todos('.palco-quadro .ui-coluna-lista');
    const fileira = (n) => listas.map((lista) => lista.children[n]).filter(Boolean);
    const NO_AR = { opacity: 0, scale: 1.45, y: -70 };
    const POUSO = { opacity: 1, scale: 1, y: 0 };
    const primeira = gsap.fromTo(fileira(0), NO_AR, { ...POUSO, duration: 0.9, ease: 'power3.in', stagger: 0.12, delay: 0.75 });
    const resto = gsap.timeline({
      scrollTrigger: { trigger: '.palco-mesa', start: 'clamp(top 78%)', end: 'top 24%', scrub: 0.5 },
    });
    [1, 2, 3].forEach((n) => resto.fromTo(fileira(n), NO_AR, { ...POUSO, duration: 1, ease: 'power2.in', stagger: 0.22 }, (n - 1) * 0.8));

    const lia = um('.ui-cartao--parado');
    const pulso = document.createElement('span');
    pulso.className = 'pulso';
    pulso.setAttribute('aria-hidden', 'true');
    lia.append(pulso);

    const totais = todos('.palco-quadro .ui-coluna-total');
    const ultimo = new Map(totais.map((el) => [el, el.textContent]));
    const vigia = new MutationObserver(() => {
      totais.forEach((el) => {
        if (el.querySelector('.cine-odometro') || el.textContent === ultimo.get(el)) return;
        const de = ultimo.get(el);
        ultimo.set(el, el.textContent);
        rolar(el, de, el.textContent);
      });
    });

    let armado = false;
    let espera = null;
    const armarQuadro = ScrollTrigger.create({
      trigger: '.palco-mesa', start: 'top 15%',
      onEnter() {
        if (armado) return;
        armado = true;
        [primeira, resto].forEach((a) => {
          a.progress(1);
          if (a.scrollTrigger) a.scrollTrigger.kill();
          a.kill();
        });
        gsap.set(listas.flatMap((lista) => [...lista.children]), { clearProps: 'transform,opacity' });
        totais.forEach((el) => vigia.observe(el, { childList: true, characterData: true, subtree: true }));
        // O motion mede os cartões na tela, então espera a perspectiva zerar (o scrub do palco leva 0,7 s).
        espera = gsap.delayedCall(0.8, () => {
          quadro.setAttribute('data-motion', 'quadro');
          window.SETZMotion.iniciar(quadro);
        });
        // Os outros andaram; a Lia ficou. Uma vez só.
        gsap.timeline({ delay: 4.2, onComplete: () => pulso.remove() })
          .fromTo(pulso, { opacity: 0, scale: 0.98 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' })
          .to(pulso, { opacity: 0, scaleX: 1.12, scaleY: 1.22, duration: 1.1, ease: 'power2.out' });
      },
    });

    return () => {
      vigia.disconnect();
      armarQuadro.kill();
      divisao.revert();
      pulso.remove();
    };
  }

  /* ---------- Gargalo: 140 linhas num canvas, lidas do próprio SVG que serve de versão parada ---------- */

  const PAREDE = 692; // onde o SVG para as 49 linhas, em unidades do desenho (0 a 1200)

  function lerLeads() {
    const leads = new Map();
    todos('#fluxo-leads path').forEach((path) => {
      const trechos = path.getAttribute('d').matchAll(/M([\d.]+) ([\d.]+)h([\d.]+)(?:q[\d.]+ 0 ([\d.]+) (-?[\d.]+))?/g);
      for (const [, x, y, largura, dx, dy] of trechos) {
        const lead = leads.get(y) || { y: Number(y), ate: 0, saida: null, trava: false };
        lead.ate = Number(x) + Number(largura);
        if (dy) lead.saida = { dx: Number(dx), dy: Number(dy) };
        if (path.classList.contains('fluxo-para')) lead.trava = true;
        leads.set(y, lead);
      }
    });
    // Cada lead sai com um atraso próprio, fixo, para a frente do fluxo não ser uma régua.
    return [...leads.values()].map((lead, i) => ({ ...lead, atraso: ((i * 53) % 140) / 2 }));
  }

  function criarFluxo(emPe) {
    const leads = lerLeads();
    const tela = document.createElement('canvas');
    const ctx = tela.getContext('2d');
    const estado = { frente: 0, brilho: 0 };
    let largura = 0;
    let altura = 0;
    tela.className = 'fluxo-tela';
    tela.setAttribute('aria-hidden', 'true');
    um('.fluxo').prepend(tela);

    // O desenho vai de 0 a 1200 no sentido do funil e de -40 a 320 de lado. Em pé, os eixos trocam.
    const ponto = (x, y) => (emPe
      ? [((y + 40) / 360) * largura, (x / 1200) * altura]
      : [(x / 1200) * largura, ((y + 40) / 360) * altura]);

    function desenhar() {
      const { frente, brilho } = estado;
      ctx.clearRect(0, 0, largura, altura);
      ctx.lineWidth = emPe ? 0.7 : 1.1;
      const cabecas = [];
      const travadas = new Path2D();

      leads.forEach((lead) => {
        // Na parede todos esperam. Depois dela só seguem os que não travaram.
        const passou = frente - PAREDE - 70;
        const cabeca = lead.ate > PAREDE
          ? Math.min(frente - lead.atraso, PAREDE) + Math.max(0, passou - lead.atraso * 0.8)
          : frente - lead.atraso;
        if (cabeca <= 0) return;
        const reto = Math.min(cabeca, lead.ate);
        const traco = lead.trava ? travadas : new Path2D();
        traco.moveTo(...ponto(0, lead.y));
        traco.lineTo(...ponto(reto, lead.y));
        let fim = [reto, lead.y];
        let forca = 0.82;
        if (lead.saida && cabeca > lead.ate) {
          const u = Math.min(1, (cabeca - lead.ate) / 60);
          const { dx, dy } = lead.saida;
          const meio = lead.ate + 30 * u;
          fim = [lead.ate + 60 * u * (1 - u) + dx * u * u, lead.y + dy * u * u];
          traco.quadraticCurveTo(...ponto(meio, lead.y), ...ponto(...fim));
          forca = 0.82 - 0.56 * limitar((cabeca - lead.ate) / 260, 0, 1); // quem saiu vai apagando
        }
        if (!lead.trava) {
          ctx.strokeStyle = `rgb(238 240 242 / ${forca})`;
          ctx.stroke(traco);
        }
        const andando = cabeca < lead.ate + (lead.saida ? 60 : 0);
        if (andando || (lead.trava && brilho > 0)) cabecas.push([...ponto(...fim), lead.trava && !andando]);
      });

      const cor = (alfa) => `rgb(${238 - 40 * brilho} 240 ${242 - 168 * brilho} / ${alfa})`;
      const degrade = ctx.createLinearGradient(...ponto(430, 0), ...ponto(PAREDE, 0));
      degrade.addColorStop(0, `rgb(238 240 242 / ${0.82 - 0.3 * brilho})`);
      degrade.addColorStop(1, cor(0.82 + 0.18 * brilho));
      ctx.strokeStyle = degrade;
      ctx.stroke(travadas);
      cabecas.forEach(([x, y, travada]) => {
        ctx.fillStyle = travada ? cor(brilho) : '#EEF0F2';
        ctx.beginPath();
        ctx.arc(x, y, emPe ? 1 : 1.7, 0, 7);
        ctx.fill();
      });
    }

    function medir() {
      const nitidez = Math.min(window.devicePixelRatio || 1, 2) * (emPe ? 1 : 1.35);
      largura = tela.offsetWidth;
      altura = tela.offsetHeight;
      tela.width = Math.round(largura * nitidez);
      tela.height = Math.round(altura * nitidez);
      ctx.setTransform(nitidez, 0, 0, nitidez, 0, 0);
      desenhar();
    }
    return { tela, estado, desenhar, medir };
  }

  function gargalo({ preso, emPe }) {
    const cena = um('.fluxo-cena');
    const figura = um('.fluxo');
    const etapas = todos('.fluxo-etapas li');
    const dias = um('.eh-gargalo .fluxo-tempo strong');
    figura.classList.add('fluxo--vivo');
    cena.classList.toggle('fluxo-cena--presa', preso);
    const fluxo = criarFluxo(emPe);
    fluxo.medir();

    // Números em odômetro: tocam quando a frente do fluxo chega na coluna, e desenrolam na volta.
    const originais = etapas.map((li) => um('.fluxo-quantos', li).textContent);
    const rolos = etapas.map((li, i) => {
      const visor = vestir(um('.fluxo-quantos', li), originais[i]);
      const fitas = [...originais[i]].map((d) => coluna(visor, [' ', ' ', ...'0123456789', ...Array.from({ length: Number(d) + 1 }, (_, n) => n)]));
      return gsap.to(fitas, {
        yPercent: (n, fita) => -100 * (1 - 1 / fita.children.length), duration: 1.1, ease: 'power3.inOut',
        stagger: { each: 0.08, from: 'end' }, paused: true,
      });
    });
    const visorDias = vestir(dias, '6 dias');

    gsap.set(etapas, { '--acesa': 0 });
    gsap.set('.fluxo-ponto', { scale: 0 });
    gsap.set('.fluxo-aviso', { opacity: 0, x: -14 });
    const espera = { dia: 1 };
    const { estado } = fluxo;
    const anda = (frente, duration, ease = 'none') => [estado, { frente, duration, ease }];

    /* O tempo da rolagem segue o tempo do funil: as etapas rápidas passam rápido e a do gargalo demora. */
    const marcos = [0.15, 1.05, 1.95, 5.1, 5.9];
    const linha = gsap.timeline({ defaults: { ease: 'none' } })
      .to(...anda(290, 1), 0)
      .to(...anda(530, 0.9), 1)
      .to(...anda(PAREDE + 70, 0.9, 'power2.out'), 1.9)
      .to(estado, { brilho: 1, duration: 1.7 }, 2.7)
      .to(espera, { dia: 6, duration: 1.9 }, 2.7)
      .to('.fluxo-ponto', { scale: 1, duration: 0.4, ease: 'power3.out' }, 3)
      .to('.fluxo-aviso', { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out' }, 3.1)
      .to(...anda(1010, 0.9, 'power1.in'), 4.7)
      .to(...anda(1330, 0.9, 'power1.out'), 5.6)
      .to({}, { duration: 0.5 });
    marcos.forEach((t, i) => linha.to(etapas[i], { '--acesa': 1, duration: 0.45 }, Math.max(0, t - 0.15)));
    if (preso) {
      linha.fromTo(figura, { scale: 1 }, { scale: 1.25, duration: 1.3, ease: 'power2.inOut' }, 2.2)
        .to(figura, { scale: 1, duration: 1.2, ease: 'power2.inOut' }, 4.7);
    }

    const aoAndar = () => {
      const agora = linha.time();
      marcos.forEach((t, i) => {
        const chegou = agora >= t;
        if (chegou && rolos[i].reversed()) rolos[i].timeScale(1).play();
        else if (chegou && rolos[i].paused()) rolos[i].timeScale(1).play();
        else if (!chegou && rolos[i].progress() > 0 && !rolos[i].reversed()) rolos[i].timeScale(2).reverse();
      });
      const dia = Math.round(espera.dia);
      const texto = dia === 1 ? '1 dia' : `${dia} dias`;
      if (visorDias.textContent !== texto) visorDias.textContent = texto;
      etapas[2].classList.toggle('eh-aceso', agora >= 2.9);
      fluxo.desenhar();
    };
    linha.eventCallback('onUpdate', aoAndar);
    aoAndar();

    ScrollTrigger.create({
      animation: linha, trigger: preso ? cena : figura, pin: preso, scrub: 0.6, anticipatePin: 1, refreshPriority: 1,
      start: preso ? 'top top' : 'top 72%',
      end: preso ? () => `+=${Math.round(window.innerHeight * 3)}` : 'bottom 78%',
      onRefresh: fluxo.medir,
    });

    return () => {
      fluxo.tela.remove();
      figura.classList.remove('fluxo--vivo');
      cena.classList.remove('fluxo-cena--presa');
      etapas.forEach((li, i) => { um('.fluxo-quantos', li).textContent = originais[i]; });
      dias.textContent = '6 dias';
    };
  }

  /* ---------- Blocos: cada peça entra quando o bloco dela pousa ---------- */

  function blocos() {
    const aoPousar = (seletor, animacao) => ScrollTrigger.create({
      trigger: seletor, start: 'top 55%', once: true, onEnter: () => animacao.play(),
    });

    const ligadas = todos('.automacao .ui-acao').filter((acao) => !acao.hidden);
    aoPousar('.automacao', gsap.timeline({ paused: true })
      .from('.automacao .ui-gatilho', { opacity: 0, y: 24, duration: 0.8, ease: 'expo.out', clearProps: 'all' })
      .add(puxarFio(ligadas), 0.45));

    aoPousar('.prazo', gsap.timeline({ paused: true })
      .from('.prazo-lista li', { '--anda': 0, duration: 1.4, ease: 'power3.inOut', stagger: 0.16, clearProps: '--anda' })
      .from('.prazo-dias', { opacity: 0, x: 24, duration: 0.7, ease: 'expo.out', stagger: 0.16 }, 0.8));

    // Os lugares sobem do chão na ordem do suspense: 3, 2, 1.
    aoPousar('.podio', gsap.from(['.podio-3', '.podio-2', '.podio-1'].map((p) => um(`${p} .podio-lugar > span`)), {
      yPercent: 105, duration: 1.3, ease: 'expo.out', stagger: 0.2, paused: true,
    }));

    aoPousar('.adiamento', gsap.from('.tarefas > *', {
      opacity: 0, x: 40, duration: 0.8, ease: 'expo.out', stagger: 0.12, paused: true, clearProps: 'all',
    }));

    // Trocar de quadro rola o valor em aberto a partir do valor do quadro anterior.
    const abas = um('.quadros');
    const valores = todos('.quadros-valor').map((el) => el.textContent);
    let anterior = 0;
    const aoTrocar = ({ detail }) => {
      const { indice, painel } = detail;
      if (indice === anterior) return;
      rolar(um('.quadros-valor', painel), valores[anterior], valores[indice]);
      anterior = indice;
      gsap.fromTo(painel.querySelectorAll('.quadros-filtros li'), { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.07, delay: 0.12, overwrite: true });
    };
    abas.addEventListener('setz:aba', aoTrocar);
    return () => abas.removeEventListener('setz:aba', aoTrocar);
  }

  /* ---------- Do meio ao fim: comparação e a luz que volta ---------- */

  function resto() {
    todos('.comparar dt').forEach((dt) => gsap.from(dt, {
      opacity: 0, x: -32, ease: 'power2.out', scrollTrigger: { trigger: dt.parentElement, start: 'top 94%', end: 'top 70%', scrub: 0.4 },
    }));

    gsap.from('.final .luz i', {
      scaleY: 0, ease: 'power2.out', stagger: 0.12, scrollTrigger: { trigger: '.final', start: 'top 75%', end: 'top 5%', scrub: 0.7 },
    });
  }

  function ligarCinema() {
    if (!document.documentElement.classList.contains('cine-pronto')) return;
    gsap.matchMedia().add({
      vivo: '(prefers-reduced-motion: no-preference)',
      preso: '(min-width: 860px) and (min-height: 620px) and (hover: hover) and (pointer: fine)',
      emPe: '(max-width: 859px)',
    }, ({ conditions }) => {
      if (!conditions.vivo) return undefined;
      const limpezas = [abertura(), gargalo(conditions), blocos()];
      resto();
      return () => limpezas.forEach((limpar) => limpar());
    });
  }

  if (comCinema) document.addEventListener('DOMContentLoaded', ligarCinema);
})();
