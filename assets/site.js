/*
  SETZ: comportamento compartilhado das landing pages. Script clássico, carregue com defer depois de config.js.

  ATRIBUTOS PARA AS PÁGINAS
    <html data-raiz="../">             caminho até a raiz do site (link do aviso de privacidade)
    [data-abrir-demo]                  abre o formulário; use <button type="button">
      data-telefone-de="#idDoInput"    copia o valor desse campo para o telefone do formulário
      Campo dentro de <form>: ponha os dois atributos também no <form>, para o Enter abrir o formulário.
      Não dê name ao campo: assim o telefone nunca vai parar no endereço da página.
    <a data-whatsapp hidden>           vira link do WhatsApp; continua escondido se não houver número
    <a data-entrar href="https://setz-principal.vercel.app">
    [data-abas]                        contém [role=tablist] > button[role=tab] e os [role=tabpanel]
      Liga aba e painel por aria-controls ou, sem ele, pela ordem. aria-selected="true" escolhe a inicial.
      [data-abas-contador] dentro do contêiner recebe "01 / 05".
      A cada troca dispara "setz:aba" no contêiner, com detail { indice, total, aba, painel }.
      Para trocar por código (rolagem, por exemplo): chame aba.click(). O foco não muda.
    [data-revelar]                     recebe .revelado ao entrar na tela

  GLOBAL: window.SETZ = { abrirDemo(telefone, origem), validar(dados) }
*/
(function () {
  'use strict';

  var CAMPANHA = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'ttclid'];
  var MENSAGENS = {
    desligado: 'O envio ainda não foi ligado nesta prévia.',
    ok: 'Recebemos seu contato. A equipe do SETZ vai chamar você.',
    erro: 'Não foi possível enviar agora. Confira sua conexão e tente de novo.',
    enviando: 'Enviando.',
  };

  /* ---------- Funções puras (testadas em tests/fundacao.test.js) ---------- */

  function texto(valor) {
    return typeof valor === 'string' ? valor.trim() : '';
  }

  // Devolve { ok, erros: { nome, telefone, email, aceite }, valores }. Só entram em erros os campos com problema.
  function validar(dados) {
    dados = dados || {};
    var erros = {};
    var nome = texto(dados.nome);
    var telefoneDigitado = texto(dados.telefone);
    var email = texto(dados.email);

    var telefone = telefoneDigitado.replace(/\D/g, '');
    if (telefone.length > 11 && telefone.indexOf('55') === 0) telefone = telefone.slice(2);

    if (!nome) erros.nome = 'Escreva seu nome.';
    else if (nome.length > 120) erros.nome = 'Use até 120 letras no nome.';

    if (!telefoneDigitado && !email) {
      erros.telefone = 'Informe um telefone ou um e-mail para a equipe falar com você.';
    } else if (telefoneDigitado && !/^[1-9]{2}\d{8,9}$/.test(telefone)) {
      erros.telefone = 'Escreva o telefone com DDD, com 10 ou 11 números.';
    }

    // O tamanho é conferido antes da expressão, para texto enorme não custar processamento.
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      erros.email = 'Confira o e-mail. Ele precisa ter o formato nome@empresa.com.';
    }

    if (dados.aceite !== true) erros.aceite = 'Marque o aceite para a equipe poder falar com você.';

    return {
      ok: Object.keys(erros).length === 0,
      erros: erros,
      valores: { nome: nome, telefone: telefone, email: email },
    };
  }

  function montarWhatsapp(numero, mensagem) {
    var digitos = String(numero || '').replace(/\D/g, '');
    if (!digitos) return null;
    return 'https://wa.me/' + digitos + '?text=' + encodeURIComponent(mensagem || '');
  }

  // Lê só os campos de campanha conhecidos. Qualquer outro parâmetro da URL é ignorado.
  function lerCampanha(busca) {
    var parametros = new URLSearchParams(busca || '');
    var campanha = {};
    CAMPANHA.forEach(function (campo) {
      campanha[campo] = (parametros.get(campo) || '').slice(0, 500);
    });
    return campanha;
  }

  function montarCorpo(valores, pagina, campanha) {
    return Object.assign({
      nome: valores.nome,
      telefone: valores.telefone,
      email: valores.email,
      consentimento: true,
      pagina: pagina,
    }, campanha);
  }

  function ehHttps(endereco) {
    try {
      return new URL(endereco).protocol === 'https:';
    } catch (erro) {
      return false;
    }
  }

  // Resultado: 'desligado', 'ok' ou 'erro'. Os dados só saem no corpo do POST, nunca no endereço.
  async function enviarContato(pedido) {
    if (!pedido.captura) return 'desligado';
    if (pedido.isca || !ehHttps(pedido.captura)) return 'erro';
    var controle = new AbortController();
    var limite = setTimeout(function () { controle.abort(); }, 15000);
    try {
      var resposta = await pedido.buscar(pedido.captura, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pedido.corpo),
        credentials: 'omit',
        redirect: 'error', // um desvio levaria os dados pessoais para outro endereço
        signal: controle.signal,
      });
      return resposta.ok ? 'ok' : 'erro';
    } catch (erro) {
      return 'erro';
    } finally {
      clearTimeout(limite);
    }
  }

  /* ---------- Página ---------- */

  function criar(tag, atributos, filhos) {
    var elemento = document.createElement(tag);
    Object.keys(atributos || {}).forEach(function (nome) { elemento.setAttribute(nome, atributos[nome]); });
    (filhos || []).forEach(function (filho) { elemento.append(filho); }); // append trata texto como texto
    return elemento;
  }

  function criarCampo(nome, rotulo, atributos) {
    var id = 'setz-demo-' + nome;
    var entrada = criar('input', Object.assign({ id: id, name: nome, 'aria-describedby': id + '-erro' }, atributos));
    return criar('div', { class: 'campo' }, [
      criar('label', { for: id }, [rotulo]),
      entrada,
      criar('p', { id: id + '-erro', class: 'campo-erro' }),
    ]);
  }

  function enderecoPrivacidade() {
    var raiz = document.documentElement.dataset.raiz || '';
    // Aberto direto do disco, o navegador não procura o index.html sozinho.
    return raiz + 'privacidade/' + (location.protocol === 'file:' ? 'index.html' : '');
  }

  function criarDemo(config) {
    var fechar = criar('button', { type: 'button', class: 'btn btn-fantasma demo-fechar' }, ['Fechar']);
    var intro = criar('p', { class: 't-suave', id: 'setz-demo-intro' }, [
      'Deixe seu contato e a equipe do SETZ chama você. Telefone ou e-mail, o que preferir.',
    ]);
    var aceite = criar('input', {
      type: 'checkbox', id: 'setz-demo-aceite', name: 'aceite', required: '', 'aria-describedby': 'setz-demo-aceite-erro',
    });
    var enviar = criar('button', { type: 'submit', class: 'btn btn-primario' }, ['Enviar pedido']);
    var formulario = criar('form', { method: 'post', novalidate: '' }, [
      criarCampo('nome', 'Nome', { type: 'text', autocomplete: 'name', maxlength: '120', required: '' }),
      criarCampo('telefone', 'Telefone com DDD', { type: 'tel', autocomplete: 'tel-national', inputmode: 'tel', maxlength: '25' }),
      criarCampo('email', 'E-mail', { type: 'email', autocomplete: 'email', maxlength: '254' }),
      criar('div', { class: 'campo-aceite' }, [
        criar('label', {}, [
          aceite,
          criar('span', {}, [
            'Li o ',
            criar('a', { href: enderecoPrivacidade(), target: '_blank', rel: 'noopener' }, ['aviso de privacidade']),
            ' e aceito ser contatado pelo SETZ.',
          ]),
        ]),
        criar('p', { id: 'setz-demo-aceite-erro', class: 'campo-erro' }),
      ]),
      // Campo isca: pessoas não veem, robôs preenchem.
      criar('div', { class: 'demo-isca', 'aria-hidden': 'true' }, [
        criar('input', { type: 'text', name: 'setz_confirma', tabindex: '-1', autocomplete: 'off' }),
      ]),
      enviar,
    ]);
    var situacao = criar('p', { class: 'demo-situacao', role: 'status', tabindex: '-1' });
    var dialogo = criar('dialog', {
      id: 'setz-demo', class: 'demo', 'aria-labelledby': 'setz-demo-titulo', 'aria-describedby': 'setz-demo-intro',
      'data-tema': document.documentElement.dataset.tema || document.body.dataset.tema || 'escuro',
    }, [
      criar('div', { class: 'demo-topo' }, [
        criar('h2', { id: 'setz-demo-titulo', class: 't-destaque' }, ['Pedir demonstração']),
        fechar,
      ]),
      intro, formulario, situacao,
    ]);
    document.body.append(dialogo);

    var campos = formulario.elements;
    var origem = null;
    var enviando = false;
    var concluido = false;

    function mostrarErros(erros) {
      var primeiro = null;
      ['nome', 'telefone', 'email', 'aceite'].forEach(function (nome) {
        var entrada = campos[nome];
        document.getElementById('setz-demo-' + nome + '-erro').textContent = erros[nome] || '';
        if (erros[nome]) entrada.setAttribute('aria-invalid', 'true');
        else entrada.removeAttribute('aria-invalid');
        if (erros[nome] && !primeiro) primeiro = entrada;
      });
      if (primeiro) primeiro.focus();
    }

    function abrir(telefone, quemAbriu) {
      if (dialogo.open) return;
      arrumar();
      origem = quemAbriu || document.activeElement;
      if (texto(telefone)) campos.telefone.value = texto(telefone);
      dialogo.showModal();
      if (!enviando) campos.nome.focus();
    }

    // Limpa o estado ao fechar. O evento "close" chega com atraso variável, então quem reabre
    // depressa também passa por aqui, e um "close" atrasado não mexe no formulário já reaberto.
    function arrumar() {
      if (dialogo.open) return;
      if (concluido) {
        concluido = false;
        formulario.reset();
        formulario.hidden = false;
        intro.hidden = false;
      }
      if (!enviando) {
        situacao.textContent = '';
        mostrarErros({});
      }
      if (origem && origem.isConnected) origem.focus();
      origem = null;
    }

    dialogo.addEventListener('close', arrumar);
    fechar.addEventListener('click', function () {
      dialogo.close();
      arrumar();
    });

    formulario.addEventListener('submit', async function (evento) {
      evento.preventDefault();
      if (enviando) return;
      situacao.textContent = '';
      var resultado = validar({
        nome: campos.nome.value, telefone: campos.telefone.value, email: campos.email.value, aceite: campos.aceite.checked,
      });
      mostrarErros(resultado.erros);
      if (!resultado.ok) return;

      enviando = true;
      enviar.setAttribute('aria-disabled', 'true');
      if (config.captura) situacao.textContent = MENSAGENS.enviando;
      var fim = await enviarContato({
        captura: config.captura,
        isca: campos.setz_confirma.value,
        // Sem a busca da URL; aberto do disco, o caminho revelaria pastas do computador.
        corpo: montarCorpo(
          resultado.valores,
          location.protocol === 'file:' ? '' : location.origin + location.pathname,
          lerCampanha(location.search)
        ),
        buscar: window.fetch.bind(window),
      });
      enviando = false;
      enviar.removeAttribute('aria-disabled');
      situacao.textContent = MENSAGENS[fim];
      if (fim !== 'ok') return;
      if (dialogo.open) {
        concluido = true;
        formulario.hidden = true;
        intro.hidden = true;
        situacao.focus();
      } else {
        formulario.reset();
      }
    });

    return abrir;
  }

  function telefoneDe(elemento) {
    var id = (elemento.dataset.telefoneDe || '').replace(/^#/, '');
    var campo = id && document.getElementById(id);
    return campo ? campo.value : '';
  }

  function ligarDemo(abrir) {
    document.addEventListener('click', function (evento) {
      var alvo = evento.target instanceof Element && evento.target.closest('[data-abrir-demo]:not(form)');
      if (!alvo) return;
      evento.preventDefault();
      abrir(telefoneDe(alvo), alvo);
    });
    // Enter num campo do herói abre o formulário em vez de recarregar a página com o telefone na URL.
    document.addEventListener('submit', function (evento) {
      var formulario = evento.target;
      var marcado = formulario.matches('[data-abrir-demo]') ? formulario : formulario.querySelector('[data-abrir-demo]');
      if (!marcado) return;
      evento.preventDefault();
      abrir(telefoneDe(marcado), document.activeElement);
    });
  }

  function ligarLinks(config) {
    var whatsapp = montarWhatsapp(config.whatsapp, config.mensagemWhatsapp);
    document.querySelectorAll('[data-whatsapp]').forEach(function (elemento) {
      elemento.hidden = !whatsapp;
      if (!whatsapp) return;
      elemento.href = whatsapp;
      elemento.target = '_blank';
      elemento.rel = 'noopener';
    });
    if (ehHttps(config.entrar)) {
      document.querySelectorAll('[data-entrar]').forEach(function (elemento) { elemento.href = config.entrar; });
    }
  }

  function doisDigitos(numero) {
    return String(numero).padStart(2, '0');
  }

  function ligarAbas(conteiner, ordem) {
    function meus(seletor) {
      return Array.from(conteiner.querySelectorAll(seletor)).filter(function (elemento) {
        return elemento.parentElement.closest('[data-abas]') === conteiner;
      });
    }
    var abas = meus('[role="tab"]');
    var paineis = meus('[role="tabpanel"]');
    var contadores = meus('[data-abas-contador]');
    if (!abas.length) return;

    var painelDaAba = abas.map(function (aba, i) {
      var painel = document.getElementById(aba.getAttribute('aria-controls') || '') || paineis[i] || null;
      if (!aba.id) aba.id = 'setz-aba-' + ordem + '-' + i;
      if (painel) {
        if (!painel.id) painel.id = 'setz-painel-' + ordem + '-' + i;
        if (!painel.hasAttribute('tabindex')) painel.tabIndex = 0;
        aba.setAttribute('aria-controls', painel.id);
        painel.setAttribute('aria-labelledby', aba.id);
      }
      return painel;
    });
    var atual = -1;

    function selecionar(indice, avisar) {
      if (indice === atual) return;
      atual = indice;
      abas.forEach(function (aba, i) {
        aba.setAttribute('aria-selected', String(i === indice));
        aba.tabIndex = i === indice ? 0 : -1;
      });
      var painel = painelDaAba[indice];
      if (painel) {
        paineis.forEach(function (outro) { outro.hidden = outro !== painel; });
        painel.setAttribute('aria-labelledby', abas[indice].id);
      }
      contadores.forEach(function (contador) {
        contador.textContent = doisDigitos(indice + 1) + ' / ' + doisDigitos(abas.length);
      });
      if (avisar) {
        conteiner.dispatchEvent(new CustomEvent('setz:aba', {
          bubbles: true,
          detail: { indice: indice, total: abas.length, aba: abas[indice], painel: painel },
        }));
      }
    }

    abas.forEach(function (aba, i) {
      aba.addEventListener('click', function () { selecionar(i, true); });
      aba.addEventListener('keydown', function (evento) {
        var destino = {
          ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: abas.length - 1,
        }[evento.key];
        if (destino === undefined || evento.ctrlKey || evento.metaKey || evento.altKey) return;
        evento.preventDefault();
        destino = (destino + abas.length) % abas.length;
        abas[destino].focus();
        selecionar(destino, true);
      });
    });

    selecionar(Math.max(0, abas.findIndex(function (aba) { return aba.getAttribute('aria-selected') === 'true'; })), false);
  }

  function ligarRevelar() {
    var alvos = document.querySelectorAll('[data-revelar]');
    if (!alvos.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var observador = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (!entrada.isIntersecting) return;
        entrada.target.classList.add('revelado');
        observador.unobserve(entrada.target);
      });
    });
    document.documentElement.classList.add('com-js');
    alvos.forEach(function (alvo) { observador.observe(alvo); });
  }

  function iniciar() {
    var config = window.SETZ_CONFIG || {};
    var abrir = criarDemo(config);
    window.SETZ = { abrirDemo: abrir, validar: validar };
    ligarDemo(abrir);
    ligarLinks(config);
    document.querySelectorAll('[data-abas]').forEach(ligarAbas);
    ligarRevelar();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();
  }

  if (typeof module !== 'undefined') {
    module.exports = {
      validar: validar,
      montarWhatsapp: montarWhatsapp,
      lerCampanha: lerCampanha,
      montarCorpo: montarCorpo,
      enviarContato: enviarContato,
    };
  }
})();
