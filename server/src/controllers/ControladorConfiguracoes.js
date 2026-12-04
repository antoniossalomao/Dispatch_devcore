const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../db/conexao');
const plataformaDb = require('../db/plataforma');
const contexto = require('../db/contexto');
const plataforma = require('../services/Plataforma');
const auditoria = require('../services/Auditoria');
const configuracao = require('../services/Configuracao');
const cobranca = require('../services/Cobranca');
const sessionStore = require('../services/SessionStore');
const telegram = require('../services/Telegram');
const validador = require('../regras/validacao');
// Carregar o serviço garante a coluna usuario.email em bancos criados antes do login com Google.
const loginGoogle = require('../services/LoginGoogle');

// Reúne as configurações da empresa, gerenciamento de usuários, teste do Telegram e cópia de segurança do banco.
class ControladorConfiguracoes {
  consultar(req, res) {
    const usuarios = db
      .prepare(
        'SELECT id, nome, login, perfil, telegram_chat_id, email, ativo FROM usuario ORDER BY ativo DESC, id ASC'
      )
      .all();
    const meuUsuario = db
      .prepare('SELECT id, nome, login, perfil, telegram_chat_id FROM usuario WHERE id = ?')
      .get(req.session.usuario.id);

    res.json({
      parametros: configuracao.lerConfig(),
      meuUsuario: meuUsuario,
      usuarios: usuarios,
      convites: this.listarConvites(),
      ambiente: {
        iaConfigurada: Boolean(process.env.GROQ_API_KEY),
        googleConfigurado: loginGoogle.configuracao().ativo,
        telegramAtivo: telegram.configurado(),
        telegramModo: telegram.configurado() ? 'Bot conectado' : 'Simulação no terminal',
        // Nunca devolve o token: só diz se existe e de onde veio ('painel' ou 'env').
        telegramOrigem: telegram.origemToken(),
        telegramChatPadrao: telegram.chatPadrao()
      }
    });
  }

  // Dados da própria conta: qualquer usuário logado (admin ou operador) pode ler e editar.
  consultarMinhaConta(req, res) {
    const meuUsuario = db
      .prepare('SELECT id, nome, login, perfil, telegram_chat_id FROM usuario WHERE id = ?')
      .get(req.session.usuario.id);
    res.json({ meuUsuario: meuUsuario });
  }

  // Token e chat padrão do bot, salvos pela tela. Só administrador. O token não volta na resposta.
  salvarTelegram(req, res) {
    const dados = req.body || {};
    const alteracao = {};

    if (dados.removerToken === true) {
      alteracao.token = '';
    } else if (typeof dados.token === 'string' && dados.token.trim() !== '') {
      const token = dados.token.trim();
      if (!/^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(token)) {
        return res.status(400).json({
          erro: 'Token inválido. Copie o token inteiro que o @BotFather enviou (formato 123456:ABC...).'
        });
      }
      alteracao.token = token;
    }

    if (typeof dados.chatId === 'string') {
      const erroChat = validador.validarTelegramChatId(dados.chatId);
      if (erroChat) return res.status(400).json({ erro: erroChat });
      alteracao.chatId = dados.chatId.trim();
    }

    const antes = { tokenSalvo: telegram.origemToken() === 'painel', chatPadrao: telegram.lerSalvo().chatId };
    telegram.salvar(alteracao);
    const depois = { tokenSalvo: telegram.origemToken() === 'painel', chatPadrao: telegram.lerSalvo().chatId };

    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: 'alterou',
      tabela: 'configuracoes',
      registroId: 1,
      resumo: 'Atualizou a integração com o Telegram (o token não é registrado)',
      antes: antes,
      depois: depois
    });

    res.json({
      mensagem: 'Telegram atualizado.',
      ambiente: {
        telegramAtivo: telegram.configurado(),
        telegramOrigem: telegram.origemToken(),
        telegramChatPadrao: telegram.chatPadrao()
      }
    });
  }

  salvarParametros(req, res) {
    const dados = req.body || {};
    const antes = configuracao.lerConfig();
    const nomeEmpresa = String(dados.nomeEmpresa || '').trim();
    const cidadeBase = String(dados.cidadeBase || '').trim();
    const documentoEmpresa = String(dados.documentoEmpresa || '').trim();
    const diasAviso = Number(dados.diasAvisoVencimento);
    const horasRetorno = Number(dados.horasAlertaRetorno);
    const kmConfirmacao = Number(dados.kmConfirmacaoViagem);
    const diasPendencia = Number(dados.diasAlertaPendencia);
    const lotacaoPct = Number(dados.lotacaoAlertaPct);

    if (nomeEmpresa === '') {
      return res.status(400).json({ erro: 'Informe o nome da empresa ou operação.' });
    }
    const erroTexto =
      validador.textoDentroDoLimite(nomeEmpresa, 120, 'O nome da empresa') ||
      validador.textoDentroDoLimite(cidadeBase, 100, 'A base operacional') ||
      validador.textoDentroDoLimite(documentoEmpresa, 40, 'O CNPJ / identificador');
    if (erroTexto) {
      return res.status(400).json({ erro: erroTexto });
    }
    if (!Number.isFinite(diasAviso) || diasAviso < 1 || diasAviso > 180) {
      return res.status(400).json({
        erro: 'A antecedência de vencimento deve ficar entre 1 e 180 dias.'
      });
    }
    if (!Number.isFinite(horasRetorno) || horasRetorno < 1 || horasRetorno > 168) {
      return res.status(400).json({
        erro: 'O limite de retorno do veículo deve ficar entre 1 e 168 horas.'
      });
    }
    if (!Number.isFinite(kmConfirmacao) || kmConfirmacao < 50 || kmConfirmacao > 100000) {
      return res.status(400).json({
        erro: 'O limite de km para confirmação deve ficar entre 50 e 100.000 km.'
      });
    }
    if (!Number.isFinite(diasPendencia) || diasPendencia < 1 || diasPendencia > 90) {
      return res.status(400).json({
        erro: 'O prazo de pendências deve ficar entre 1 e 90 dias.'
      });
    }
    if (!Number.isFinite(lotacaoPct) || lotacaoPct < 50 || lotacaoPct > 100) {
      return res.status(400).json({
        erro: 'O percentual de alerta de lotação deve ficar entre 50% e 100%.'
      });
    }

    const tiposValidos = configuracao.tiposTelegram;
    const tipos = Array.isArray(dados.telegramTipos)
      ? Array.from(new Set(dados.telegramTipos.filter((tipo) => tiposValidos.includes(tipo))))
      : tiposValidos.slice();
    const prefixo = String(dados.telegramPrefixo || '').trim();
    const erroPrefixo = validador.textoDentroDoLimite(prefixo, 40, 'O prefixo das mensagens');
    if (erroPrefixo) {
      return res.status(400).json({ erro: erroPrefixo });
    }

    const novo = {
      nomeEmpresa: nomeEmpresa,
      cidadeBase: cidadeBase,
      documentoEmpresa: documentoEmpresa,
      diasAvisoVencimento: diasAviso,
      horasAlertaRetorno: horasRetorno,
      kmConfirmacaoViagem: kmConfirmacao,
      diasAlertaPendencia: diasPendencia,
      // Os limites da NR-24 não entram aqui: são fixos (ver services/Configuracao.js).
      lotacaoAlertaPct: lotacaoPct,
      bloquearDocVencido: Boolean(dados.bloquearDocVencido),
      avisarSeguroVencido: Boolean(dados.avisarSeguroVencido),
      telegramCriticos: Boolean(dados.telegramCriticos),
      telegramTipos: tipos,
      telegramPrefixo: prefixo,
      telegramRedigirIa: dados.telegramRedigirIa !== false,
      // Segurança tem tela e rota próprias; aqui só preserva o que já estava salvo.
      sessaoInatividadeMin: antes.sessaoInatividadeMin,
      senhaMinimo: antes.senhaMinimo,
      senhaExigeNumero: antes.senhaExigeNumero,
      senhaExigeSimbolo: antes.senhaExigeSimbolo
    };

    configuracao.salvarConfig(novo);
    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: 'alterou',
      tabela: 'configuracoes',
      registroId: 1,
      resumo: 'Atualizou parâmetros operacionais do sistema',
      antes: antes,
      depois: novo
    });

    res.json({
      mensagem: 'Configurações salvas.',
      parametros: configuracao.lerConfig()
    });
  }

  // Plano da empresa, uso atual e vencimento (com a cobrança desligada só informa que o uso é livre).
  consultarPlano(req, res) {
    res.json(cobranca.resumo(plataforma.empresaPorId(contexto.atual().id)));
  }

  // ---------- segurança da empresa ----------
  consultarSeguranca(req, res) {
    const c = configuracao.lerConfig();
    res.json({
      seguranca: {
        sessaoInatividadeMin: c.sessaoInatividadeMin,
        senhaMinimo: c.senhaMinimo,
        senhaExigeNumero: Boolean(c.senhaExigeNumero),
        senhaExigeSimbolo: Boolean(c.senhaExigeSimbolo)
      },
      opcoesInatividade: configuracao.opcoesInatividade
    });
  }

  salvarSeguranca(req, res) {
    const dados = req.body || {};
    const inatividade = Number(dados.sessaoInatividadeMin);
    const minimo = Number(dados.senhaMinimo);
    if (!configuracao.opcoesInatividade.includes(inatividade)) {
      return res.status(400).json({ erro: 'Escolha um tempo de inatividade da lista.' });
    }
    if (!Number.isInteger(minimo) || minimo < 8 || minimo > 32) {
      return res.status(400).json({ erro: 'O tamanho mínimo da senha deve ficar entre 8 e 32 caracteres.' });
    }
    const antes = configuracao.lerConfig();
    const novo = Object.assign({}, antes, {
      sessaoInatividadeMin: inatividade,
      senhaMinimo: minimo,
      senhaExigeNumero: Boolean(dados.senhaExigeNumero),
      senhaExigeSimbolo: Boolean(dados.senhaExigeSimbolo)
    });
    configuracao.salvarConfig(novo);
    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: 'alterou',
      tabela: 'configuracoes',
      registroId: 1,
      resumo: 'Alterou as regras de segurança (sessão e senha)',
      antes: { sessaoInatividadeMin: antes.sessaoInatividadeMin, senhaMinimo: antes.senhaMinimo },
      depois: { sessaoInatividadeMin: inatividade, senhaMinimo: minimo }
    });
    res.json({ mensagem: 'Regras de segurança salvas.' });
  }

  // Sessões abertas da empresa (quem está logado e em qual aparelho).
  listarSessoes(req, res) {
    const empresa = contexto.atual();
    const linhas = plataformaDb
      .prepare('SELECT sid, usuario_id, dados FROM sessao WHERE empresa_id = ? AND expira_em > ? ORDER BY rowid DESC')
      .all(empresa.id, Date.now());
    const sessoes = [];
    linhas.forEach((linha) => {
      try {
        const d = JSON.parse(linha.dados);
        sessoes.push({
          id: crypto.createHash('sha256').update(linha.sid).digest('hex').slice(0, 16),
          nome: d.usuario ? d.usuario.nome : '',
          perfil: d.usuario ? d.usuario.perfil : '',
          aparelho: this.descreverAparelho(d.agente),
          entrouEm: d.entrouEm || null,
          ultimaAtividade: d.ultimaAtividade || null,
          atual: linha.sid === req.sessionID
        });
      } catch (erro) {
        // sessão ilegível: ignora
      }
    });
    res.json({ sessoes: sessoes });
  }

  descreverAparelho(agente) {
    const texto = String(agente || '');
    const sistema = /Windows/i.test(texto) ? 'Windows' : /Android/i.test(texto) ? 'Android' : /iPhone|iPad|iOS/i.test(texto) ? 'iOS' : /Mac OS/i.test(texto) ? 'macOS' : /Linux/i.test(texto) ? 'Linux' : 'Aparelho';
    const nav = /Edg\//i.test(texto) ? 'Edge' : /Chrome\//i.test(texto) ? 'Chrome' : /Firefox\//i.test(texto) ? 'Firefox' : /Safari\//i.test(texto) ? 'Safari' : '';
    return nav ? sistema + ' · ' + nav : sistema;
  }

  // Derruba todas as sessões da empresa, menos a de quem clicou.
  encerrarSessoes(req, res) {
    const empresa = contexto.atual();
    const resultado = plataformaDb
      .prepare('DELETE FROM sessao WHERE empresa_id = ? AND sid != ?')
      .run(empresa.id, req.sessionID);
    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: 'alterou',
      tabela: 'usuario',
      registroId: req.session.usuario.id,
      resumo: 'Encerrou as outras sessões abertas da empresa (' + resultado.changes + ')'
    });
    res.json({ mensagem: resultado.changes + ' sessão(ões) encerrada(s).' });
  }

  // Qualquer usuário: sair dos outros aparelhos onde está logado.
  encerrarMinhasSessoes(req, res) {
    sessionStore.revogarPorUsuario(req.session.usuario.id, req.sessionID);
    res.json({ mensagem: 'Você saiu dos outros aparelhos.' });
  }

  // Cópia dos dados da empresa em JSON (direito de portabilidade, LGPD). Não inclui senhas, sessões nem o log técnico.
  exportarDados(req, res) {
    const tabelas = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((t) => t.name)
      .filter((nome) => !['usuario', 'sessao', 'log_auditoria', 'notificacao'].includes(nome));
    const dados = {};
    tabelas.forEach((nome) => {
      dados[nome] = db.prepare('SELECT * FROM "' + nome + '"').all();
    });
    dados.usuarios = db
      .prepare('SELECT id, nome, login, email, perfil, ativo FROM usuario ORDER BY id')
      .all();
    const empresa = plataforma.empresaPorId(contexto.atual().id);
    const nome = 'dispatch-dados-' + new Date().toISOString().slice(0, 10) + '.json';
    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: 'alterou',
      tabela: 'configuracoes',
      registroId: 1,
      resumo: 'Exportou os dados da empresa'
    });
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="' + nome + '"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(JSON.stringify({ empresa: empresa ? empresa.razao_social : '', geradoEm: new Date().toISOString(), dados: dados }, null, 2));
  }

  restaurarPadrao(req, res) {
    const antes = configuracao.lerConfig();
    // Os dados da empresa (nome, cidade, CNPJ) não voltam ao padrão de demonstração: só os parâmetros de regra.
    const padrao = Object.assign({}, configuracao.configPadrao, {
      sessaoInatividadeMin: antes.sessaoInatividadeMin,
      senhaMinimo: antes.senhaMinimo,
      senhaExigeNumero: antes.senhaExigeNumero,
      senhaExigeSimbolo: antes.senhaExigeSimbolo,
      nomeEmpresa: antes.nomeEmpresa,
      cidadeBase: antes.cidadeBase,
      documentoEmpresa: antes.documentoEmpresa
    });
    configuracao.salvarConfig(padrao);

    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: 'alterou',
      tabela: 'configuracoes',
      registroId: 1,
      resumo: 'Restaurou parâmetros operacionais para o padrão',
      antes: antes,
      depois: padrao
    });

    res.json({
      mensagem: 'Valores padrão restaurados.',
      parametros: padrao
    });
  }

  async testarAlerta(req, res) {
    const cfg = configuracao.lerConfig();
    const admin = db
      .prepare('SELECT nome, telegram_chat_id FROM usuario WHERE id = ?')
      .get(req.session.usuario.id);
    const previa =
      '[' +
      (cfg.telegramPrefixo || 'DISPATCH · ' + cfg.nomeEmpresa) +
      '] Alerta de teste: ' +
      'se você recebeu esta mensagem, os alertas do Dispatch estão chegando. ' +
      'Destinatário: ' +
      admin.nome;

    const resultado = await telegram.enviar(previa, admin.telegram_chat_id || undefined);
    res.json({
      mensagem: resultado.enviado
        ? 'Mensagem enviada pelo Telegram!'
        : 'Disparo simulado! A mensagem foi registrada no terminal do servidor' +
          (resultado.motivo ? ' (' + resultado.motivo + ')' : '') +
          '.',
      previa: previa
    });
  }

  atualizarConta(req, res) {
    const nome = String((req.body && req.body.nome) || '').trim();
    const telegramChatId = String((req.body && req.body.telegram_chat_id) || '').trim();

    if (nome === '') {
      return res.status(400).json({ erro: 'O nome não pode ficar vazio.' });
    }
    const erroNome = validador.textoDentroDoLimite(nome, 120, 'O nome');
    if (erroNome) {
      return res.status(400).json({ erro: erroNome });
    }
    const erroTel = validador.validarTelegramChatId(telegramChatId);
    if (erroTel) {
      return res.status(400).json({ erro: erroTel });
    }

    const antes = db
      .prepare('SELECT id, nome, telegram_chat_id FROM usuario WHERE id = ?')
      .get(req.session.usuario.id);
    const telFinal = telegramChatId === '' ? null : telegramChatId;

    db.prepare('UPDATE usuario SET nome = ?, telegram_chat_id = ? WHERE id = ?').run(
      nome,
      telFinal,
      req.session.usuario.id
    );
    req.session.usuario.nome = nome;

    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: 'alterou',
      tabela: 'usuario',
      registroId: req.session.usuario.id,
      resumo: 'Atualizou dados da própria conta (@' + req.session.usuario.login + ')',
      antes: antes,
      depois: {
        id: req.session.usuario.id,
        nome: nome,
        telegram_chat_id: telFinal
      }
    });

    res.json({
      mensagem: 'Dados da conta atualizados.',
      usuario: req.session.usuario
    });
  }

  // Foto do perfil: o navegador reduz para um quadrado pequeno e manda como data URL; aqui só conferimos o formato e o tamanho.
  salvarFoto(req, res) {
    const foto = typeof (req.body && req.body.foto) === 'string' ? req.body.foto : '';
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(foto) || foto.length > 90000) {
      return res.status(400).json({ erro: 'Envie uma imagem JPG, PNG ou WebP pequena.' });
    }
    db.prepare('UPDATE usuario SET foto = ? WHERE id = ?').run(foto, req.session.usuario.id);
    res.json({ mensagem: 'Foto atualizada.', foto: foto });
  }

  removerFoto(req, res) {
    db.prepare('UPDATE usuario SET foto = NULL WHERE id = ?').run(req.session.usuario.id);
    res.json({ mensagem: 'Foto removida.' });
  }

  async atualizarSenha(req, res, next) {
    try {
      const senhaAtual =
        typeof (req.body && req.body.senhaAtual) === 'string' ? req.body.senhaAtual : '';
      const novaSenha =
        typeof (req.body && req.body.novaSenha) === 'string' ? req.body.novaSenha : '';

      if (senhaAtual === '' || novaSenha === '') {
        return res.status(400).json({ erro: 'Preencha a senha atual e a nova senha.' });
      }
      const erroSenha = validador.validarSenha(novaSenha, req.session.usuario.login);
      if (erroSenha) {
        return res.status(400).json({ erro: erroSenha });
      }

      const atual = db
        .prepare('SELECT senha_hash FROM usuario WHERE id = ?')
        .get(req.session.usuario.id);
      if (
        !atual ||
        senhaAtual.length > 72 ||
        !(await bcrypt.compare(senhaAtual, atual.senha_hash))
      ) {
        return res.status(400).json({ erro: 'A senha atual está incorreta.' });
      }
      if (novaSenha === senhaAtual) {
        return res.status(400).json({ erro: 'A nova senha precisa ser diferente da atual.' });
      }

      const novoHash = await bcrypt.hash(novaSenha, 10);
      db.prepare('UPDATE usuario SET senha_hash = ? WHERE id = ?').run(
        novoHash,
        req.session.usuario.id
      );

      // Derruba outros aparelhos logados com essa conta, mas mantém a sessão atual aberta e renova seu ID.
      sessionStore.revogarPorUsuario(req.session.usuario.id, req.sessionID);

      auditoria.registrarLog({
        usuarioId: req.session.usuario.id,
        acao: 'alterou',
        tabela: 'usuario',
        registroId: req.session.usuario.id,
        resumo: 'Alterou a própria senha (@' + req.session.usuario.login + ')'
      });

      const usuarioAtualizado = Object.assign({}, req.session.usuario);
      const entrouEm = req.session.entrouEm || Date.now();
      const agente = req.session.agente || String(req.get('user-agent') || '').slice(0, 200);
      const suporteDev = req.session.suporteDev || null;
      req.session.regenerate((erroRegen) => {
        if (erroRegen) return next(erroRegen);
        req.session.entrouEm = entrouEm;
        req.session.ultimaAtividade = Date.now();
        req.session.agente = agente;
        if (suporteDev) req.session.suporteDev = suporteDev;
        req.session.usuario = usuarioAtualizado;
        req.session.save((erroSalvar) => {
          if (erroSalvar) return next(erroSalvar);
          res.json({ mensagem: 'Senha alterada com sucesso.' });
        });
      });
    } catch (erro) {
      next(erro);
    }
  }

  // Convites pendentes da empresa (os links em si não são guardados, só o hash: dá para cancelar, não para rever o link).
  listarConvites() {
    const empresa = contexto.atual();
    if (!empresa) return [];
    return plataformaDb
      .prepare(
        'SELECT rowid AS id, email, nome, perfil, expira_em, criado_em FROM convite ' +
          "WHERE tipo = 'usuario' AND empresa_id = ? AND usado_em IS NULL AND expira_em > ? ORDER BY rowid DESC"
      )
      .all(empresa.id, Date.now());
  }

  // O admin convida a pessoa pelo e-mail; ela mesma cria a senha pelo link (o admin nunca vê a senha dela).
  async cadastrarUsuario(req, res, next) {
    try {
      const nome = String((req.body && req.body.nome) || '').trim();
      const emailConvidado = validador.lerEmail(req.body && req.body.email);
      const perfil = req.body && req.body.perfil === 'admin' ? 'admin' : 'operador';

      if (nome === '' || !emailConvidado) {
        return res.status(400).json({ erro: 'Preencha o nome e um e-mail válido.' });
      }
      const erroNome = validador.textoDentroDoLimite(nome, 120, 'O nome');
      if (erroNome) return res.status(400).json({ erro: erroNome });
      if (plataforma.emailJaCadastrado(emailConvidado)) {
        return res.status(400).json({ erro: 'Já existe uma conta com esse e-mail.' });
      }

      const empresa = plataforma.empresaPorId(contexto.atual().id);
      const resultado = await plataforma.convidarUsuario({
        empresa: empresa,
        nome: nome,
        email: emailConvidado,
        perfil: perfil,
        enderecoBase: plataforma.enderecoPublico(req),
        convidadoPor: req.session.usuario.nome
      });

      auditoria.registrarLog({
        usuarioId: req.session.usuario.id,
        acao: 'criou',
        tabela: 'usuario',
        registroId: req.session.usuario.id,
        resumo: 'Convidou ' + emailConvidado + ' como ' + perfil,
        depois: { email: emailConvidado, perfil: perfil }
      });

      res.status(201).json({
        mensagem: resultado.emailEnviado
          ? 'Convite enviado para ' + emailConvidado + '.'
          : 'Convite criado. Copie o link e envie para ' + emailConvidado + '.',
        link: resultado.link,
        emailEnviado: resultado.emailEnviado
      });
    } catch (erro) {
      next(erro);
    }
  }

  cancelarConvite(req, res) {
    const id = validador.lerIdPositivo(req.params.id);
    const empresa = contexto.atual();
    if (!id) return res.status(400).json({ erro: 'Convite inválido.' });
    const resultado = plataformaDb
      .prepare("DELETE FROM convite WHERE rowid = ? AND tipo = 'usuario' AND empresa_id = ? AND usado_em IS NULL")
      .run(id, empresa.id);
    if (!resultado.changes) return res.status(404).json({ erro: 'Convite não encontrado.' });
    res.json({ mensagem: 'Convite cancelado.' });
  }

  alterarPerfil(req, res) {
    const idAlvo = validador.lerIdPositivo(req.params.id);
    if (!idAlvo) {
      return res.status(400).json({ erro: 'ID de usuário inválido.' });
    }
    const novoPerfil = req.body && req.body.perfil;
    if (novoPerfil !== 'admin' && novoPerfil !== 'operador') {
      return res.status(400).json({ erro: 'Perfil inválido.' });
    }
    if (idAlvo === req.session.usuario.id) {
      return res.status(400).json({
        erro: 'Você não pode remover seu próprio perfil de administrador.'
      });
    }

    const antes = db.prepare('SELECT id, login, perfil FROM usuario WHERE id = ?').get(idAlvo);
    if (!antes) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    db.prepare('UPDATE usuario SET perfil = ? WHERE id = ?').run(novoPerfil, idAlvo);
    // Força novo login para o usuário passar a usar o novo nível de permissão sem atraso.
    sessionStore.revogarPorUsuario(idAlvo);

    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: 'alterou',
      tabela: 'usuario',
      registroId: idAlvo,
      resumo: 'Alterou perfil de @' + antes.login + ' para ' + novoPerfil,
      antes: { perfil: antes.perfil },
      depois: { perfil: novoPerfil }
    });

    res.json({ mensagem: 'Perfil de @' + antes.login + ' atualizado.' });
  }

  alterarStatus(req, res) {
    const idAlvo = validador.lerIdPositivo(req.params.id);
    if (!idAlvo) {
      return res.status(400).json({ erro: 'ID de usuário inválido.' });
    }
    const novoAtivo = req.body && req.body.ativo ? 1 : 0;
    if (idAlvo === req.session.usuario.id) {
      return res.status(400).json({ erro: 'Você não pode desativar a própria conta em uso.' });
    }

    const antes = db.prepare('SELECT id, login, ativo FROM usuario WHERE id = ?').get(idAlvo);
    if (!antes) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    db.prepare('UPDATE usuario SET ativo = ? WHERE id = ?').run(novoAtivo, idAlvo);
    if (novoAtivo === 0) {
      sessionStore.revogarPorUsuario(idAlvo);
    }

    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: novoAtivo === 0 ? 'arquivou' : 'alterou',
      tabela: 'usuario',
      registroId: idAlvo,
      resumo: (novoAtivo === 1 ? 'Reativou' : 'Desativou') + ' o acesso de @' + antes.login,
      antes: { ativo: antes.ativo },
      depois: { ativo: novoAtivo }
    });

    res.json({
      mensagem: novoAtivo === 1 ? 'Acesso reativado.' : 'Acesso desativado.'
    });
  }

  async redefinirSenha(req, res, next) {
    try {
      const idAlvo = validador.lerIdPositivo(req.params.id);
      if (!idAlvo) {
        return res.status(400).json({ erro: 'ID de usuário inválido.' });
      }
      const alvo = db.prepare('SELECT id, login FROM usuario WHERE id = ?').get(idAlvo);
      if (!alvo) {
        return res.status(404).json({ erro: 'Usuário não encontrado.' });
      }

      const novaSenha = (req.body && req.body.novaSenha) || '';
      const erroSenha = validador.validarSenha(novaSenha, alvo.login);
      if (erroSenha) {
        return res.status(400).json({ erro: erroSenha });
      }

      const hash = await bcrypt.hash(novaSenha, 10);
      db.prepare('UPDATE usuario SET senha_hash = ? WHERE id = ?').run(hash, idAlvo);
      sessionStore.revogarPorUsuario(idAlvo);

      auditoria.registrarLog({
        usuarioId: req.session.usuario.id,
        acao: 'alterou',
        tabela: 'usuario',
        registroId: idAlvo,
        resumo: 'Redefiniu a senha de @' + alvo.login
      });

      res.json({ mensagem: 'Senha de @' + alvo.login + ' redefinida.' });
    } catch (erro) {
      next(erro);
    }
  }

  // Liga (ou desliga, com e-mail vazio) a conta Google que pode entrar como este usuário.
  alterarEmailGoogle(req, res) {
    const idAlvo = validador.lerIdPositivo(req.params.id);
    if (!idAlvo) {
      return res.status(400).json({ erro: 'ID de usuário inválido.' });
    }
    const alvo = db.prepare('SELECT id, login, email FROM usuario WHERE id = ?').get(idAlvo);
    if (!alvo) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    const bruto = typeof (req.body && req.body.email) === 'string' ? req.body.email : '';
    const email = bruto.trim().toLowerCase();
    if (email !== '' && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    }
    if (email !== '') {
      const indice = plataforma.buscarNoIndice(email);
      if (indice && !(indice.empresa_id === contexto.atual().id && indice.usuario_id === idAlvo)) {
        return res.status(400).json({ erro: 'Esse e-mail já está ligado a outra conta.' });
      }
    }

    db.prepare('UPDATE usuario SET email = ? WHERE id = ?').run(email || null, idAlvo);
    plataforma.reindexarEmail(contexto.atual().id, idAlvo, email || null);
    auditoria.registrarLog({
      usuarioId: req.session.usuario.id,
      acao: 'alterou',
      tabela: 'usuario',
      registroId: idAlvo,
      resumo: email
        ? 'Ligou o login com Google de @' + alvo.login + ' ao e-mail ' + email
        : 'Removeu o login com Google de @' + alvo.login,
      antes: { email: alvo.email || null },
      depois: { email: email || null }
    });

    res.json({
      mensagem: email
        ? 'Login com Google liberado para @' + alvo.login + '.'
        : 'Login com Google removido de @' + alvo.login + '.'
    });
  }
}

module.exports = ControladorConfiguracoes;
