// Tela de configurações (somente admin): parâmetros da operação, alertas/Telegram, contas de usuários, backup do banco, auditoria e dados da própria conta.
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
      banco: document.getElementById('painel-banco'),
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
    this.novoLogin = document.getElementById('novo-login');
    this.novoTelefone = document.getElementById('novo-telefone');
    this.novoPerfil = document.getElementById('novo-perfil');
    this.novoSenha = document.getElementById('novo-senha');

    this.caixaRedefinir = document.getElementById('caixa-redefinir');
    this.redefinirRotulo = document.getElementById('redefinir-rotulo');
    this.redefinirInput = document.getElementById('redefinir-input');
    this.redefinirSalvar = document.getElementById('redefinir-salvar');
    this.redefinirCancelar = document.getElementById('redefinir-cancelar');

    this.linkBackup = document.getElementById('link-backup');
    this.dbTamanho = document.getElementById('db-tamanho');
    this.dbTabelas = document.getElementById('db-tabelas');
    this.dbPessoas = document.getElementById('db-pessoas');
    this.dbLogs = document.getElementById('db-logs');
    this.botaoVerificarLog = document.getElementById('botao-verificar-log');
    this.caixaIntegridade = document.getElementById('caixa-integridade');
    this.integridadeTitulo = document.getElementById('integridade-titulo');
    this.integridadeMotivo = document.getElementById('integridade-motivo');
    this.tabelaLogsRecentes = document.getElementById('tabela-logs-recentes');

    this.formMinhaConta = document.getElementById('form-minha-conta');
    this.contaAvatarPrevia = document.getElementById('conta-avatar-previa');
    this.contaTituloPrevia = document.getElementById('conta-titulo-previa');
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

    this.linkBackup.href = baseApi + '/api/configuracoes/backup';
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
    this.botaoVerificarLog.addEventListener('click', this.verificarIntegridade.bind(this));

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

  async cadastrarUsuario(evento) {
    evento.preventDefault();
    const resposta = await chamarApi('/api/configuracoes/usuarios', {
      metodo: 'POST',
      corpo: {
        nome: this.novoNome.value,
        login: this.novoLogin.value,
        telegram_chat_id: this.novoTelefone.value,
        perfil: this.novoPerfil.value,
        senha: this.novoSenha.value
      }
    });

    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Erro ao cadastrar usuário.', 'erro');
      return;
    }

    this.formNovoUsuario.reset();
    this.formNovoUsuario.hidden = true;
    this.mostrarToast(resposta.dados.mensagem, 'ok');
    this.carregarDados();
  }

  async verificarIntegridade() {
    const resposta = await chamarApi('/api/configuracoes/verificar-log');
    if (!resposta.ok) {
      this.mostrarToast('Não foi possível verificar o log.', 'erro');
      return;
    }
    this.desenharBanco(resposta.dados.banco);
    this.mostrarToast('Verificação de integridade concluída.', 'ok');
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
      spanLogin.textContent = '@' + usuario.login + (usuario.email ? ' · Google: ' + usuario.email : '');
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

  desenharBanco(banco) {
    this.dbTamanho.textContent = banco.tamanhoKb + ' KB';
    this.dbTabelas.textContent = banco.totalTabelas;
    this.dbPessoas.textContent = banco.contagens.colaboradores;
    this.dbLogs.textContent = banco.contagens.logs;

    const integridade = banco.integridade;
    if (integridade.integro) {
      this.caixaIntegridade.className = 'integridade-status integridade-ok';
      this.integridadeTitulo.textContent =
        'Cadeia íntegra (' + integridade.totalLinhas + ' registros verificados)';
      this.integridadeMotivo.textContent = integridade.motivo;
    } else {
      this.caixaIntegridade.className = 'integridade-status integridade-erro';
      this.integridadeTitulo.textContent =
        'Adulteração detectada na linha #' + integridade.linhaComProblema;
      this.integridadeMotivo.textContent = integridade.motivo;
    }

    this.tabelaLogsRecentes.innerHTML = '';
    const logs = banco.ultimosLogs || [];
    if (logs.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.className = 'texto-vazio';
      td.textContent = 'Nenhuma alteração registrada ainda no log.';
      tr.appendChild(td);
      this.tabelaLogsRecentes.appendChild(tr);
      return;
    }

    logs.forEach((registro) => {
      const tr = document.createElement('tr');
      const tdId = document.createElement('td');
      tdId.className = 'celula-horario';
      tdId.textContent = '#' + registro.id;

      const tdQuando = document.createElement('td');
      tdQuando.className = 'celula-horario';
      tdQuando.textContent = registro.quando.slice(0, 16);

      const tdAutor = document.createElement('td');
      tdAutor.textContent = '@' + registro.autor;

      const tdResumo = document.createElement('td');
      tdResumo.textContent = registro.resumo;

      tr.appendChild(tdId);
      tr.appendChild(tdQuando);
      tr.appendChild(tdAutor);
      tr.appendChild(tdResumo);
      this.tabelaLogsRecentes.appendChild(tr);
    });
  }

  // Mostra o estado do Telegram sem nunca receber o token: o servidor só diz se existe e de onde veio.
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
        if (resposta.dados.banco) {
          this.desenharBanco(resposta.dados.banco);
        }
      }

      const eu = resposta.dados.meuUsuario;
      this.contaNome.value = eu.nome;
      this.contaTelefone.value = eu.telegram_chat_id || '';
      this.contaTituloPrevia.textContent = eu.nome;
      this.contaLoginPrevia.textContent =
        '@' + eu.login + ' · Perfil ' + (eu.perfil === 'admin' ? 'administrador' : 'operador');
      this.contaAvatarPrevia.textContent = this.pegarIniciais(eu.nome);

      this.abrirAbaConfig(window.location.hash.slice(1));
    } catch (erro) {
      this.marcarSaudeIndisponivel('Sem conexão com o servidor');
      this.mostrarToast('Sem conexão com o servidor.', 'erro');
    }
  }
}
