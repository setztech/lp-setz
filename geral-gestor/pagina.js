/* Comportamento só desta página: menu, órbita, funil por abas, vocabulário, busca e, no fim, os movimentos
   que a camada de cinema não tem. Carrega por último, depois de cinema.js. */
(function () {
  'use strict';

  const um = (seletor, raiz = document) => raiz.querySelector(seletor);
  const todos = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];

  /* ---------- Menu do celular ---------- */

  const nav = um('.nav');
  const botaoMenu = um('.nav-menu');

  function abrirMenu(aberto) {
    nav.classList.toggle('eh-aberta', aberto);
    botaoMenu.setAttribute('aria-expanded', String(aberto));
    botaoMenu.textContent = aberto ? 'Fechar' : 'Menu';
  }

  botaoMenu.addEventListener('click', () => abrirMenu(!nav.classList.contains('eh-aberta')));
  um('.nav-gaveta').addEventListener('click', (evento) => {
    if (evento.target.closest('a, button')) abrirMenu(false);
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || !nav.classList.contains('eh-aberta')) return;
    abrirMenu(false);
    botaoMenu.focus();
  });
  document.addEventListener('click', (evento) => {
    if (!nav.contains(evento.target)) abrirMenu(false);
  });

  /* ---------- Órbita: gira só enquanto aparece na tela, e a pessoa pode parar ---------- */

  const orbita = um('.orbita');
  const pausa = um('.orbita-pausa');

  pausa.addEventListener('click', () => {
    const parada = orbita.classList.toggle('eh-parada');
    pausa.textContent = parada ? 'Continuar o giro' : 'Pausar o giro';
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entrada]) => {
      orbita.classList.toggle('eh-fora', !entrada.isIntersecting);
    }).observe(orbita);
  }

  /* ---------- Funil: as quatro abas usam o mesmo painel e só trocam os valores ---------- */

  // linhas: [nome, quantidade, detalhe]. A barra é proporcional ao maior valor da aba.
  const FUNIL = [
    {
      total: '128', legenda: 'leads passaram pelo funil', tipo: 'total',
      linhas: [['Novo lead', 128, '72% avançam'], ['Qualificado', 92, '65% avançam'], ['Proposta', 60, '63% avançam'], ['Negociação', 38, '63% avançam']],
    },
    {
      total: '24', legenda: 'negócios ganhos, por responsável', tipo: 'ganhos',
      linhas: [['Ana', 9, 'R$ 28.400'], ['Caio', 7, 'R$ 21.300'], ['Nina', 5, 'R$ 13.500'], ['Sem responsável', 3, 'R$ 7.800']],
    },
    {
      total: '46', legenda: 'perdidos, pela etapa em que pararam', tipo: 'perdidos',
      linhas: [['Novo lead', 14, 'sem retorno'], ['Qualificado', 16, 'fora do perfil'], ['Proposta', 11, 'preço'], ['Negociação', 5, 'prazo']],
    },
    {
      total: '58', legenda: 'abertos, na etapa em que estão agora', tipo: 'abertos',
      linhas: [['Novo lead', 22, 'até 1 dia'], ['Qualificado', 16, 'até 3 dias'], ['Proposta', 11, '4 dias parado'], ['Negociação', 9, 'até 2 dias']],
    },
  ];

  const funil = um('.funil');
  funil.addEventListener('setz:aba', (evento) => {
    const dados = FUNIL[evento.detail.indice];
    funil.dataset.tipo = dados.tipo;
    um('.funil-total', funil).textContent = dados.total;
    um('.funil-legenda', funil).textContent = dados.legenda;
    const maior = Math.max(...dados.linhas.map((linha) => linha[1]));
    todos('.ui-etapa', funil).forEach((etapa, i) => {
      const [nome, quantidade, detalhe] = dados.linhas[i];
      etapa.style.setProperty('--v', (quantidade / maior) * 100);
      um('.ui-etapa-nome', etapa).textContent = nome;
      um('.funil-quantidade', etapa).textContent = quantidade;
      um('.ui-etapa-avanco', etapa).textContent = detalhe;
    });
  });

  /* ---------- Vocabulário: cada modo troca as palavras marcadas com data-palavra ---------- */

  const MODOS = [
    {
      menu: 'Produtos', titulo: 'Produtos', quantidade: '48', unidade: 'produtos na tabela de preços',
      item1: 'Mesa de jantar', preco1: 'R$ 1.890', nota1: 'pronta entrega',
      item2: 'Sofá de canto', preco2: 'R$ 3.450', nota2: '12 dias',
      item3: 'Luminária de piso', preco3: 'R$ 420', nota3: 'pronta entrega',
      campo: 'Produto de interesse', valor: 'Sofá de canto',
    },
    {
      menu: 'Serviços', titulo: 'Serviços', quantidade: '16', unidade: 'serviços na tabela de preços',
      item1: 'Limpeza de estofado', preco1: 'R$ 280', nota1: '2 horas',
      item2: 'Manutenção mensal', preco2: 'R$ 650', nota2: 'contrato',
      item3: 'Visita técnica', preco3: 'R$ 120', nota3: '1 hora',
      campo: 'Serviço de interesse', valor: 'Manutenção mensal',
    },
    {
      menu: 'Produtos e serviços', titulo: 'Produtos e serviços', quantidade: '64', unidade: 'itens na tabela de preços',
      item1: 'Ar-condicionado', preco1: 'R$ 2.390', nota1: 'produto',
      item2: 'Instalação', preco2: 'R$ 480', nota2: 'serviço',
      item3: 'Manutenção mensal', preco3: 'R$ 650', nota3: 'serviço',
      campo: 'O que o cliente procura', valor: 'Ar-condicionado com instalação',
    },
  ];

  const operacao = um('.operacao');
  const telaOperacao = um('.vocab', operacao);
  let troca = 0;
  operacao.addEventListener('setz:aba', (evento) => {
    const palavras = MODOS[evento.detail.indice];
    window.clearTimeout(troca);
    telaOperacao.classList.add('eh-trocando');
    troca = window.setTimeout(() => {
      todos('[data-palavra]', telaOperacao).forEach((alvo) => { alvo.textContent = palavras[alvo.dataset.palavra]; });
      telaOperacao.classList.remove('eh-trocando');
    }, 150);
  });

  /* ---------- Busca nas perguntas ---------- */

  const busca = um('#busca-perguntas');
  const perguntas = todos('.perguntas-lista .pergunta');
  const situacao = um('.perguntas-situacao');
  const vazio = um('.perguntas-vazio');
  const simples = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const indice = perguntas.map((pergunta) => simples(pergunta.textContent));

  busca.addEventListener('input', () => {
    const palavras = simples(busca.value).split(/\s+/).filter(Boolean);
    let achadas = 0;
    perguntas.forEach((pergunta, i) => {
      const serve = palavras.every((palavra) => indice[i].includes(palavra));
      pergunta.hidden = !serve;
      if (serve) achadas += 1;
    });
    vazio.hidden = achadas > 0;
    if (!palavras.length) situacao.textContent = `${perguntas.length} perguntas`;
    else situacao.textContent = achadas === 1 ? '1 pergunta encontrada' : `${achadas} perguntas encontradas`;
  });

  /* ---------- Cinema próprio: só com a camada viva. Sem ela, tudo já está no estado final. ----------
     data-entrada="direita|esquerda|frente|zoom"  a peça chega em 3D, presa à rolagem
     Órbita: os anéis se desenham e os nós entram em cascata. Comparação: um fio desce e acende a coluna do SETZ. */

  if (!document.documentElement.classList.contains('cine-pronto')) return;
  const { gsap, ScrollTrigger } = window;

  gsap.matchMedia().add({
    vivo: '(prefers-reduced-motion: no-preference)',
    largo: '(prefers-reduced-motion: no-preference) and (min-width: 768px)',
  }, ({ conditions }) => {
    if (!conditions.vivo) return undefined;
    const { largo } = conditions;

    // O painel gira perto do topo, não da base: assim ele já aparece na primeira tela e a base vem para a frente.
    gsap.set('.palco-tela > .ui-moldura', { transformOrigin: '50% 20%' });

    // A câmera da camada só troca a legenda enquanto a página rola, mas a viagem continua mais 0,8 s depois
    // que a rolagem para. Ligada ao tempo da própria viagem, a legenda nunca fica num foco anterior.
    const camera = ScrollTrigger.getAll().find((g) => g.trigger === um('.visao') && g.vars.pin);
    if (camera) camera.animation.eventCallback('onUpdate', () => camera.vars.onUpdate(camera));

    const PARTIDAS = {
      direita: { x: 90, rotationY: -20, scale: 0.94, transformOrigin: '0% 50%' },
      esquerda: { x: -90, rotationY: 20, scale: 0.94, transformOrigin: '100% 50%' },
      frente: { y: 60, rotationX: 24, scale: 0.92, transformOrigin: '50% 100%' },
      zoom: { scale: 0.82, opacity: 0.2 },
    };
    todos('[data-entrada]').forEach((el) => {
      const tipo = el.dataset.entrada;
      const de = largo || tipo === 'zoom' ? PARTIDAS[tipo] : { y: 48, scale: 0.95 };
      gsap.fromTo(el, { transformPerspective: 1400, opacity: 0.25, ...de }, {
        x: 0, y: 0, rotationX: 0, rotationY: 0, scale: 1, opacity: 1, ease: 'power1.out',
        // O gatilho é o pai: ele não se mexe, então a medida não muda com o movimento.
        scrollTrigger: { trigger: el.parentElement, start: 'top 95%', end: largo ? 'top 28%' : 'top 62%', scrub: 0.6 },
      });
    });

    gsap.timeline({ scrollTrigger: { trigger: orbita, start: 'top 66%', once: true } })
      .fromTo('.orbita-anel:not(.orbita-anel--traco)', {
        strokeDasharray: (i, anel) => Math.ceil(anel.getTotalLength()) + 1,
        strokeDashoffset: (i, anel) => Math.ceil(anel.getTotalLength()) + 1,
      }, { strokeDashoffset: 0, duration: 2, ease: 'power2.inOut', stagger: 0.25, clearProps: 'strokeDasharray,strokeDashoffset' })
      .from('.orbita-z', { scale: 0.5, opacity: 0, duration: 0.9, ease: 'expo.out', clearProps: 'transform' }, 0)
      .from('.orbita-entra', { scale: 0, opacity: 0, transformOrigin: '50% 0%', duration: 0.8, ease: 'expo.out', stagger: 0.16 }, 0.8)
      .from('.orbita-anel--traco, .orbita-contra', { opacity: 0, duration: 0.8 }, 1);

    const lista = um('.comparar-lista');
    const fio = document.createElement('li');
    fio.className = 'comparar-fio';
    fio.setAttribute('aria-hidden', 'true');
    lista.append(fio);
    gsap.fromTo(fio, { scaleY: 0 }, {
      scaleY: 1, ease: 'none', scrollTrigger: { trigger: lista, start: 'top 68%', end: 'bottom 68%', scrub: 0.3 },
    });
    todos('li:not(.comparar-fio)', lista).forEach((linha) => {
      const [antes, depois] = linha.children;
      gsap.timeline({ scrollTrigger: { trigger: linha, start: 'top 92%', end: 'top 56%', scrub: 0.5 } })
        .from(antes, { opacity: 0, y: 28, duration: 0.5, ease: 'power2.out' })
        .from(depois, { opacity: 0.12, x: largo ? 36 : 0, duration: 0.5, ease: 'power2.out' }, 0.5)
        .fromTo(um('svg', depois), { strokeDasharray: 24, strokeDashoffset: 24 }, { strokeDashoffset: 0, duration: 0.3 }, 0.7);
    });
    return () => fio.remove();
  });
})();
