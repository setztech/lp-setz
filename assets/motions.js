/* Motions das telas do SETZ. Script clássico: <script src="../assets/motions.js" defer></script>
   Inicia sozinho. Para conteúdo criado depois: SETZMotion.iniciar(elemento).

   Cada motion toca uma vez quando pelo menos 40% do elemento está na tela (ou quando ele já cobre
   metade da janela, para peças mais altas que o celular). Se sair da tela no meio, os timers são
   limpos e o elemento vai ao estado final. Com movimento reduzido, tudo nasce no estado final.

   Atributos comuns
     data-motion="..."        qual motion
     data-motion-repetir      recomeça quando volta à tela
     data-atraso="600"        espera antes de começar (ms)
     data-intervalo="900"     tempo entre passos (conversa, quadro, passeio)

   conversa    filhos [data-passo] surgem em ordem. Serve para qualquer lista, não só balões.
               No passo: data-espera="1500" muda a pausa antes dele; data-estado="ia|aguardando|pessoa|encerrada"
               troca a etiqueta .ui-estado do cabeçalho.
   quadro      cartão [data-mover-para="id"] vai para a coluna [data-coluna="id"]; data-valor="4800" no cartão
               e data-total="12000" em .ui-coluna-total atualizam a soma.
   barras      .ui-barra, .ui-etapa e .ui-barra-fonte crescem de 0 até --v.
   contador    sobe até data-ate="42.9" (ponto decimal), com data-prefixo e data-sufixo.
   arco        preenche até --v.
   passeio     data-pontos='[{"x":0,"y":0,"z":1,"texto":"..."}]' anda pela foto de .ui-passeio-janela e para no último.
   abas-tela   troca os filhos ao ouvir "setz:aba" (detail.indice); data-auto="4000" passa sozinho uma vez.
   digitar     escreve data-texto. Depois mostra os [data-apos-digitar] do mesmo .ui-campo. */
(function () {
  'use strict';

  const TEMPO = 220;
  const temJanela = typeof window !== 'undefined';

  function formatarNumero(valor, casas = 0) {
    return Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  }

  function interpolar(de, ate, t) {
    return de + (ate - de) * Math.min(1, Math.max(0, t));
  }

  const suavizar = (t) => 1 - (1 - t) ** 3;
  const numero = (texto, padrao) => (texto !== '' && Number.isFinite(Number(texto)) ? Number(texto) : padrao);
  const casasDe = (texto) => (String(texto).split('.')[1] || '').length;

  /** Guarda tudo o que está agendado, para poder cancelar de uma vez. */
  function criarAgenda() {
    const timers = new Set();
    const quadros = new Set();
    return {
      depois(ms, fn) {
        const id = window.setTimeout(() => {
          timers.delete(id);
          fn();
        }, ms);
        timers.add(id);
      },
      animar(ms, aoAndar, aoFim) {
        let inicio;
        let id;
        const passo = (agora) => {
          quadros.delete(id);
          inicio ??= agora;
          const t = Math.min(1, (agora - inicio) / ms);
          aoAndar(suavizar(t));
          if (t < 1) pedir();
          else aoFim?.();
        };
        const pedir = () => {
          id = window.requestAnimationFrame(passo);
          quadros.add(id);
        };
        pedir();
      },
      limpar() {
        timers.forEach((id) => window.clearTimeout(id));
        quadros.forEach((id) => window.cancelAnimationFrame(id));
        timers.clear();
        quadros.clear();
      },
    };
  }

  /* Cada motion devolve { preparar, tocar(agenda), final }. preparar deixa no estado inicial, final no último. */
  const MOTIONS = {
    conversa(el) {
      const ESTADOS = { ia: 'IA atendendo', aguardando: 'Aguardando humano', pessoa: 'Humano atendendo', encerrada: 'Encerrada' };
      const passos = [...el.querySelectorAll('[data-passo]')];
      const rolagem = el.matches('.ui-mensagens') ? el : el.querySelector('.ui-mensagens');
      const conversa = el.closest('.ui-conversa') || el;
      const etiqueta = conversa.querySelector('.ui-conversa-topo .ui-estado');
      const estadoInicial = etiqueta && { texto: etiqueta.textContent, estado: etiqueta.dataset.estado };
      const intervalo = numero(el.dataset.intervalo, 900);
      let digitando = null;

      const pararDigitando = () => {
        digitando?.remove();
        digitando = null;
      };
      const aplicarEstado = (passo) => {
        const estado = passo.dataset.estado;
        if (!etiqueta || !ESTADOS[estado]) return;
        etiqueta.dataset.estado = estado;
        etiqueta.textContent = ESTADOS[estado];
      };
      const alvoDaRolagem = (passo) => {
        const base = passo.getBoundingClientRect().bottom - rolagem.getBoundingClientRect().top + rolagem.scrollTop;
        return Math.max(0, base + 16 - rolagem.clientHeight);
      };
      const rolarAte = (passo, agenda) => {
        if (!rolagem || rolagem.scrollHeight <= rolagem.clientHeight) return;
        const de = rolagem.scrollTop;
        const ate = alvoDaRolagem(passo);
        if (ate > de) agenda.animar(TEMPO, (t) => { rolagem.scrollTop = interpolar(de, ate, t); });
      };
      const mostrarDigitando = (passo) => {
        const dono = passo.offsetParent;
        if (!dono) return;
        digitando = document.createElement('span');
        digitando.className = 'ui-digitando eh-provisorio';
        digitando.setAttribute('aria-hidden', 'true');
        digitando.innerHTML = '<span class="ui-digitando-ponto"></span>';
        digitando.style.top = `${passo.offsetTop}px`;
        digitando.style.right = `${dono.clientWidth - passo.offsetLeft - passo.offsetWidth}px`;
        passo.after(digitando);
      };

      return {
        preparar() {
          pararDigitando();
          passos.forEach((p) => p.classList.add('eh-passo', 'eh-espera'));
          if (rolagem) rolagem.scrollTop = 0;
          if (etiqueta) {
            etiqueta.textContent = estadoInicial.texto;
            if (estadoInicial.estado) etiqueta.dataset.estado = estadoInicial.estado;
          }
        },
        tocar(agenda) {
          const seguir = (i) => {
            const passo = passos[i];
            if (!passo) return;
            const revelar = () => {
              pararDigitando();
              passo.classList.remove('eh-espera');
              aplicarEstado(passo);
              seguir(i + 1);
            };
            agenda.depois(numero(passo.dataset.espera, i === 0 ? 150 : intervalo), () => {
              rolarAte(passo, agenda);
              if (!passo.matches('.ui-balao--ia')) return revelar();
              mostrarDigitando(passo);
              agenda.depois(700, revelar);
            });
          };
          seguir(0);
        },
        final() {
          pararDigitando();
          passos.forEach((p) => {
            p.classList.remove('eh-espera');
            aplicarEstado(p);
          });
          if (rolagem) rolagem.scrollTop = rolagem.scrollHeight;
        },
      };
    },

    quadro(el) {
      const colunas = [...el.querySelectorAll('[data-coluna]')];
      const colunaDe = (id) => colunas.find((c) => c.dataset.coluna === id);
      const viagens = [...el.querySelectorAll('[data-mover-para]')]
        .map((cartao) => ({
          cartao,
          origem: cartao.closest('[data-coluna]'),
          destino: colunaDe(cartao.dataset.moverPara),
          pai: cartao.parentNode,
          depoisDele: cartao.nextSibling,
          feita: false,
        }))
        .filter((v) => v.origem && v.destino && v.origem !== v.destino);

      const somar = (coluna, unidades, valor) => {
        const contagem = coluna.querySelector('.ui-coluna-contagem');
        if (contagem) contagem.textContent = formatarNumero(numero(contagem.textContent.replace(/\./g, ''), 0) + unidades);
        const total = coluna.querySelector('.ui-coluna-total[data-total]');
        if (!total) return;
        total.dataset.total = numero(total.dataset.total, 0) + valor;
        total.textContent = `R$ ${formatarNumero(total.dataset.total)}`;
      };
      const mover = (v) => {
        if (v.feita) return;
        v.feita = true;
        const valor = numero(v.cartao.dataset.valor, 0);
        (v.destino.querySelector('.ui-coluna-lista') || v.destino).prepend(v.cartao);
        somar(v.origem, -1, -valor);
        somar(v.destino, 1, valor);
      };
      const voltar = (v) => {
        if (!v.feita) return;
        v.feita = false;
        const valor = numero(v.cartao.dataset.valor, 0);
        v.pai.insertBefore(v.cartao, v.depoisDele);
        somar(v.origem, 1, valor);
        somar(v.destino, -1, -valor);
      };
      const assentar = () => el.querySelectorAll('.ui-cartao').forEach((c) => {
        c.classList.remove('eh-deslizando', 'eh-movendo');
        c.style.transform = '';
      });
      // Reserva a altura do estado mais alto, para o cartão não empurrar a página ao trocar de coluna.
      const reservarAltura = () => {
        el.style.minHeight = '';
        const antes = el.offsetHeight;
        viagens.forEach(mover);
        const depois = el.offsetHeight;
        [...viagens].reverse().forEach(voltar);
        el.style.minHeight = `${Math.max(antes, depois)}px`;
      };
      const deslizar = (v, agenda) => {
        const cartoes = [...el.querySelectorAll('.ui-cartao')];
        const antes = new Map(cartoes.map((c) => [c, c.getBoundingClientRect()]));
        mover(v);
        cartoes.forEach((c) => {
          const de = antes.get(c);
          const para = c.getBoundingClientRect();
          c.style.transform = `translate(${de.left - para.left}px, ${de.top - para.top}px)`;
        });
        v.cartao.classList.add('eh-movendo');
        void el.offsetWidth;
        cartoes.forEach((c) => {
          c.classList.add('eh-deslizando');
          c.style.transform = '';
        });
        agenda.depois(TEMPO + 180, assentar);
      };
      const trazerDestino = (v, agenda) => {
        const de = el.scrollLeft;
        const caixa = el.getBoundingClientRect();
        const alvo = v.destino.getBoundingClientRect();
        const ate = de + Math.max(0, alvo.right - caixa.right);
        if (ate > de) agenda.animar(TEMPO, (t) => { el.scrollLeft = interpolar(de, ate, t); });
        return ate > de;
      };

      return {
        preparar() {
          assentar();
          [...viagens].reverse().forEach(voltar);
          el.scrollLeft = 0;
        },
        tocar(agenda) {
          reservarAltura();
          const intervalo = numero(el.dataset.intervalo, 1200);
          viagens.forEach((v, i) => agenda.depois(600 + i * intervalo, () => {
            const rolou = trazerDestino(v, agenda);
            agenda.depois(rolou ? TEMPO + 60 : 0, () => deslizar(v, agenda));
          }));
        },
        final() {
          viagens.forEach(mover);
          assentar();
        },
      };
    },

    barras(el) {
      el.querySelectorAll('.ui-barra, .ui-etapa, .ui-barra-fonte').forEach((b, i) => b.style.setProperty('--i', Math.min(i, 24)));
      return crescer(el);
    },

    arco: crescer,

    contador(el) {
      const { ate = '0', prefixo = '', sufixo = '' } = el.dataset;
      const casas = casasDe(ate);
      const escrever = (v) => { el.textContent = prefixo + formatarNumero(v, casas) + sufixo; };
      return {
        preparar: () => escrever(0),
        tocar: (agenda) => agenda.animar(250, (t) => escrever(interpolar(0, Number(ate), t))),
        final: () => escrever(Number(ate)),
      };
    },

    passeio(el) {
      const janela = el.querySelector('.ui-passeio-janela');
      const foto = janela?.querySelector('img');
      const legenda = el.querySelector('.ui-passeio-legenda');
      const pontos = lerPontos(el.dataset.pontos);
      if (!foto || !pontos.length) return null;
      let atual = 0;

      const posicionar = () => {
        const { clientWidth: largura, clientHeight: altura } = janela;
        if (!foto.naturalWidth || !largura) return;
        const { x = 0, y = 0, z = 1 } = pontos[atual];
        const proporcao = foto.naturalWidth / foto.naturalHeight;
        const larguraFoto = Math.max(largura, altura * proporcao);
        const alturaFoto = larguraFoto / proporcao;
        foto.style.width = `${larguraFoto}px`;
        foto.style.height = `${alturaFoto}px`;
        const dx = ((larguraFoto * z - largura) * x) / 100;
        const dy = ((alturaFoto * z - altura) * y) / 100;
        foto.style.transform = `translate(${-dx}px, ${-dy}px) scale(${z})`;
      };
      const ir = (indice, andando) => {
        atual = indice;
        janela.classList.toggle('eh-andando', andando);
        posicionar();
        if (legenda) legenda.textContent = pontos[indice].texto || '';
      };

      janela.classList.add('eh-armada');
      const semTransicao = () => {
        janela.classList.remove('eh-andando');
        posicionar();
      };
      if (!foto.complete) foto.addEventListener('load', semTransicao, { once: true });
      // O observador também dispara ao ser ligado; só interessa quando o tamanho muda de verdade.
      if (window.ResizeObserver) {
        let tamanho = '';
        new window.ResizeObserver(() => {
          const novo = `${janela.clientWidth}x${janela.clientHeight}`;
          if (novo !== tamanho) semTransicao();
          tamanho = novo;
        }).observe(janela);
      }

      return {
        preparar: () => ir(0, false),
        tocar(agenda) {
          const intervalo = numero(el.dataset.intervalo, 2200);
          pontos.slice(1).forEach((_, i) => agenda.depois((i + 1) * intervalo, () => ir(i + 1, true)));
        },
        final: () => ir(pontos.length - 1, false),
      };
    },

    'abas-tela'(el) {
      const telas = [...el.children];
      if (!telas.length) return null;
      const mostrar = (indice) => {
        if (!telas[indice]) return;
        telas.forEach((t, i) => t.classList.toggle('eh-atual', i === indice));
      };
      let agendaAtual = null;
      let escolhida = false;
      mostrar(0);
      el.classList.add('eh-armada');
      conteinerDeAbas(el)?.addEventListener('setz:aba', (evento) => {
        escolhida = true;
        agendaAtual?.limpar();
        mostrar(Number(evento.detail?.indice));
      });

      return {
        preparar() {
          if (!escolhida) mostrar(0);
        },
        tocar(agenda) {
          agendaAtual = agenda;
          const auto = numero(el.dataset.auto, 0);
          if (!auto || escolhida) return;
          telas.slice(1).forEach((_, i) => agenda.depois((i + 1) * auto, () => mostrar(i + 1)));
        },
        // Quem manda na tela visível é a aba escolhida, então sair da tela não troca nada.
        final() {},
      };
    },

    digitar(el) {
      const texto = el.dataset.texto || el.textContent;
      const extras = [...(el.closest('.ui-campo')?.querySelectorAll('[data-apos-digitar]') || [])];
      const mostrarExtras = (sim) => extras.forEach((e) => {
        e.classList.add('eh-passo');
        e.classList.toggle('eh-espera', !sim);
      });
      const final = () => {
        el.textContent = texto;
        el.classList.remove('eh-digitando');
        mostrarExtras(true);
      };
      return {
        preparar() {
          el.textContent = '';
          el.classList.add('eh-digitando');
          mostrarExtras(false);
        },
        tocar(agenda) {
          const letras = [...texto];
          const escrever = (i) => {
            el.textContent = letras.slice(0, i).join('');
            if (i < letras.length) agenda.depois(45, () => escrever(i + 1));
            else final();
          };
          escrever(0);
        },
        final,
      };
    },
  };

  function crescer(el) {
    return {
      preparar: () => el.classList.add('ui-zerado'),
      tocar: () => el.classList.remove('ui-zerado'),
      final: () => el.classList.remove('ui-zerado'),
    };
  }

  function lerPontos(json) {
    try {
      const pontos = JSON.parse(json);
      return Array.isArray(pontos) ? pontos : [];
    } catch {
      return [];
    }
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

  const cenas = new Map();
  let observador = null;
  let preferencia = null;

  function visivel(entrada) {
    if (!entrada.isIntersecting) return false;
    const janela = entrada.rootBounds?.height || window.innerHeight;
    return entrada.intersectionRatio >= 0.4 || entrada.intersectionRect.height >= janela * 0.5;
  }

  function aoCruzar(entradas) {
    entradas.forEach((entrada) => {
      const cena = cenas.get(entrada.target);
      if (!cena) return;
      if (cena.estado === 'pronta' && visivel(entrada)) {
        cena.estado = 'tocada';
        const atraso = numero(entrada.target.dataset.atraso, 0);
        if (atraso) cena.agenda.depois(atraso, () => cena.motion.tocar(cena.agenda));
        else cena.motion.tocar(cena.agenda);
      } else if (cena.estado === 'tocada' && !entrada.isIntersecting) {
        cena.agenda.limpar();
        if ('motionRepetir' in entrada.target.dataset) {
          cena.motion.preparar();
          cena.estado = 'pronta';
        } else {
          cena.motion.final();
          observador.unobserve(entrada.target);
        }
      }
    });
  }

  function finalizarTudo() {
    cenas.forEach((cena, el) => {
      cena.agenda.limpar();
      cena.motion.final();
      cena.estado = 'final';
      observador?.unobserve(el);
    });
  }

  function iniciar(raiz = document) {
    if (!preferencia) {
      preferencia = window.matchMedia('(prefers-reduced-motion: reduce)');
      preferencia.addEventListener('change', () => preferencia.matches && finalizarTudo());
    }
    const pedidoNoEndereco = /[?&]cine=reduzido(&|$)/.test((window.location && window.location.search) || '');
    const parado = preferencia.matches || pedidoNoEndereco || !window.IntersectionObserver;
    if (!parado) observador ??= new window.IntersectionObserver(aoCruzar, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1] });

    const alvos = [...raiz.querySelectorAll('[data-motion]')];
    if (raiz.matches?.('[data-motion]')) alvos.unshift(raiz);
    alvos.forEach((el) => {
      const criar = Object.hasOwn(MOTIONS, el.dataset.motion) && MOTIONS[el.dataset.motion];
      if (!criar || cenas.has(el)) return;
      const motion = criar(el);
      if (!motion) return;
      const cena = { motion, agenda: criarAgenda(), estado: parado ? 'final' : 'pronta' };
      cenas.set(el, cena);
      if (parado) return motion.final();
      motion.preparar();
      observador.observe(el);
    });
  }

  if (temJanela) {
    window.SETZMotion = { iniciar };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => iniciar());
    else iniciar();
  }

  if (typeof module !== 'undefined') module.exports = { formatarNumero, interpolar };
})();
