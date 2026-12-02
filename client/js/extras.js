// Coloca o sino de pendências no cabeçalho e o botão flutuante de ajuda com IA em todas as telas logadas.
class RecursosCompartilhados {
  constructor() {
    if (typeof chamarApi !== 'function') return;

    this.linkCss = document.createElement('link');
    this.linkCss.rel = 'stylesheet';
    this.linkCss.href = 'css/extras.css';
    document.head.appendChild(this.linkCss);

    this.barraTopo = document.querySelector('.topo-direita');
    this.pedidoAtual = 0;

    if (this.barraTopo) {
      this.montarSinoNotificacoes();
    }
    this.montarChatAjuda();
  }

  montarSinoNotificacoes() {
    this.caixaNotif = document.createElement('div');
    this.caixaNotif.className = 'sino-caixa';
    this.caixaNotif.innerHTML =
      '<button type="button" id="botao-notificacoes" class="botao-notif" title="Notificações" aria-label="Ver notificações" aria-expanded="false" aria-controls="painel-notificacoes">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>' +
      '<span class="sino-contador" aria-hidden="true" hidden>0</span></button>' +
      '<section id="painel-notificacoes" class="sino-painel" aria-labelledby="titulo-notificacoes" hidden>' +
      '<div class="sino-topo"><strong id="titulo-notificacoes">Atenção operacional</strong><button type="button" class="sino-todas" disabled>Marcar todas como lidas</button></div>' +
      '<div class="sino-lista"><p class="sino-vazio" role="status">Carregando notificações</p></div></section>';

    this.barraTopo.insertBefore(this.caixaNotif, this.barraTopo.querySelector('.topo-perfil'));

    this.botaoNotif = this.caixaNotif.querySelector('.botao-notif');
    this.contadorNotif = this.caixaNotif.querySelector('.sino-contador');
    this.painelNotif = this.caixaNotif.querySelector('.sino-painel');
    this.listaNotif = this.caixaNotif.querySelector('.sino-lista');
    this.botaoMarcarTodas = this.caixaNotif.querySelector('.sino-todas');

    this.botaoNotif.addEventListener('click', () => {
      if (!this.painelNotif.hidden) {
        this.fecharPainelNotif();
        return;
      }
      this.posicionarPainelNotif();
      this.painelNotif.hidden = false;
      this.botaoNotif.setAttribute('aria-expanded', 'true');
      this.carregarAvisos();
    });

    document.addEventListener('click', (evento) => {
      if (!this.caixaNotif.contains(evento.target)) this.fecharPainelNotif();
    });

    document.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape' && !this.painelNotif.hidden) {
        evento.preventDefault();
        this.fecharPainelNotif();
        this.botaoNotif.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (!this.painelNotif.hidden) this.posicionarPainelNotif();
    });

    this.botaoMarcarTodas.addEventListener('click', () => {
      this.marcarLidas('/api/notificacoes/lidas');
    });

    this.carregarAvisos();
    // Atualiza a contagem de pendências a cada 1 minuto em segundo plano.
    setInterval(this.carregarAvisos.bind(this), 60000);
  }

  posicionarPainelNotif() {
    if (window.innerWidth <= 780) {
      const topo = Math.max(
        16,
        Math.min(this.botaoNotif.getBoundingClientRect().bottom + 8, window.innerHeight - 176)
      );
      this.painelNotif.style.top = topo + 'px';
      this.painelNotif.style.maxHeight = 'calc(100dvh - ' + (topo + 16) + 'px)';
    } else {
      this.painelNotif.style.removeProperty('top');
      this.painelNotif.style.removeProperty('max-height');
    }
  }

  fecharPainelNotif() {
    this.painelNotif.hidden = true;
    this.botaoNotif.setAttribute('aria-expanded', 'false');
  }

  mostrarErroNotificacoes(texto) {
    const aviso = document.createElement('p');
    aviso.className = 'sino-vazio';
    aviso.setAttribute('role', 'alert');
    aviso.textContent = texto;
    this.listaNotif.replaceChildren(aviso);
  }

  async carregarAvisos() {
    const pedido = ++this.pedidoAtual;
    try {
      const resposta = await chamarApi('/api/notificacoes');
      // Descarta respostas antigas se o usuário tiver clicado de novo antes da anterior voltar.
      if (pedido !== this.pedidoAtual) return;
      if (!resposta.ok) {
        throw new Error(resposta.dados.erro || 'Não foi possível carregar as notificações');
      }

      const total = resposta.dados.nao_lidas;
      this.contadorNotif.textContent = total > 99 ? '99+' : total;
      this.contadorNotif.hidden = total === 0;
      this.botaoNotif.setAttribute(
        'aria-label',
        total ? 'Notificações: ' + total + ' não lidas' : 'Notificações: nenhuma pendente'
      );
      this.botaoMarcarTodas.disabled = total === 0;

      this.listaNotif.innerHTML = '';
      if (resposta.dados.notificacoes.length === 0) {
        const vazio = document.createElement('p');
        vazio.className = 'sino-vazio';
        vazio.setAttribute('role', 'status');
        vazio.textContent = 'Nenhuma pendência operacional aberta';
        this.listaNotif.appendChild(vazio);
        return;
      }

      resposta.dados.notificacoes.forEach((aviso) => {
        const critico = aviso.severidade === 'critico';
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'sino-item ' + (critico ? 'sino-critico' : 'sino-atencao');

        // Monta os elementos com textContent para evitar que qualquer texto do banco vire HTML.
        const nivel = document.createElement('span');
        nivel.className = 'sino-nivel';
        nivel.textContent = critico ? 'Crítico' : 'Atenção';

        const texto = document.createElement('span');
        texto.textContent = aviso.mensagem || '';

        const rodape = document.createElement('small');
        rodape.textContent = (aviso.criada_em || '').slice(0, 16) + ' · Marcar como lida';

        item.appendChild(nivel);
        item.appendChild(texto);
        item.appendChild(rodape);
        item.title = 'Marcar como lida';
        item.addEventListener('click', () => {
          this.marcarLidas('/api/notificacoes/' + aviso.id + '/lida');
        });
        this.listaNotif.appendChild(item);
      });
    } catch (erro) {
      if (pedido === this.pedidoAtual) {
        this.mostrarErroNotificacoes(
          erro instanceof TypeError
            ? 'Não foi possível carregar as notificações. Abra o sino para tentar novamente.'
            : erro.message
        );
      }
    }
  }

  async marcarLidas(caminho) {
    try {
      const resposta = await chamarApi(caminho, { metodo: 'PUT' });
      if (!resposta.ok) {
        throw new Error(resposta.dados.erro || 'Não foi possível marcar as notificações como lidas');
      }
      await this.carregarAvisos();
      if (!this.painelNotif.hidden) {
        (this.listaNotif.querySelector('.sino-item') || this.botaoNotif).focus();
      }
    } catch (erro) {
      this.mostrarErroNotificacoes(
        erro instanceof TypeError
          ? 'Não foi possível atualizar as notificações. Tente novamente.'
          : erro.message
      );
    }
  }

  montarChatAjuda() {
    this.chat = document.createElement('div');
    this.chat.className = 'chat-caixa';
    this.chat.setAttribute('role', 'complementary');
    this.chat.setAttribute('aria-label', 'Ajuda do Dispatch');
    this.chat.innerHTML =
      '<section id="painel-ajuda" class="chat-painel" aria-label="Conversa de ajuda" hidden>' +
      '<div class="chat-topo"><strong>Ajuda do Dispatch</strong><button type="button" class="chat-fechar" aria-label="Fechar ajuda">&times;</button></div>' +
      '<div class="chat-msgs" role="log" aria-label="Mensagens de ajuda" aria-live="polite"><div class="chat-msg chat-bot">Pergunte sobre cadastros, alojamentos e frota, ou peça para eu abrir uma tela ou criar um relatório. Por exemplo: “abre a frota” ou “gera um relatório do mês”.</div></div>' +
      '<form class="chat-form"><input type="text" name="duvida" maxlength="500" aria-label="Sua dúvida" placeholder="Sua dúvida…" autocomplete="off"><button type="submit">Enviar</button></form>' +
      '</section>' +
      '<button type="button" class="chat-botao" title="Assistente DevCore IA" aria-label="Abrir assistente DevCore IA" aria-expanded="false" aria-controls="painel-ajuda"><img src="assets/devcore-ia-icone.svg" alt="" class="chat-botao-logo" width="36" height="36"></button>';
    document.body.appendChild(this.chat);

    this.painelChat = this.chat.querySelector('.chat-painel');
    this.msgs = this.chat.querySelector('.chat-msgs');
    this.entrada = this.chat.querySelector('input');

    this.botaoChat = this.chat.querySelector('.chat-botao');
    const mostrar = (aberto) => {
      this.painelChat.hidden = !aberto;
      this.botaoChat.setAttribute('aria-expanded', String(aberto));
      if (aberto) this.entrada.focus();
      else this.botaoChat.focus();
    };
    this.botaoChat.addEventListener('click', () => mostrar(this.painelChat.hidden));

    this.chat.querySelector('.chat-fechar').addEventListener('click', () => {
      mostrar(false);
    });
    this.chat.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Escape' || this.painelChat.hidden) return;
      evento.preventDefault();
      evento.stopPropagation();
      mostrar(false);
    });

    this.chat.querySelector('form').addEventListener('submit', this.enviarPerguntaChat.bind(this));
  }

  async enviarPerguntaChat(evento) {
    evento.preventDefault();
    const texto = this.entrada.value.trim();
    if (texto === '') {
      this.adicionarMensagem('Escreva sua dúvida primeiro.', 'chat-bot');
      this.entrada.focus();
      return;
    }

    this.entrada.value = '';
    this.adicionarMensagem(texto, 'chat-eu');
    const aguarde = this.adicionarMensagem('Pensando…', 'chat-bot');
    this.entrada.disabled = true;

    // O agente usa ferramentas (consultar dados, abrir telas, montar relatório). O histórico curto dá contexto à conversa.
    this.historicoChat = this.historicoChat || [];
    const resposta = await chamarApi('/api/ia/agente', {
      metodo: 'POST',
      corpo: { mensagem: texto, historico: this.historicoChat.slice(-6) }
    });
    this.entrada.disabled = false;
    this.entrada.focus();

    const textoResposta = resposta.ok
      ? resposta.dados.resposta
      : resposta.dados.erro || 'Não consegui responder agora.';
    this.preencherBalao(aguarde, textoResposta);
    if (!resposta.ok) aguarde.classList.add('chat-erro');
    else {
      this.historicoChat.push({ role: 'user', content: texto }, { role: 'assistant', content: textoResposta });
      // As ações de tela (abrir página, filtrar, mostrar relatório) são feitas pelo App.js.
      (resposta.dados.acoes || []).forEach((acao) => {
        document.dispatchEvent(new CustomEvent('dispatch:ia-acao', { detail: acao }));
      });
    }
    // Mostra o começo da resposta (e não o fim), para a pessoa ler de cima.
    this.msgs.scrollTop = Math.max(0, aguarde.offsetTop - this.msgs.offsetTop - 8);
  }

  // Se a IA mandar um pouco de markdown mesmo assim, mostra negrito de verdade e tira os marcadores,
  // sempre com nós de texto (nunca innerHTML), então nada vindo da IA vira HTML.
  preencherBalao(balao, texto) {
    const limpo = String(texto || '')
      .replace(/^\s*#{1,6}\s+/gm, '')
      .replace(/^\s*[*-]\s+/gm, '• ');
    balao.textContent = '';
    limpo.split(/\*\*(.+?)\*\*/s).forEach((parte, indice) => {
      if (parte === '') return;
      if (indice % 2 === 1) {
        const negrito = document.createElement('strong');
        negrito.textContent = parte;
        balao.appendChild(negrito);
      } else {
        balao.appendChild(document.createTextNode(parte));
      }
    });
  }

  adicionarMensagem(texto, classe) {
    const balao = document.createElement('div');
    balao.className = 'chat-msg ' + classe;
    balao.textContent = texto;
    this.msgs.appendChild(balao);
    this.msgs.scrollTop = this.msgs.scrollHeight;
    return balao;
  }
}

new RecursosCompartilhados();
