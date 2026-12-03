const bcrypt = require('bcryptjs');
const db = require('../db/conexao');
const plataformaDb = require('../db/plataforma');
const plataforma = require('../services/Plataforma');
const auditoria = require('../services/Auditoria');
const email = require('../services/Email');
const configuracao = require('../services/Configuracao');
const controleAcesso = require('../middlewares/autenticacao');
const validador = require('../regras/validacao');

const UM_DIA = 24 * 60 * 60 * 1000;

// Cuida de login, logout, sessão aberta, cadastro de empresa (com e-mail liberado pela DevCore) e aceite de convites.
class ControladorAutenticacao {
  constructor() {
    // Hash fictício usado para manter o mesmo tempo de resposta mesmo quando o login não existe no banco.
    this.hashFicticio = bcrypt.hashSync('dispatch-verificacao-tempo-constante', 10);
    this.emProducao = process.env.NODE_ENV === 'production' || Boolean(process.env.WEBSITE_SITE_NAME);
  }

  // Endereço público do sistema, usado nos links dos e-mails (em produção exige APP_URL).
  enderecoBase(req) {
    return plataforma.enderecoPublico(req);
  }

  async entrar(req, res, next) {
    try {
      const identificador = validador.lerTexto(req.body && req.body.usuario);
      const senha = typeof (req.body && req.body.senha) === 'string' ? req.body.senha : '';

      if (identificador === '' || senha === '') {
        return res.status(400).json({ erro: 'Preencha o e-mail e a senha.' });
      }
      if (identificador.length > 254 || senha.length > 72) {
        await bcrypt.compare('invalido', this.hashFicticio);
        return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
      }

      const alvo = this.localizarLogin(identificador);
      // Mesmo sem usuário cadastrado, executamos bcrypt.compare para não vazar quais logins existem pelo tempo da resposta.
      const senhaBate = await bcrypt.compare(senha, alvo ? alvo.usuario.senha_hash : this.hashFicticio);

      if (!alvo || alvo.usuario.ativo !== 1 || !senhaBate) {
        return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
      }

      this.abrirSessao(req, alvo.usuario, alvo.empresaId, (erro) => {
        if (erro) return next(erro);
        res.json({
          usuario: req.session.usuario,
          destino: alvo.usuario.perfil === 'dev' ? '/plataforma' : '/resumo'
        });
      });
    } catch (erro) {
      next(erro);
    }
  }

  // Acha quem está tentando entrar: primeiro a equipe dev, depois o índice de logins das empresas.
  localizarLogin(identificador) {
    const dev = plataformaDb
      .prepare('SELECT id, nome, login, senha_hash, ativo FROM usuario_dev WHERE login = ?')
      .get(identificador);
    if (dev) return { empresaId: null, usuario: Object.assign({}, dev, { perfil: 'dev' }) };

    const indice = plataforma.buscarNoIndice(identificador);
    if (!indice) return null;
    const empresa = plataforma.empresaPorId(indice.empresa_id);
    if (!empresa || empresa.ativa !== 1) return null;
    const usuario = plataforma.naEmpresa(empresa, () =>
      db.prepare('SELECT id, nome, login, senha_hash, perfil, ativo FROM usuario WHERE id = ?').get(indice.usuario_id)
    );
    return usuario ? { empresaId: empresa.id, usuario: usuario } : null;
  }

  // Abre a sessão do usuário com um ID novo, contra fixação de sessão.
  abrirSessao(req, usuarioBanco, empresaId, aoTerminar) {
    req.session.regenerate((erroRegen) => {
      if (erroRegen) return aoTerminar(erroRegen);
      req.session.entrouEm = Date.now();
      req.session.ultimaAtividade = Date.now();
      req.session.agente = String(req.get('user-agent') || '').slice(0, 200);
      req.session.usuario = {
        id: usuarioBanco.id,
        nome: usuarioBanco.nome,
        login: usuarioBanco.login,
        perfil: usuarioBanco.perfil,
        empresaId: empresaId || null
      };
      req.session.save(aoTerminar);
    });
  }

  cadastroStatus(req, res) {
    res.json({ ativo: true, emailConfigurado: email.configurado() });
  }

  // 1ª etapa do cadastro de empresa: confere os dados e o e-mail liberado e manda o link de confirmação.
  async cadastrarEmpresa(req, res, next) {
    try {
      const corpo = req.body || {};
      const razaoSocial = validador.lerTexto(corpo.razaoSocial);
      const cnpj = validador.lerCpfCnpj(corpo.cnpj);
      const telefoneEmpresa = validador.lerTelefone(corpo.telefoneEmpresa);
      const nome = validador.lerTexto(corpo.nome);
      const emailAdmin = validador.lerEmail(corpo.email);
      const telefone = corpo.telefone ? validador.lerTelefone(corpo.telefone) : null;
      const senha = typeof corpo.senha === 'string' ? corpo.senha : '';

      if (razaoSocial === '') return res.status(400).json({ erro: 'Informe o nome da empresa.' });
      const erroNomeEmpresa = validador.textoDentroDoLimite(razaoSocial, 120, 'O nome da empresa');
      if (erroNomeEmpresa) return res.status(400).json({ erro: erroNomeEmpresa });
      if (!cnpj || cnpj.length !== 14) return res.status(400).json({ erro: 'Informe um CNPJ válido.' });
      if (!telefoneEmpresa) return res.status(400).json({ erro: 'Informe o telefone da empresa com DDD.' });
      if (nome === '') return res.status(400).json({ erro: 'Informe o seu nome.' });
      const erroNome = validador.textoDentroDoLimite(nome, 120, 'O nome');
      if (erroNome) return res.status(400).json({ erro: erroNome });
      if (!emailAdmin) return res.status(400).json({ erro: 'Informe um e-mail válido.' });
      if (corpo.telefone && !telefone) return res.status(400).json({ erro: 'Informe o seu telefone com DDD.' });
      const erroSenha = validador.validarSenha(senha, emailAdmin.split('@')[0]);
      if (erroSenha) return res.status(400).json({ erro: erroSenha });

      // Cadastro aberto, mas só com e-mail liberado pela DevCore.
      // Resposta unificada evita revelar quais e-mails ou CNPJs já existem/foram liberados.
      const cnpjJaExiste = Boolean(plataformaDb.prepare('SELECT 1 FROM empresa WHERE cnpj = ?').get(cnpj));
      if (!plataforma.emailLiberado(emailAdmin) || plataforma.emailJaCadastrado(emailAdmin) || cnpjJaExiste) {
        return res.status(403).json({
          erro: 'Não foi possível iniciar o cadastro com os dados informados. Fale com a DevCore para liberar ou verificar o acesso.'
        });
      }
      const senhaHash = await bcrypt.hash(senha, 10);
      const token = plataforma.criarConvite({
        tipo: 'confirmar_empresa',
        email: emailAdmin,
        nome: nome,
        validadeMs: UM_DIA,
        dados: {
          empresa: { razaoSocial: razaoSocial, cnpj: cnpj, telefone: telefoneEmpresa, segmento: 'construtora' },
          admin: { nome: nome, email: emailAdmin, senhaHash: senhaHash, telefone: telefone }
        }
      });
      // Sem envio de e-mail, a liberação do e-mail pela DevCore já é a prova de que a pessoa pode cadastrar: cria na hora.
      if (!email.configurado()) {
        const dadosDiretos = JSON.parse(plataforma.lerConvite(token, 'confirmar_empresa').dados_json);
        const criada = plataforma.criarEmpresaComAdmin(dadosDiretos);
        plataforma.marcarConviteUsado(token);
        return this.abrirSessao(req, criada.usuario, criada.empresaId, (erro) => {
          if (erro) return next(erro);
          res.status(201).json({ usuario: req.session.usuario, destino: '/resumo' });
        });
      }
      const link = this.enderecoBase(req) + '/confirmar?token=' + token;
      const envio = await email.enviar({
        para: emailAdmin,
        assunto: 'Confirme o cadastro da sua empresa no Dispatch',
        titulo: 'Confirme o seu e-mail',
        paragrafos: [
          'Olá, ' + nome + '. Recebemos o cadastro de "' + razaoSocial + '" no Dispatch.',
          'Para concluir e entrar no sistema, confirme o seu e-mail. O link vale por 24 horas.'
        ],
        botao: 'Confirmar e-mail',
        link: link
      });

      const resposta = { mensagem: 'Enviamos um link de confirmação para ' + emailAdmin + '.', emailEnviado: envio.enviado };
      // Só em desenvolvimento (sem SMTP) o link vem na resposta, para dar para testar sem e-mail.
      if (!envio.enviado && !this.emProducao) {
        resposta.linkConfirmacao = link;
        console.log('Link de confirmação (sem SMTP): ' + link);
      }
      res.status(201).json(resposta);
    } catch (erro) {
      next(erro);
    }
  }

  // 2ª etapa: o link do e-mail cria a empresa, o banco dela e o admin dono, e já deixa a pessoa logada.
  confirmarEmpresa(req, res, next) {
    try {
      const token = String((req.body && req.body.token) || '');
      const convite = plataforma.lerConvite(token, 'confirmar_empresa');
      if (!convite) {
        return res.status(400).json({ erro: 'Este link expirou ou já foi usado. Faça o cadastro de novo.' });
      }
      const dados = JSON.parse(convite.dados_json);
      if (plataforma.emailJaCadastrado(dados.admin.email)) {
        return res.status(400).json({ erro: 'Já existe uma conta com esse e-mail.' });
      }
      if (!plataforma.emailLiberado(dados.admin.email)) {
        return res.status(403).json({ erro: 'Este e-mail não está mais liberado para cadastro. Fale com a DevCore.' });
      }

      const criada = plataforma.criarEmpresaComAdmin(dados);
      plataforma.marcarConviteUsado(token);
      this.abrirSessao(req, criada.usuario, criada.empresaId, (erro) => {
        if (erro) return next(erro);
        res.json({ usuario: req.session.usuario, destino: '/resumo' });
      });
    } catch (erro) {
      next(erro);
    }
  }

  // Dados do convite para a tela de "criar minha senha" (nunca devolve o token nem o hash).
  consultarConvite(req, res) {
    const convite = plataforma.lerConvite(req.params.token, 'usuario');
    if (!convite) return res.status(404).json({ erro: 'Este convite expirou ou já foi usado. Peça um novo ao administrador.' });
    const empresa = plataforma.empresaPorId(convite.empresa_id);
    res.json({
      email: convite.email,
      nome: convite.nome || '',
      perfil: convite.perfil,
      empresa: empresa ? empresa.razao_social : ''
    });
  }

  async aceitarConvite(req, res, next) {
    try {
      const token = req.params.token;
      const convite = plataforma.lerConvite(token, 'usuario');
      if (!convite) return res.status(400).json({ erro: 'Este convite expirou ou já foi usado. Peça um novo ao administrador.' });
      const empresa = plataforma.empresaPorId(convite.empresa_id);
      if (!empresa || empresa.ativa !== 1) return res.status(400).json({ erro: 'Esta empresa está indisponível.' });
      if (plataforma.emailJaCadastrado(convite.email)) {
        return res.status(400).json({ erro: 'Já existe uma conta com esse e-mail.' });
      }

      const nome = validador.lerTexto(req.body && req.body.nome) || convite.nome || '';
      if (nome === '') return res.status(400).json({ erro: 'Informe o seu nome.' });
      const erroNome = validador.textoDentroDoLimite(nome, 120, 'O nome');
      if (erroNome) return res.status(400).json({ erro: erroNome });
      const telefone = req.body && req.body.telefone ? validador.lerTelefone(req.body.telefone) : null;
      if (req.body && req.body.telefone && !telefone) return res.status(400).json({ erro: 'Informe o telefone com DDD.' });
      const senha = typeof (req.body && req.body.senha) === 'string' ? req.body.senha : '';
      const erroSenha = validador.validarSenha(senha, convite.email.split('@')[0]);
      if (erroSenha) return res.status(400).json({ erro: erroSenha });

      const senhaHash = await bcrypt.hash(senha, 10);
      const usuario = plataforma.naEmpresa(empresa, () =>
        plataforma.inserirUsuarioNaEmpresa({
          nome: nome,
          email: convite.email,
          senhaHash: senhaHash,
          perfil: convite.perfil || 'operador',
          telefone: telefone,
          origem: 'Aceitou o convite'
        })
      );
      plataforma.indexar(empresa.id, usuario.id, [convite.email]);
      plataforma.marcarConviteUsado(token);

      this.abrirSessao(req, usuario, empresa.id, (erro) => {
        if (erro) return next(erro);
        res.status(201).json({ usuario: req.session.usuario, destino: '/resumo' });
      });
    } catch (erro) {
      next(erro);
    }
  }

  consultarSessao(req, res) {
    const usuario = controleAcesso.validarSessaoUsuario(req);
    if (!usuario) {
      return res.status(401).json({ erro: 'Não autenticado.' });
    }
    if (usuario.perfil === 'dev') {
      const dev = plataformaDb.prepare('SELECT foto FROM usuario_dev WHERE id = ?').get(Number(usuario.id));
      return res.json({ usuario: usuario, foto: (dev && dev.foto) || null, nomeEmpresa: 'DevCore' });
    }
    const linha = db.prepare('SELECT foto FROM usuario WHERE id = ?').get(Number(usuario.id));
    res.json({
      usuario: usuario,
      foto: (linha && linha.foto) || null,
      suporteDev: req.session.suporteDev ? req.session.suporteDev.nome : null,
      nomeEmpresa: configuracao.lerConfig().nomeEmpresa
    });
  }

  // Dev que entrou numa empresa pelo suporte volta ao painel da plataforma.
  voltarAoPainel(req, res, next) {
    const dev = req.session && req.session.suporteDev;
    if (!dev) return res.status(400).json({ erro: 'Não há acesso de suporte aberto.' });
    const sessUsuario = req.session && req.session.usuario;
    if (sessUsuario && sessUsuario.empresaId && sessUsuario.id) {
      try {
        auditoria.registrarLog({
          usuarioId: Number(sessUsuario.id),
          acao: 'alterou',
          tabela: 'usuario',
          registroId: Number(sessUsuario.id),
          resumo:
            'Acesso de suporte DevCore encerrado por ' +
            dev.nome +
            (dev.login ? ' (@' + dev.login + ')' : '')
        });
      } catch (_) {}
    }
    this.abrirSessao(req, { id: dev.id, nome: dev.nome, login: dev.login || '', perfil: 'dev' }, null, (erro) => {
      if (erro) return next(erro);
      res.json({ destino: '/plataforma' });
    });
  }

  sair(req, res) {
    req.session.destroy((erro) => {
      if (erro) {
        return res.status(500).json({ erro: 'Não foi possível encerrar a sessão.' });
      }
      res.clearCookie('dispatch.sid', { path: '/' });
      res.json({ ok: true });
    });
  }
}

module.exports = ControladorAutenticacao;
