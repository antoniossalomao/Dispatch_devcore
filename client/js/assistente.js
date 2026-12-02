// Tela dedicada do Assistente IA: consultas sobre indicadores do período, resumo automático e suporte operacional.
export default class TelaAssistente {
  constructor(ctx) {
    this.ctx = ctx;
    this.nomeEmpresaMenu = document.getElementById('nome-empresa-menu');
    this.usuarioIniciais = document.getElementById('usuario-iniciais');
    this.perfilNome = document.getElementById('perfil-nome');
    this.perfilTipo = document.getElementById('perfil-tipo');
    this.blocoMenuAdmin = document.getElementById('bloco-menu-admin');
    this.campoDe = document.getElementById('ia-de');
    this.campoAte = document.getElementById('ia-ate');
    this.campoPergunta = document.getElementById('ia-pergunta');
    this.botaoEnviar = document.getElementById('ia-enviar');
    this.listaMensagens = document.getElementById('ia-mensagens');
    this.boasVindas = document.getElementById('ia-boas-vindas');
    this.gradeSugestoes = document.getElementById('ia-sugestoes-grade');
    this.linhaSugestoes = document.getElementById('ia-sugestoes-linha');
    this.botaoNova = document.getElementById('botao-nova-conversa');
    this.toast = document.getElementById('toast-ia');
    this.timerToast = null;
    this.modo = 'dados';
    this.aguardando = false;

    this.configurarEventos();
    this.iniciar();
  }

  // Sugestões por modo: o título é o que aparece no cartão e a pergunta é o que vai pra IA.
  static SUGESTOES = {
    dados: {
      titulo: 'Como posso ajudar na operação?',
      texto: 'Recebo só os números agregados do período selecionado (nunca nomes pessoais).',
      itens: [
        { titulo: 'Veículo mais ocioso', pergunta: 'Qual veículo ficou mais ocioso no período?' },
        { titulo: 'Alojamento mais ocupado', pergunta: 'Qual alojamento teve a maior taxa de ocupação no período?' },
        { titulo: 'Principais gargalos', pergunta: 'Quais são os principais gargalos operacionais do período?' },
        { titulo: 'Quilometragem da frota', pergunta: 'Qual veículo rodou mais quilômetros no período?' },
        { titulo: 'Leitos disponíveis', pergunta: 'Quantos leitos estão livres hoje e em quais alojamentos?' },
        { titulo: 'Manutenções do período', pergunta: 'Quantas manutenções de veículos aconteceram no período e quais pesaram mais?' }
      ]
    },
    suporte: {
      titulo: 'Dúvidas sobre o sistema?',
      texto: 'Tire dúvidas sobre cadastros, regras de CNH, NR-24, frota e movimentações.',
      itens: [
        { titulo: 'Devolver veículo com km', pergunta: 'Como registrar a devolução de um veículo com quilometragem?' },
        { titulo: 'Regras de CNH', pergunta: 'Como o sistema trata a validade e a categoria da CNH?' },
        { titulo: 'O que é a NR-24?', pergunta: 'O que a NR-24 exige e como o sistema ajuda a cumprir?' },
        { titulo: 'Cadastrar colaborador', pergunta: 'Como cadastrar um novo colaborador e alocá-lo em um leito?' },
        { titulo: 'Registrar saída de veículo', pergunta: 'Como registrar a saída de um veículo da frota?' },
        { titulo: 'Entender os alertas', pergunta: 'Que tipos de alerta e pendência o sistema gera?' }
      ]
    }
  };

  configurarEventos() {
    document.getElementById('form-ia').addEventListener('submit', (evento) => {
      evento.preventDefault();
      this.enviar(this.campoPergunta.value);
    });

    // Enter envia; Shift+Enter quebra a linha (e ignora Enter durante composição de acento).
    this.campoPergunta.addEventListener('keydown', (evento) => {
      if (evento.key === 'Enter' && !evento.shiftKey && !evento.isComposing) {
        evento.preventDefault();
        this.enviar(this.campoPergunta.value);
      }
    });
    this.campoPergunta.addEventListener('input', () => this.ajustarAlturaCampo());

    document.getElementById('botao-resumo-ia').addEventListener('click', () => {
      if (this.aguardando) return;
      this.mudarModo('dados');
      this.perguntar('Resumir o período', '/api/ia/resumo', {});
    });

    this.botaoNova.addEventListener('click', () => this.novaConversa());

    document.querySelectorAll('.ia-modo').forEach((botao) => {
      botao.addEventListener('click', () => this.mudarModo(botao.dataset.modo));
    });

    this.renderizarSugestoes();
  }

  mudarModo(modo) {
    if (modo === this.modo) return;
    this.modo = modo;
    document.querySelectorAll('.ia-modo').forEach((botao) => {
      const ativo = botao.dataset.modo === modo;
      botao.classList.toggle('ativo', ativo);
      botao.setAttribute('aria-checked', ativo ? 'true' : 'false');
    });
    this.campoPergunta.placeholder =
      modo === 'dados'
        ? 'Pergunte sobre veículos, alojamentos, gargalos...'
        : 'Pergunte como usar o sistema...';
    this.renderizarSugestoes();
  }

  renderizarSugestoes() {
    const conf = TelaAssistente.SUGESTOES[this.modo];
    document.getElementById('ia-boas-titulo').textContent = conf.titulo;
    document.getElementById('ia-boas-texto').textContent = conf.texto;
    this.gradeSugestoes.replaceChildren();
    this.linhaSugestoes.replaceChildren();

    conf.itens.forEach((item) => {
      const cartao = document.createElement('button');
      cartao.type = 'button';
      cartao.className = 'ia-sugestao-cartao';
      const t = document.createElement('strong');
      t.textContent = item.titulo;
      const d = document.createElement('span');
      d.textContent = item.pergunta;
      cartao.append(t, d);
      cartao.addEventListener('click', () => this.enviar(item.pergunta));
      this.gradeSugestoes.appendChild(cartao);

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ia-sugestao-chip';
      chip.textContent = item.titulo;
      chip.title = item.pergunta;
      chip.addEventListener('click', () => this.enviar(item.pergunta));
      this.linhaSugestoes.appendChild(chip);
    });
  }

  ajustarAlturaCampo() {
    this.campoPergunta.style.height = 'auto';
    this.campoPergunta.style.height = Math.min(this.campoPergunta.scrollHeight, 160) + 'px';
  }

  novaConversa() {
    if (this.aguardando) return;
    this.listaMensagens.querySelectorAll('.ia-msg').forEach((no) => no.remove());
    this.boasVindas.hidden = false;
    this.linhaSugestoes.hidden = true;
    this.botaoNova.hidden = true;
    this.campoPergunta.focus();
  }

  // Cria uma bolha de mensagem; devolve { linha, corpo } pra podermos trocar o texto depois.
  adicionarMensagem(autor, texto) {
    this.boasVindas.hidden = true;
    this.linhaSugestoes.hidden = false;
    this.botaoNova.hidden = false;

    const linha = document.createElement('div');
    linha.className = 'ia-msg ia-msg-' + autor;
    if (autor === 'ia') {
      const avatar = document.createElement('span');
      avatar.className = 'ia-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      // mesmo logo do botão flutuante do assistente (canto da tela)
      const logo = document.createElement('img');
      logo.src = 'assets/devcore-ia-icone.svg';
      logo.alt = '';
      avatar.appendChild(logo);
      linha.appendChild(avatar);
    }
    const corpo = document.createElement('div');
    corpo.className = 'ia-balao';
    corpo.textContent = texto || '';
    linha.appendChild(corpo);
    this.listaMensagens.appendChild(linha);
    this.rolarParaFim();
    return { linha, corpo };
  }

  mostrarDigitando() {
    const msg = this.adicionarMensagem('ia', '');
    msg.corpo.classList.add('ia-digitando');
    msg.corpo.setAttribute('aria-label', 'Assistente digitando');
    for (let i = 0; i < 3; i++) msg.corpo.appendChild(document.createElement('i'));
    return msg;
  }

  adicionarCopiar(msg, texto) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'ia-copiar';
    botao.textContent = 'Copiar';
    botao.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(texto);
        botao.textContent = 'Copiado';
      } catch (e) {
        botao.textContent = 'Não foi possível copiar';
      }
      setTimeout(() => {
        botao.textContent = 'Copiar';
      }, 1800);
    });
    msg.linha.appendChild(botao);
  }

  rolarParaFim() {
    this.listaMensagens.scrollTop = this.listaMensagens.scrollHeight;
  }

  definirAguardando(valor) {
    this.aguardando = valor;
    this.botaoEnviar.disabled = valor;
    this.campoPergunta.setAttribute('aria-busy', valor ? 'true' : 'false');
    this.linhaSugestoes.querySelectorAll('button').forEach((b) => (b.disabled = valor));
    this.gradeSugestoes.querySelectorAll('button').forEach((b) => (b.disabled = valor));
  }

  // Envia o que o usuário digitou pro endpoint certo, conforme o modo.
  enviar(texto) {
    const pergunta = (texto || '').trim();
    if (!pergunta || this.aguardando) return;
    this.campoPergunta.value = '';
    this.ajustarAlturaCampo();

    if (this.modo === 'suporte') {
      this.perguntar(pergunta, '/api/ia/suporte', { mensagem: pergunta });
    } else {
      this.perguntar(pergunta, '/api/ia/perguntar', { pergunta: pergunta });
    }
  }

  async perguntar(textoUsuario, url, corpo) {
    if (this.aguardando) return;

    if (this.modo === 'dados') {
      if (!this.campoDe.value || !this.campoAte.value || this.campoDe.value > this.campoAte.value) {
        this.mostrarToast(
          'Informe um período válido (a data inicial não pode ser depois da final).',
          'erro'
        );
        if (this.campoPergunta.value === '' && url === '/api/ia/perguntar') {
          this.campoPergunta.value = corpo.pergunta || '';
          this.ajustarAlturaCampo();
        }
        return;
      }
      corpo.de = this.campoDe.value;
      corpo.ate = this.campoAte.value;
    }

    this.adicionarMensagem('usuario', textoUsuario);
    const digitando = this.mostrarDigitando();
    this.definirAguardando(true);

    let resposta;
    try {
      resposta = await chamarApi(url, { metodo: 'POST', corpo: corpo });
    } catch (e) {
      resposta = { ok: false, dados: {} };
    }

    digitando.corpo.classList.remove('ia-digitando');
    digitando.corpo.removeAttribute('aria-label');
    digitando.corpo.replaceChildren();

    if (!resposta.ok) {
      digitando.corpo.classList.add('ia-balao-erro');
      digitando.corpo.textContent =
        (resposta.dados && resposta.dados.erro) || 'Não consegui responder agora. Tente de novo.';
    } else {
      const texto = resposta.dados.resposta || '';
      digitando.corpo.textContent = texto;
      this.adicionarCopiar(digitando, texto);
    }

    this.definirAguardando(false);
    this.rolarParaFim();
    this.campoPergunta.focus();
  }

  pegarIniciais(nome) {
    const texto = (nome || '').trim();
    if (texto === '') return '--';
    const partes = texto.split(' ');
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  paraInputData(data) {
    return (
      data.getFullYear() +
      '-' +
      (data.getMonth() + 1 < 10 ? '0' : '') +
      (data.getMonth() + 1) +
      '-' +
      (data.getDate() < 10 ? '0' : '') +
      data.getDate()
    );
  }

  mostrarToast(texto, tipo) {
    this.toast.textContent = texto;
    this.toast.className = tipo === 'erro' ? 'toast toast-erro' : 'toast';
    this.toast.hidden = false;
    if (this.timerToast) clearTimeout(this.timerToast);
    this.timerToast = setTimeout(() => {
      this.toast.hidden = true;
    }, 3200);
  }

  async iniciar() {
    const sessao = await this.ctx.sessao();
    if (!sessao.ok) {
      window.location.href = 'login';
      return;
    }

    const usuario = sessao.dados.usuario;
    this.perfilNome.textContent = usuario.nome;
    this.perfilTipo.textContent = usuario.perfil;
    this.usuarioIniciais.textContent = this.pegarIniciais(usuario.nome);
    if (usuario.perfil === 'admin' && this.blocoMenuAdmin) this.blocoMenuAdmin.hidden = false;
    if (sessao.dados.nomeEmpresa) {
      this.nomeEmpresaMenu.textContent = sessao.dados.nomeEmpresa;
    }

    const hoje = new Date();
    const inicio = new Date(hoje.getTime() - 30 * 86400000);
    this.campoAte.value = this.paraInputData(hoje);
    this.campoDe.value = this.paraInputData(inicio);
  }
}
