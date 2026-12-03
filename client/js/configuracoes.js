// Tela de configurações (somente admin): parâmetros da operação, alertas/Telegram, convites e contas de usuários e dados da própria conta.
export default class TelaConfiguracoes {
  // ctx vem do js/app/App.js: ctx.sessao() diz quem está logado, ctx.sinal desliga os eventos
  // da janela quando a pessoa sai da tela e ctx.ir('tela') troca de tela sem recarregar.
  constructor(ctx) {
    this.ctx = ctx;
    this.nomeEmpresaMenu = document.getElementById('nome-empresa-menu');
    this.usuarioIniciais = document.getElementById('usuario-iniciais');
    this.perfilNome = document.getElementById('perfil-nome');
    this.perfilTipo = document.getElementById('perfil-tipo');
    this.botaoSair = document.getElementById('botao-sair');
    this.avisoTela = document.getElementById('aviso-tela');
    this.seloAlterado = document.getElementById('selo-alterado');
    this.toast = document.getElementById('toast-retorno');

    this.botoesNav = document.querySelectorAll('.config-nav-item');
    this.paineis = {
      regras: document.getElementById('painel-regras'),
      alertas: document.getElementById('painel-alertas'),
      usuarios: document.getElementById('painel-usuarios'),
      seguranca: document.getElementById('painel-seguranca'),
      plano: document.getElementById('painel-plano'),
      conta: document.getElementById('painel-conta'),
      personalizacao: document.getElementById('painel-personalizacao')
    };

    this.formRegras = document.getElementById('form-regras');
    this.formAlertas = document.getElementById('form-alertas');
    this.botaoRestaurar = document.getElementById('botao-restaurar');

    this.cfgEmpresa = document.getElementById('cfg-empresa');
    this.cfgCidade = document.getElementById('cfg-cidade');
    this.cfgDocumento = document.getElementById('cfg-documento');
    this.cfgKmConfirmacao = document.getElementById('cfg-km-confirmacao');
    this.cfgHorasRetorno = document.getElementById('cfg-horas-retorno');
    this.cfgBloquearDoc = document.getElementById('cfg-bloquear-doc');
    this.cfgAvisarSeguro = document.getElementById('cfg-avisar-seguro');
    this.cfgMaxLeitos = document.getElementById('cfg-max-leitos');
    this.cfgAreaCama = document.getElementById('cfg-area-cama');
    this.cfgAreaBeliche = document.getElementById('cfg-area-beliche');
    this.cfgDiasVencimento = document.getElementById('cfg-dias-vencimento');
    this.cfgDiasPendencia = document.getElementById('cfg-dias-pendencia');
    this.cfgLotacaoPct = document.getElementById('cfg-lotacao-pct');
    this.cfgTelegram = document.getElementById('cfg-telegram');

    this.cfgTelegramTipos = Array.from(document.querySelectorAll('.cfg-tg-tipo'));
    this.cfgTelegramPrefixo = document.getElementById('cfg-telegram-prefixo');
    this.cfgTelegramIa = document.getElementById('cfg-telegram-ia');

    this.formTelegram = document.getElementById('form-telegram');
    this.tgToken = document.getElementById('tg-token');
    this.tgTokenDica = document.getElementById('tg-token-dica');
    this.tgChat = document.getElementById('tg-chat');
    this.badgeTelegram = document.getElementById('badge-telegram');
    this.botaoRemoverToken = document.getElementById('botao-remover-token');
    this.botaoTestarAlerta = document.getElementById('botao-testar-alerta');
    this.caixaPreviaAlerta = document.getElementById('caixa-previa-alerta');
    this.textoPreviaAlerta = document.getElementById('texto-previa-alerta');

    this.contAtivos = document.getElementById('cont-ativos');
    this.contAdmins = document.getElementById('cont-admins');
    this.contOperadores = document.getElementById('cont-operadores');
    this.contInativos = document.getElementById('cont-inativos');
    this.abrirNovoUsuario = document.getElementById('abrir-novo-usuario');
    this.fecharNovoUsuario = document.getElementById('fechar-novo-usuario');
    this.formNovoUsuario = document.getElementById('form-novo-usuario');
    this.buscaUsuario = document.getElementById('busca-usuario');
    this.tabelaUsuarios = document.getElementById('tabela-usuarios');
    this.novoNome = document.getElementById('novo-nome');
    this.novoEmail = document.getElementById('novo-email');
    this.novoConviteLink = document.getElementById('novo-convite-link');
    this.blocoConvites = document.getElementById('bloco-convites');
    this.tabelaConvites = document.getElementById('tabela-convites');
    this.novoPerfil = document.getElementById('novo-perfil');

    this.caixaRedefinir = document.getElementById('caixa-redefinir');
    this.redefinirRotulo = document.getElementById('redefinir-rotulo');
    this.redefinirInput = document.getElementById('redefinir-input');
    this.redefinirSalvar = document.getElementById('redefinir-salvar');
    this.redefinirCancelar = document.getElementById('redefinir-cancelar');

    this.formSeguranca = document.getElementById('form-seguranca');
    this.tabelaSessoes = document.getElementById('tabela-sessoes');
    this.contaSairOutros = document.getElementById('conta-sair-outros');
    this.formMinhaConta = document.getElementById('form-minha-conta');
    this.contaAvatarPrevia = document.getElementById('conta-avatar-previa');
    this.contaTituloPrevia = document.getElementById('conta-titulo-previa');
    this.fotoArquivo = document.getElementById('conta-foto-arquivo');
    this.fotoTrocar = document.getElementById('conta-foto-trocar');
    this.fotoRemover = document.getElementById('conta-foto-remover');
    this.contaLoginPrevia = document.getElementById('conta-login-previa');
    this.contaNome = document.getElementById('conta-nome');
    this.contaTelefone = document.getElementById('conta-telefone');
    this.formMinhaSenha = document.getElementById('form-minha-senha');
    this.senhaAtual = document.getElementById('senha-atual');
    this.senhaNova = document.getElementById('senha-nova');
    this.senhaConfirmar = document.getElementById('senha-confirmar');
    this.mostrarSenhasConta = document.getElementById('mostrar-senhas-conta');

    this.meuId = null;
    this.meuLogin = '';
    this.todosUsuarios = [];
    this.usuarioRedefinindoId = null;
    this.timerToast = null;

    this.camposMonitorados = [
      this.cfgEmpresa,
      this.cfgCidade,
      this.cfgDocumento,
      this.cfgKmConfirmacao,
      this.cfgHorasRetorno,
      this.cfgBloquearDoc,
      this.cfgTelegramPrefixo,
      this.cfgTelegramIa,
      ...this.cfgTelegramTipos,
      this.cfgAvisarSeguro,
      this.cfgDiasVencimento,
      this.cfgDiasPendencia,
      this.cfgLotacaoPct,
      this.cfgTelegram
    ];
    this.parametrosSalvos = null;
    this.linksEmBreve = document.querySelectorAll('.menu-em-breve');

    this.configurarEventos();
    this.iniciarPersonalizacao();
    this.carregarDados();
  }

  // Aba Personalização: tema e cor de destaque. Quem guarda e aplica é o js/tema.js (window.dispatchTema).
  iniciarPersonalizacao() {
    const tema = window.dispatchTema;
    const gradeCores = document.getElementById('pers-cores');
    if (!tema || !gradeCores) return;

    const nomeCor = document.getElementById('pers-destaque-nome');
    const botoesTema = document.querySelectorAll('[data-tema-opcao]');

    // Um cartão por cor da lista do tema.js: mostra como fica o botão e o nome. 'Padrão' é o cinza-azulado original.
    this.botoesCor = [];
    gradeCores.replaceChildren();
    const criar = (tag, classe, texto) => {
      const no = document.createElement(tag);
      no.className = classe;
      if (texto) no.textContent = texto;
      return no;
    };
    for (const opcao of tema.constructor.DESTAQUES) {
      const cor = opcao.cor;
      const botao = criar('button', 'pers-cor');
      botao.type = 'button';
      botao.setAttribute('role', 'radio');
      botao.dataset.destaque = opcao.id;
      botao.setAttribute('aria-label', opcao.nome);
      botao.style.setProperty('--amostra', cor);
      botao.style.setProperty('--amostra-texto', tema.corDoTexto(cor));
      const topo = criar('span', 'pers-cor-topo');
      topo.append(criar('span', 'pers-cor-botao', 'Botão'), criar('span', 'pers-cor-barra'));
      botao.append(topo, criar('span', 'pers-cor-nome', opcao.nome), criar('span', 'pers-cor-marca'));
      botao.addEventListener('click', () => tema.definirDestaque(opcao.id));
      gradeCores.appendChild(botao);
      this.botoesCor.push(botao);
    }

    // Cor livre: o cartão inteiro abre o seletor de cor do navegador.
    const livre = criar('label', 'pers-cor pers-cor-livre');
    livre.htmlFor = 'pers-cor-livre';
    const campoLivre = document.createElement('input');
    campoLivre.type = 'color';
    campoLivre.id = 'pers-cor-livre';
    campoLivre.value = '#2f6fde';
    campoLivre.setAttribute('aria-label', 'Escolher outra cor');
    const roda = criar('span', 'pers-cor-topo pers-cor-roda');
    const hexLivre = criar('span', 'pers-cor-nome', 'Outra cor');
    livre.append(campoLivre, roda, hexLivre, criar('span', 'pers-cor-marca'));
    campoLivre.addEventListener('input', () => tema.definirDestaque(campoLivre.value.toLowerCase()));
    gradeCores.appendChild(livre);
    this.botoesCor.push(livre);

    botoesTema.forEach((botao) => {
      botao.addEventListener('click', (evento) => tema.definirTema(botao.dataset.temaOpcao, evento.detail > 0 ? { x: evento.clientX, y: evento.clientY } : undefined));
    });

    // Zoom da interface: botões 80% a 125%.
    const gradeZoom = document.getElementById('pers-zooms');
    const nomeZoom = document.getElementById('pers-zoom-nome');
    this.botoesZoom = [];
    gradeZoom.replaceChildren();
    for (const porcento of tema.constructor.ZOOMS) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'pers-zoom';
      botao.setAttribute('role', 'radio');
      botao.dataset.zoom = String(porcento);
      botao.textContent = porcento + '%' + (porcento === tema.constructor.ZOOM_PADRAO ? ' · padrão' : '');
      botao.addEventListener('click', () => tema.definirZoom(porcento));
      gradeZoom.appendChild(botao);
      this.botoesZoom.push(botao);
    }

    document.getElementById('pers-restaurar').addEventListener('click', () => {
      tema.definirZoom(tema.constructor.ZOOM_PADRAO);
      tema.definirDestaque(tema.constructor.PADRAO);
      tema.definirTema('escuro');
      this.mostrarToast('Personalização restaurada.', 'ok');
    });

    // Marca na tela o que está valendo agora; roda ao abrir e a cada mudança (inclusive pelo menu da conta).
    const marcar = () => {
      const atual = tema.destaqueAtual();
      const temaAtual = document.documentElement.getAttribute('data-tema');
      const lista = tema.constructor.DESTAQUES;
      const emLista = lista.some((d) => d.id === atual);
      this.botoesCor.forEach((botao) => {
        const marcado = botao === livre ? !emLista : botao.dataset.destaque === atual;
        botao.setAttribute('aria-checked', marcado ? 'true' : 'false');
        botao.classList.toggle('ativa', marcado);
      });
      if (!emLista) {
        livre.style.setProperty('--amostra', atual);
        livre.style.setProperty('--amostra-texto', tema.corDoTexto(atual));
        hexLivre.textContent = atual.toUpperCase();
      } else {
        livre.style.removeProperty('--amostra');
        hexLivre.textContent = 'Outra cor';
      }
      botoesTema.forEach((botao) => {
        const marcado = botao.dataset.temaOpcao === temaAtual;
        botao.setAttribute('aria-checked', marcado ? 'true' : 'false');
        botao.classList.toggle('ativa', marcado);
      });
      const zoom = tema.zoomAtual();
      this.botoesZoom.forEach((botao) => {
        const marcado = Number(botao.dataset.zoom) === zoom;
        botao.setAttribute('aria-checked', marcado ? 'true' : 'false');
        botao.classList.toggle('ativa', marcado);
      });
      nomeZoom.textContent = zoom + '%';
      const achada = lista.find((d) => d.id === atual);
      nomeCor.textContent = achada ? achada.nome : 'Personalizada ' + atual.toUpperCase();
      if (!achada) campoLivre.value = atual;
    };
    document.addEventListener('dispatch:aparencia', marcar, { signal: this.ctx.sinal });
    marcar();
  }

  // O App.js chama isto antes de trocar de tela pelo menu. O aviso do navegador (beforeunload)
  // só funciona quando a página fecha ou recarrega, por isso precisamos deste aqui também.
  temAlteracoesPendentes() {
    return Boolean(this.atualizarEstadoParametros());
  }

  configurarEventos() {
    this.botoesNav.forEach((botao) => {
      botao.addEventListener('click', () => {
        const alvo = botao.dataset.aba;
        if (window.location.hash !== '#' + alvo) history.pushState(null, '', '#' + alvo);
        this.abrirAbaConfig(alvo);
      });
    });

    window.addEventListener(
      'hashchange',
      () => {
        this.abrirAbaConfig(window.location.hash.slice(1));
      },
      { signal: this.ctx.sinal }
    );

    this.formTelegram.addEventListener('submit', this.salvarTelegram.bind(this));
    this.botaoRemoverToken.addEventListener('click', this.removerTokenTelegram.bind(this));

    this.camposMonitorados.forEach((campo) => {
      campo.addEventListener('input', this.atualizarEstadoParametros.bind(this));
      campo.addEventListener('change', this.atualizarEstadoParametros.bind(this));
    });

    // Se o admin alterou alguma regra e tentar fechar a guia sem salvar, o navegador avisa antes.
    window.addEventListener(
      'beforeunload',
      (evento) => {
        if (this.atualizarEstadoParametros()) {
          evento.preventDefault();
          evento.returnValue = '';
        }
      },
      { signal: this.ctx.sinal }
    );
    this.atualizarEstadoParametros();

    this.formSeguranca.addEventListener('submit', this.salvarSeguranca.bind(this));
    document.getElementById('seg-encerrar-sessoes').addEventListener('click', this.encerrarSessoes.bind(this));
    this.contaSairOutros.addEventListener('click', async () => {
      const r = await chamarApi('/api/configuracoes/minhas-sessoes/encerrar', { metodo: 'POST' });
      this.mostrarToast(r.ok ? r.dados.mensagem : r.dados.erro || 'Não foi possível encerrar.', r.ok ? 'ok' : 'erro');
    });
    this.formRegras.addEventListener('submit', this.salvarParametros.bind(this));
    this.formAlertas.addEventListener('submit', this.salvarParametros.bind(this));
    this.botaoRestaurar.addEventListener('click', this.restaurarParametros.bind(this));
    this.botaoTestarAlerta.addEventListener('click', this.testarAlerta.bind(this));

    this.abrirNovoUsuario.addEventListener('click', () => {
      this.formNovoUsuario.hidden = false;
      this.novoNome.focus();
    });
    this.fecharNovoUsuario.addEventListener('click', () => {
      this.formNovoUsuario.hidden = true;
    });
    this.buscaUsuario.addEventListener('input', () => {
      this.desenharUsuarios();
    });

    this.redefinirCancelar.addEventListener('click', () => {
      this.caixaRedefinir.hidden = true;
      this.usuarioRedefinindoId = null;
    });
    this.redefinirSalvar.addEventListener('click', this.salvarSenhaUsuario.bind(this));
    this.formNovoUsuario.addEventListener('submit', this.cadastrarUsuario.bind(this));

    this.fotoTrocar.addEventListener('click', () => this.fotoArquivo.click());
    document.getElementById('conta-avatar-botao').addEventListener('click', () => this.fotoArquivo.click());
    this.fotoArquivo.addEventListener('change', () => this.enviarFoto());
    this.fotoRemover.addEventListener('click', async () => {
      const r = await chamarApi('/api/configuracoes/minha-foto', { metodo: 'DELETE' });
      if (!r.ok) return this.mostrarToast(r.dados.erro || 'Não foi possível remover.', 'erro');
      document.dispatchEvent(new CustomEvent('dispatch:foto', { detail: null }));
      this.fotoRemover.hidden = true;
      this.mostrarToast(r.dados.mensagem, 'ok');
    });

    this.contaNome.addEventListener('input', () => {
      const nome = this.contaNome.value.trim() || 'Administrador';
      this.contaTituloPrevia.textContent = nome;
      this.contaAvatarPrevia.textContent = this.pegarIniciais(nome);
    });

    this.mostrarSenhasConta.addEventListener('change', () => {
      const tipo = this.mostrarSenhasConta.checked ? 'text' : 'password';
      this.senhaAtual.type = tipo;
      this.senhaNova.type = tipo;
      this.senhaConfirmar.type = tipo;
    });

    this.formMinhaConta.addEventListener('submit', this.salvarMinhaConta.bind(this));
    this.formMinhaSenha.addEventListener('submit', this.salvarMinhaSenha.bind(this));

    this.linksEmBreve.forEach((link) => {
      link.addEventListener('click', (evento) => {
        evento.preventDefault();
        this.mostrarAvisoTopo('Módulo "' + link.dataset.tela + '" em construção.');
      });
    });

  }

  async restaurarParametros() {
    const confirmado = await confirmar(
      'As regras atuais e as alterações não salvas serão substituídas pelos parâmetros padrão.',
      {
        titulo: 'Restaurar parâmetros padrão',
        confirmar: 'Restaurar padrões'
      }
    );
    if (!confirmado) return;

    const resposta = await chamarApi('/api/configuracoes/restaurar-padrao', { metodo: 'POST' });
    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Não foi possível restaurar.', 'erro');
      return;
    }

    this.preencherParametros(resposta.dados.parametros);
    this.mostrarToast(resposta.dados.mensagem, 'ok');
    this.carregarDados();
  }

  async testarAlerta() {
    const resposta = await chamarApi('/api/configuracoes/testar-alerta', { metodo: 'POST' });
    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Erro ao simular alerta.', 'erro');
      return;
    }
    this.textoPreviaAlerta.textContent = resposta.dados.previa;
    this.caixaPreviaAlerta.hidden = false;
    this.mostrarToast(resposta.dados.mensagem, 'ok');
  }

  async salvarSenhaUsuario() {
    if (!this.usuarioRedefinindoId) return;

    const resposta = await chamarApi(
      '/api/configuracoes/usuarios/' + this.usuarioRedefinindoId + '/senha',
      {
        metodo: 'PUT',
        corpo: { novaSenha: this.redefinirInput.value }
      }
    );
    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Erro ao redefinir a senha.', 'erro');
      return;
    }

    this.caixaRedefinir.hidden = true;
    this.usuarioRedefinindoId = null;
    this.mostrarToast(resposta.dados.mensagem, 'ok');
    this.carregarDados();
  }

  // Escolhe o arquivo, abre a janela de recorte (arrastar + zoom) e manda 256x256 em JPEG (poucos KB).
  async enviarFoto() {
    const arquivo = this.fotoArquivo.files[0];
    this.fotoArquivo.value = '';
    if (!arquivo) return;
    try {
      const url = await new Promise((ok, falha) => {
        const leitor = new FileReader();
        leitor.onload = () => ok(leitor.result);
        leitor.onerror = () => falha(new Error('Não foi possível ler essa imagem.'));
        leitor.readAsDataURL(arquivo);
      });
      const img = await new Promise((ok, falha) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => falha(new Error('Não foi possível ler essa imagem.'));
        i.src = url;
      });
      const T = 280;
      const estado = { z: 1, x: 0, y: 0 };
      const base = Math.max(T / img.width, T / img.height);
      const limitar = () => {
        const w = img.width * base * estado.z; const h = img.height * base * estado.z;
        estado.x = Math.min(0, Math.max(T - w, estado.x));
        estado.y = Math.min(0, Math.max(T - h, estado.y));
      };
      let canvas; let desenhar;
      const resultado = await window.janelas.criarDialogo('Ajustar foto de perfil', (corpo) => {
        const area = document.createElement('div');
        area.className = 'recorte-area';
        const quadro = document.createElement('div');
        quadro.className = 'recorte-quadro';
        canvas = document.createElement('canvas');
        canvas.width = canvas.height = T;
        const mascara = document.createElement('div');
        mascara.className = 'recorte-mascara';
        quadro.append(canvas, mascara);
        const zoom = document.createElement('label');
        zoom.className = 'recorte-zoom';
        const faixa = document.createElement('input');
        faixa.type = 'range'; faixa.min = '1'; faixa.max = '3'; faixa.step = '0.01'; faixa.value = '1';
        zoom.append('Zoom', faixa);
        const dica = document.createElement('p');
        dica.className = 'recorte-dica';
        dica.textContent = 'Arraste para enquadrar. JPG, PNG ou WebP.';
        area.append(quadro, zoom, dica);
        corpo.appendChild(area);
        const ctx = canvas.getContext('2d');
        desenhar = () => {
          limitar();
          ctx.clearRect(0, 0, T, T);
          ctx.drawImage(img, estado.x, estado.y, img.width * base * estado.z, img.height * base * estado.z);
        };
        estado.x = (T - img.width * base) / 2; estado.y = (T - img.height * base) / 2;
        desenhar();
        faixa.addEventListener('input', () => {
          const novo = Number(faixa.value);
          const cx = (T / 2 - estado.x) / estado.z; const cy = (T / 2 - estado.y) / estado.z;
          estado.z = novo; estado.x = T / 2 - cx * novo; estado.y = T / 2 - cy * novo;
          desenhar();
        });
        let arrasto = null;
        quadro.addEventListener('pointerdown', (e) => { arrasto = { px: e.clientX, py: e.clientY, x: estado.x, y: estado.y }; quadro.setPointerCapture(e.pointerId); });
        quadro.addEventListener('pointermove', (e) => { if (!arrasto) return; estado.x = arrasto.x + e.clientX - arrasto.px; estado.y = arrasto.y + e.clientY - arrasto.py; desenhar(); });
        quadro.addEventListener('pointerup', () => { arrasto = null; });
        return () => {
          const saida = document.createElement('canvas');
          saida.width = saida.height = 256;
          saida.getContext('2d').drawImage(canvas, 0, 0, T, T, 0, 0, 256, 256);
          return saida.toDataURL('image/jpeg', 0.85);
        };
      }, 'Salvar foto', 'Cancelar');
      if (!resultado) return;
      const foto = resultado;
      const r = await chamarApi('/api/configuracoes/minha-foto', { metodo: 'PUT', corpo: { foto: foto } });
      if (!r.ok) return this.mostrarToast(r.dados.erro || 'Não foi possível salvar a foto.', 'erro');
      document.dispatchEvent(new CustomEvent('dispatch:foto', { detail: foto }));
      this.fotoRemover.hidden = false;
      this.mostrarToast(r.dados.mensagem, 'ok');
    } catch (erro) {
      this.mostrarToast(erro.message, 'erro');
    }
  }

  async carregarPlano() {
    const resposta = await chamarApi('/api/configuracoes/plano');
    if (!resposta.ok) return;
    const r = resposta.dados;
    const el = (tag, classe, texto) => {
      const e = document.createElement(tag);
      if (classe) e.className = classe;
      if (texto !== undefined) e.textContent = texto;
      return e;
    };
    const tag = (texto, bom) => {
      const t = el('span', 'status-tag ' + (bom ? 'status-ativo' : 'status-atencao'));
      t.append(el('span', 'status-ponto'), document.createTextNode(texto));
      return t;
    };
    document.getElementById('plano-titulo').textContent = r.plano ? 'Plano ' + r.plano.nome : 'Sem plano definido';
    const partes = [];
    if (r.plano && r.plano.precoCentavos) partes.push('R$ ' + (r.plano.precoCentavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + ' por mês');
    partes.push(r.vencimento ? 'vence em ' + r.vencimento.split('-').reverse().join('/') : 'sem vencimento');
    document.getElementById('plano-aviso').textContent = partes.join(' · ');
    const situacao = document.getElementById('plano-situacao');
    situacao.replaceChildren(
      !r.ativa ? tag('Cobrança desativada', true)
        : r.situacao.estado === 'suspensa' ? tag('Suspenso: só consulta', false)
        : r.situacao.estado === 'tolerancia' ? tag('Atrasado há ' + r.situacao.diasAtraso + ' dia(s)', false)
        : tag('Em dia', true)
    );

    const grade = document.getElementById('plano-uso');
    grade.replaceChildren();
    [['usuarios', 'Usuários'], ['colaboradores', 'Colaboradores'], ['veiculos', 'Veículos'], ['alojamentos', 'Alojamentos']].forEach(([chave, rotulo]) => {
      const limite = r.plano ? r.plano.limites[chave] : null;
      const usado = r.uso[chave] || 0;
      const card = el('div', 'bloco plano-card');
      card.append(el('span', 'mini-rotulo', rotulo));
      const valor = el('strong', 'mini-valor', String(usado));
      valor.appendChild(el('span', 'plano-de', limite === null || limite === undefined ? ' · sem limite' : ' de ' + limite));
      card.appendChild(valor);
      if (limite) {
        const pct = Math.min(100, Math.round((usado / limite) * 100));
        const trilho = el('div', 'plano-trilho');
        const barra = el('div', 'plano-barra' + (pct >= 100 ? ' cheio' : pct >= 80 ? ' alerta' : ''));
        barra.style.width = pct + '%';
        trilho.appendChild(barra);
        card.append(trilho, el('span', 'campo-dica', pct + '% do limite'));
      }
      grade.appendChild(card);
    });

    const recursos = document.getElementById('plano-recursos');
    recursos.replaceChildren();
    [['Assistente de IA', !r.plano || r.plano.ia], ['Alertas por Telegram', !r.plano || r.plano.telegram]].forEach(([nome, incluso]) => {
      const tr = el('tr');
      const td = el('td');
      td.appendChild(tag(incluso ? 'Incluído' : 'Não incluído', incluso));
      tr.append(el('td', '', nome), td);
      recursos.appendChild(tr);
    });
  }

  async carregarSeguranca() {
    const resposta = await chamarApi('/api/configuracoes/seguranca');
    if (!resposta.ok) return;
    const { seguranca, opcoesInatividade } = resposta.dados;
    const seletor = document.getElementById('seg-inatividade');
    seletor.replaceChildren();
    opcoesInatividade.forEach((min) => {
      const o = document.createElement('option');
      o.value = String(min);
      o.textContent = min < 60 ? min + ' minutos' : min / 60 === 1 ? '1 hora' : min / 60 + ' horas';
      seletor.appendChild(o);
    });
    seletor.value = String(seguranca.sessaoInatividadeMin);
    document.getElementById('seg-senha-minimo').value = seguranca.senhaMinimo;
    document.getElementById('seg-numero').checked = seguranca.senhaExigeNumero;
    document.getElementById('seg-simbolo').checked = seguranca.senhaExigeSimbolo;
    this.carregarSessoes();
  }

  async salvarSeguranca(evento) {
    evento.preventDefault();
    const resposta = await chamarApi('/api/configuracoes/seguranca', {
      metodo: 'PUT',
      corpo: {
        sessaoInatividadeMin: Number(document.getElementById('seg-inatividade').value),
        senhaMinimo: Number(document.getElementById('seg-senha-minimo').value),
        senhaExigeNumero: document.getElementById('seg-numero').checked,
        senhaExigeSimbolo: document.getElementById('seg-simbolo').checked
      }
    });
    this.mostrarToast(resposta.ok ? resposta.dados.mensagem : resposta.dados.erro || 'Erro ao salvar.', resposta.ok ? 'ok' : 'erro');
  }

  async carregarSessoes() {
    const resposta = await chamarApi('/api/configuracoes/sessoes');
    if (!resposta.ok) return;
    const formatar = (ms) => (ms ? new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
    this.tabelaSessoes.replaceChildren();
    resposta.dados.sessoes.forEach((sessao) => {
      const tr = document.createElement('tr');
      const nome = document.createElement('td');
      nome.textContent = sessao.nome + (sessao.atual ? ' (esta sessão)' : '');
      const aparelho = document.createElement('td');
      aparelho.textContent = sessao.aparelho;
      const entrou = document.createElement('td');
      entrou.textContent = formatar(sessao.entrouEm);
      const ultima = document.createElement('td');
      ultima.textContent = formatar(sessao.ultimaAtividade);
      tr.append(nome, aparelho, entrou, ultima);
      this.tabelaSessoes.appendChild(tr);
    });
  }

  async encerrarSessoes() {
    if (!window.confirm('Encerrar todas as outras sessões abertas da empresa?')) return;
    const resposta = await chamarApi('/api/configuracoes/sessoes/encerrar', { metodo: 'POST' });
    this.mostrarToast(resposta.ok ? resposta.dados.mensagem : resposta.dados.erro || 'Erro ao encerrar.', resposta.ok ? 'ok' : 'erro');
    this.carregarSessoes();
  }

  async cadastrarUsuario(evento) {
    evento.preventDefault();
    const resposta = await chamarApi('/api/configuracoes/usuarios', {
      metodo: 'POST',
      corpo: {
        nome: this.novoNome.value,
        email: this.novoEmail.value,
        perfil: this.novoPerfil.value
      }
    });

    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Erro ao convidar usuário.', 'erro');
      return;
    }

    this.formNovoUsuario.reset();
    this.formNovoUsuario.hidden = true;
    this.mostrarToast(resposta.dados.mensagem, 'ok');
    // Sem e-mail configurado, o link aparece para o admin copiar e enviar.
    if (resposta.dados.link && !resposta.dados.emailEnviado) {
      window.prompt('Copie o link do convite e envie à pessoa:', resposta.dados.link);
    }
    this.carregarDados();
  }

  desenharConvites(convites) {
    this.blocoConvites.hidden = convites.length === 0;
    this.tabelaConvites.replaceChildren();
    convites.forEach((convite) => {
      const tr = document.createElement('tr');
      const tdEmail = document.createElement('td');
      tdEmail.textContent = convite.email;
      const tdPerfil = document.createElement('td');
      tdPerfil.textContent = convite.perfil === 'admin' ? 'Admin' : 'Operador';
      const tdValidade = document.createElement('td');
      tdValidade.textContent = new Date(convite.expira_em).toLocaleDateString('pt-BR');
      const tdAcoes = document.createElement('td');
      const cancelar = document.createElement('button');
      cancelar.type = 'button';
      cancelar.className = 'btn-secundario btn-pequeno';
      cancelar.textContent = 'Cancelar';
      cancelar.addEventListener('click', async () => {
        const r = await chamarApi('/api/configuracoes/convites/' + convite.id, { metodo: 'DELETE' });
        this.mostrarToast(r.ok ? 'Convite cancelado.' : r.dados.erro || 'Erro ao cancelar.', r.ok ? 'ok' : 'erro');
        this.carregarDados();
      });
      tdAcoes.appendChild(cancelar);
      tr.append(tdEmail, tdPerfil, tdValidade, tdAcoes);
      this.tabelaConvites.appendChild(tr);
    });
  }

  async salvarMinhaConta(evento) {
    evento.preventDefault();
    const resposta = await chamarApi('/api/configuracoes/minha-conta', {
      metodo: 'PUT',
      corpo: {
        nome: this.contaNome.value,
        telegram_chat_id: this.contaTelefone.value
      }
    });

    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Erro ao atualizar dados.', 'erro');
      return;
    }

    const novoNome = resposta.dados.usuario.nome;
    this.perfilNome.textContent = novoNome;
    this.usuarioIniciais.textContent = this.pegarIniciais(novoNome);
    this.contaTituloPrevia.textContent = novoNome;
    this.contaAvatarPrevia.textContent = this.pegarIniciais(novoNome);
    this.mostrarToast(resposta.dados.mensagem, 'ok');
    this.carregarDados();
  }

  async salvarMinhaSenha(evento) {
    evento.preventDefault();
    if (this.senhaNova.value !== this.senhaConfirmar.value) {
      this.mostrarToast('A confirmação da nova senha não confere.', 'erro');
      return;
    }

    const resposta = await chamarApi('/api/configuracoes/minha-senha', {
      metodo: 'PUT',
      corpo: {
        senhaAtual: this.senhaAtual.value,
        novaSenha: this.senhaNova.value
      }
    });

    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Erro ao alterar a senha.', 'erro');
      return;
    }

    this.formMinhaSenha.reset();
    this.senhaAtual.type = 'password';
    this.senhaNova.type = 'password';
    this.senhaConfirmar.type = 'password';
    this.mostrarToast(resposta.dados.mensagem, 'ok');
    this.carregarDados();
  }

  pegarIniciais(nome) {
    const texto = (nome || '').trim();
    if (texto === '') return '--';
    const partes = texto.split(' ');
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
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

  mostrarAvisoTopo(texto) {
    this.avisoTela.textContent = texto;
    this.avisoTela.hidden = false;
    setTimeout(() => {
      this.avisoTela.hidden = true;
    }, 2600);
  }

  abrirAbaConfig(alvo) {
    if (alvo === 'auditoria') {
      this.ctx.ir('auditoria');
      return;
    }
    // Aceita somente os nomes das abas que existem na tela (ignora qualquer valor estranho no #hash da URL).
    const abasValidas = Object.keys(this.paineis);
    if (!abasValidas.includes(alvo)) alvo = this.somenteConta ? 'conta' : 'regras';

    this.botoesNav.forEach((botao) => {
      const ativa = botao.dataset.aba === alvo;
      botao.classList.toggle('ativa', ativa);
      if (ativa) {
        botao.setAttribute('aria-current', 'true');
        // em tela estreita a faixa de abas rola pro lado; isso traz a aba aberta pra parte visível
        botao.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        botao.removeAttribute('aria-current');
      }
    });

    Object.keys(this.paineis).forEach((chave) => {
      this.paineis[chave].hidden = chave !== alvo;
    });

    document.dispatchEvent(new CustomEvent('dispatch:config-aba', { detail: alvo }));
  }

  atualizarEstadoParametros() {
    const alterados =
      this.parametrosSalvos !== null &&
      this.parametrosSalvos !== JSON.stringify(this.lerFormularioParametros());
    this.seloAlterado.hidden = !alterados;

    [this.formRegras, this.formAlertas].forEach((formulario) => {
      formulario.querySelector('button[type="submit"]').disabled =
        !alterados || formulario.getAttribute('aria-busy') === 'true';
    });

    return alterados;
  }

  lerFormularioParametros() {
    return {
      nomeEmpresa: this.cfgEmpresa.value,
      cidadeBase: this.cfgCidade.value,
      documentoEmpresa: this.cfgDocumento.value,
      diasAvisoVencimento: this.cfgDiasVencimento.value,
      horasAlertaRetorno: this.cfgHorasRetorno.value,
      kmConfirmacaoViagem: this.cfgKmConfirmacao.value,
      diasAlertaPendencia: this.cfgDiasPendencia.value,
      lotacaoAlertaPct: this.cfgLotacaoPct.value,
      bloquearDocVencido: this.cfgBloquearDoc.checked,
      avisarSeguroVencido: this.cfgAvisarSeguro.checked,
      telegramCriticos: this.cfgTelegram.checked,
      telegramTipos: this.cfgTelegramTipos.filter((campo) => campo.checked).map((campo) => campo.value),
      telegramPrefixo: this.cfgTelegramPrefixo.value,
      telegramRedigirIa: this.cfgTelegramIa.checked
    };
  }

  preencherParametros(parametros) {
    this.nomeEmpresaMenu.textContent = parametros.nomeEmpresa;
    this.cfgEmpresa.value = parametros.nomeEmpresa || '';
    this.cfgCidade.value = parametros.cidadeBase || '';
    this.cfgDocumento.value = parametros.documentoEmpresa || '';
    this.cfgDiasVencimento.value = parametros.diasAvisoVencimento;
    this.cfgHorasRetorno.value = parametros.horasAlertaRetorno;
    this.cfgKmConfirmacao.value = parametros.kmConfirmacaoViagem;
    this.cfgDiasPendencia.value = parametros.diasAlertaPendencia;
    this.cfgMaxLeitos.value = parametros.maxLeitosQuarto;
    this.cfgAreaCama.value = parametros.areaMinimaCama;
    this.cfgAreaBeliche.value = parametros.areaMinimaBeliche;
    this.cfgLotacaoPct.value = parametros.lotacaoAlertaPct;
    this.cfgBloquearDoc.checked = Boolean(parametros.bloquearDocVencido);
    this.cfgAvisarSeguro.checked = Boolean(parametros.avisarSeguroVencido);
    this.cfgTelegram.checked = Boolean(parametros.telegramCriticos);
    const tipos = Array.isArray(parametros.telegramTipos) ? parametros.telegramTipos : [];
    this.cfgTelegramTipos.forEach((campo) => {
      campo.checked = tipos.includes(campo.value);
    });
    this.cfgTelegramPrefixo.value = parametros.telegramPrefixo || '';
    this.cfgTelegramIa.checked = parametros.telegramRedigirIa !== false;

    this.parametrosSalvos = JSON.stringify(this.lerFormularioParametros());
    this.atualizarEstadoParametros();
  }

  async salvarParametros(evento) {
    evento.preventDefault();
    const resposta = await chamarApi('/api/configuracoes/parametros', {
      metodo: 'PUT',
      corpo: this.lerFormularioParametros()
    });
    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Erro ao salvar configurações.', 'erro');
      return;
    }

    this.preencherParametros(resposta.dados.parametros);
    this.mostrarToast(resposta.dados.mensagem, 'ok');
    this.carregarDados();
  }

  atualizarResumoUsuarios(lista) {
    let ativos = 0;
    let admins = 0;
    let operadores = 0;
    let inativos = 0;

    lista.forEach((usuario) => {
      if (usuario.ativo === 1) {
        ativos++;
        if (usuario.perfil === 'admin') admins++;
        else operadores++;
      } else {
        inativos++;
      }
    });

    this.contAtivos.textContent = ativos;
    this.contAdmins.textContent = admins;
    this.contOperadores.textContent = operadores;
    this.contInativos.textContent = inativos;
  }

  desenharUsuarios() {
    this.tabelaUsuarios.innerHTML = '';
    const termo = this.buscaUsuario.value.trim().toLowerCase();
    const filtrados = this.todosUsuarios.filter((usuario) => {
      if (termo === '') return true;
      return (
        usuario.nome.toLowerCase().indexOf(termo) !== -1 ||
        usuario.login.toLowerCase().indexOf(termo) !== -1
      );
    });

    if (filtrados.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.className = 'texto-vazio';
      td.textContent = 'Nenhum usuário encontrado.';
      tr.appendChild(td);
      this.tabelaUsuarios.appendChild(tr);
      return;
    }

    filtrados.forEach((usuario) => {
      const tr = document.createElement('tr');
      const ehEu = usuario.id === this.meuId;

      const tdPessoa = document.createElement('td');
      const spanNome = document.createElement('span');
      spanNome.className = 'pessoa-nome';
      spanNome.textContent = usuario.nome + (ehEu ? ' (você)' : '');
      const spanLogin = document.createElement('span');
      spanLogin.className = 'pessoa-cargo';
      spanLogin.textContent = usuario.email ? usuario.email : '@' + usuario.login;
      tdPessoa.appendChild(spanNome);
      tdPessoa.appendChild(spanLogin);

      const tdTel = document.createElement('td');
      tdTel.textContent = usuario.telegram_chat_id || '—';

      const tdPerfil = document.createElement('td');
      const badge = document.createElement('span');
      badge.className =
        'perfil-badge ' + (usuario.perfil === 'admin' ? 'perfil-admin' : 'perfil-operador');
      badge.textContent = usuario.perfil === 'admin' ? 'Admin' : 'Operador';
      tdPerfil.appendChild(badge);

      const tdStatus = document.createElement('td');
      const tag = document.createElement('span');
      tag.className =
        usuario.ativo === 1 ? 'status-tag status-ativo' : 'status-tag status-concluido';
      const ponto = document.createElement('span');
      ponto.className = 'status-ponto';
      tag.appendChild(ponto);
      tag.appendChild(document.createTextNode(usuario.ativo === 1 ? 'Ativo' : 'Inativo'));
      tdStatus.appendChild(tag);

      const tdAcoes = document.createElement('td');
      const box = document.createElement('div');
      box.className = 'acoes-linha';

      const btnSenha = document.createElement('button');
      btnSenha.type = 'button';
      btnSenha.className = 'btn-secundario btn-pequeno';
      btnSenha.textContent = 'Nova senha';
      btnSenha.addEventListener('click', () => {
        this.usuarioRedefinindoId = usuario.id;
        this.redefinirRotulo.textContent = 'Nova senha para @' + usuario.login + ':';
        this.redefinirInput.value = '';
        this.caixaRedefinir.hidden = false;
        this.redefinirInput.focus();
      });
      box.appendChild(btnSenha);

      // Liga a conta Google que pode entrar como este usuário. Deixar vazio remove o acesso pelo Google.
      const btnGoogle = document.createElement('button');
      btnGoogle.type = 'button';
      btnGoogle.className = 'btn-secundario btn-pequeno';
      btnGoogle.textContent = usuario.email ? 'Google ligado' : 'Ligar Google';
      btnGoogle.title = usuario.email
        ? 'Entra com a conta Google ' + usuario.email
        : 'Liberar login com Google para este usuário';
      btnGoogle.addEventListener('click', async () => {
        const email = await window.pedirTexto(
          'Login com Google de @' + usuario.login,
          'E-mail da conta Google (deixe vazio para remover)',
          { obrigatorio: false, confirmar: 'Salvar' }
        );
        if (email === null) return;
        const resposta = await chamarApi('/api/configuracoes/usuarios/' + usuario.id + '/email', {
          metodo: 'PUT',
          corpo: { email: email }
        });
        if (!resposta.ok) {
          this.mostrarToast(resposta.dados.erro || 'Erro ao salvar o e-mail.', 'erro');
          return;
        }
        this.mostrarToast(resposta.dados.mensagem, 'ok');
        this.carregarDados();
      });
      box.appendChild(btnGoogle);

      // O próprio usuário logado não pode tirar o próprio acesso admin nem se desativar por engano.
      if (!ehEu) {
        const btnPerfil = document.createElement('button');
        btnPerfil.type = 'button';
        btnPerfil.className = 'btn-secundario btn-pequeno';
        const outroPerfil = usuario.perfil === 'admin' ? 'operador' : 'admin';
        btnPerfil.textContent = usuario.perfil === 'admin' ? 'Tornar operador' : 'Tornar admin';
        btnPerfil.addEventListener('click', async () => {
          const resposta = await chamarApi(
            '/api/configuracoes/usuarios/' + usuario.id + '/perfil',
            {
              metodo: 'PUT',
              corpo: { perfil: outroPerfil }
            }
          );
          if (!resposta.ok) {
            this.mostrarToast(resposta.dados.erro || 'Erro ao alterar perfil.', 'erro');
            return;
          }
          this.mostrarToast(resposta.dados.mensagem, 'ok');
          this.carregarDados();
        });
        box.appendChild(btnPerfil);

        const btnAtivo = document.createElement('button');
        btnAtivo.type = 'button';
        btnAtivo.className = 'btn-secundario btn-pequeno';
        btnAtivo.textContent = usuario.ativo === 1 ? 'Desativar' : 'Reativar';
        btnAtivo.addEventListener('click', async () => {
          const resposta = await chamarApi('/api/configuracoes/usuarios/' + usuario.id + '/ativo', {
            metodo: 'PUT',
            corpo: { ativo: usuario.ativo === 1 ? 0 : 1 }
          });
          if (!resposta.ok) {
            this.mostrarToast(resposta.dados.erro || 'Erro ao alterar acesso.', 'erro');
            return;
          }
          this.mostrarToast(resposta.dados.mensagem, 'ok');
          this.carregarDados();
        });
        box.appendChild(btnAtivo);
      }

      tdAcoes.appendChild(box);
      tr.appendChild(tdPessoa);
      tr.appendChild(tdTel);
      tr.appendChild(tdPerfil);
      tr.appendChild(tdStatus);
      tr.appendChild(tdAcoes);
      this.tabelaUsuarios.appendChild(tr);
    });
  }

  desenharAmbiente(ambiente) {
    if (ambiente.telegramAtivo) {
      this.badgeTelegram.className = 'status-tag status-ativo';
      this.badgeTelegram.innerHTML = '<span class="status-ponto"></span>Bot ativo';
    } else {
      this.badgeTelegram.className = 'status-tag status-uso';
      this.badgeTelegram.innerHTML = '<span class="status-ponto"></span>Modo terminal';
    }

    const origem = ambiente.telegramOrigem;
    this.tgToken.value = '';
    this.tgToken.placeholder = origem ? 'Token salvo — preencha só para trocar' : 'Cole o token do @BotFather';
    this.tgTokenDica.textContent =
      origem === 'painel'
        ? 'Token salvo por esta tela.'
        : origem === 'env'
          ? 'Usando o token do arquivo .env do servidor. Salvar um novo aqui passa a valer no lugar dele.'
          : 'Sem token: os alertas aparecem só no terminal do servidor.';
    this.botaoRemoverToken.hidden = origem !== 'painel';
    this.tgChat.value = ambiente.telegramChatPadrao || '';
  }

  async salvarTelegram(evento) {
    evento.preventDefault();
    const corpo = { chatId: this.tgChat.value };
    if (this.tgToken.value.trim() !== '') corpo.token = this.tgToken.value;
    const resposta = await chamarApi('/api/configuracoes/telegram', { metodo: 'PUT', corpo: corpo });
    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Erro ao salvar o Telegram.', 'erro');
      return;
    }
    this.mostrarToast(resposta.dados.mensagem, 'ok');
    this.desenharAmbiente(resposta.dados.ambiente);
  }

  async removerTokenTelegram() {
    if (!(await window.confirmar('Remover o token salvo por esta tela? Os alertas voltam ao token do .env, se houver.', { titulo: 'Remover token', confirmar: 'Remover' }))) return;
    const resposta = await chamarApi('/api/configuracoes/telegram', {
      metodo: 'PUT',
      corpo: { removerToken: true }
    });
    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Erro ao remover o token.', 'erro');
      return;
    }
    this.mostrarToast('Token removido.', 'ok');
    this.desenharAmbiente(resposta.dados.ambiente);
  }

  // Operador só vê "Minha conta": esconde o resto da tela e carrega apenas os dados dele.
  modoOperador() {
    document.querySelectorAll('[data-admin]').forEach((elemento) => {
      elemento.remove();
    });
    this.botoesNav = document.querySelectorAll('.config-nav-item');
    Object.keys(this.paineis).forEach((chave) => {
      if (chave !== 'conta' && chave !== 'personalizacao') delete this.paineis[chave];
    });
    this.somenteConta = true;
  }


  async carregarDados() {
    try {
      const sessao = await this.ctx.sessao();
      if (!sessao.ok) {
        window.location.href = 'login';
        return;
      }

      const usuario = sessao.dados.usuario;
      // Operador só enxerga "Minha conta"; o resto da tela é do administrador.
      if (usuario.perfil !== 'admin') this.modoOperador();

      this.meuId = usuario.id;
      this.meuLogin = usuario.login;
      this.perfilNome.textContent = usuario.nome;
      this.perfilTipo.textContent = usuario.perfil;
      this.usuarioIniciais.textContent = this.pegarIniciais(usuario.nome);

      const ehAdmin = usuario.perfil === 'admin';
      const resposta = await chamarApi(ehAdmin ? '/api/configuracoes' : '/api/configuracoes/minha-conta');
      if (!resposta.ok) {
        this.mostrarToast(resposta.dados.erro || 'Erro ao carregar configurações.', 'erro');
        return;
      }

      if (ehAdmin) {
        this.preencherParametros(resposta.dados.parametros);
        this.desenharAmbiente(resposta.dados.ambiente);
        this.todosUsuarios = resposta.dados.usuarios || [];
        this.atualizarResumoUsuarios(this.todosUsuarios);
        this.desenharUsuarios();
        this.desenharConvites(resposta.dados.convites || []);
        this.carregarSeguranca();
        this.carregarPlano();
      }

      const eu = resposta.dados.meuUsuario;
      this.contaNome.value = eu.nome;
      this.contaTelefone.value = eu.telegram_chat_id || '';
      this.contaTituloPrevia.textContent = eu.nome;
      this.contaLoginPrevia.textContent =
        '@' + eu.login + ' · Perfil ' + (eu.perfil === 'admin' ? 'administrador' : 'operador');
      this.contaAvatarPrevia.textContent = this.pegarIniciais(eu.nome);
      this.ctx.sessao().then((s) => { this.fotoRemover.hidden = !(s && s.ok && s.dados.foto); }).catch(() => {});

      this.abrirAbaConfig(window.location.hash.slice(1));
    } catch (erro) {
      this.marcarSaudeIndisponivel('Sem conexão com o servidor');
      this.mostrarToast('Sem conexão com o servidor.', 'erro');
    }
  }
}
