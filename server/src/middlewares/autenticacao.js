// Confere se quem fez a requisição está logado e se tem permissão.
// Perfis: "dev" (equipe da DevCore, cuida da plataforma), "admin" (dono ou gestor da empresa) e "operador".
// As rotas da empresa só aceitam admin e operador; as rotas da plataforma só aceitam dev.
const db = require('../db/conexao');
const plataforma = require('../db/plataforma');
const configuracao = require('../services/Configuracao');

class ControleAcesso {
  constructor() {
    this.validarSessaoUsuario = this.validarSessaoUsuario.bind(this);
    this.exigirLogin = this.exigirLogin.bind(this);
    this.exigirAdmin = this.exigirAdmin.bind(this);
    this.exigirDev = this.exigirDev.bind(this);
  }

  // Confere direto no banco se o usuário continua ativo e com o mesmo perfil.
  // Assim, se um admin bloquear alguém ou mudar o perfil, o bloqueio vale na hora.
  validarSessaoUsuario(req) {
    const sessUsuario = req.session && req.session.usuario;
    if (!sessUsuario || !sessUsuario.id) return null;

    const encerrar = () => {
      if (req.session) req.session.destroy(() => {});
      return null;
    };

    if (sessUsuario.perfil === 'dev') {
      const dev = plataforma
        .prepare('SELECT id, nome, login, ativo FROM usuario_dev WHERE id = ?')
        .get(Number(sessUsuario.id));
      if (!dev || dev.ativo !== 1) return encerrar();
      req.session.usuario = { id: dev.id, nome: dev.nome, login: dev.login, perfil: 'dev', empresaId: null };
      return req.session.usuario;
    }

    const usuarioAtual = db
      .prepare('SELECT id, nome, login, perfil, ativo FROM usuario WHERE id = ?')
      .get(Number(sessUsuario.id));

    if (!usuarioAtual || usuarioAtual.ativo !== 1) return encerrar();

    // Encerra a sessão parada além do tempo que a empresa definiu (Configurações > Segurança).
    const agora = Date.now();
    const limiteMs = Number(configuracao.lerConfig().sessaoInatividadeMin || 480) * 60000;
    const ultima = Number(req.session.ultimaAtividade || 0);
    if (ultima && agora - ultima > limiteMs) return encerrar();
    if (!ultima || agora - ultima > 60000) req.session.ultimaAtividade = agora;

    req.session.usuario = {
      id: usuarioAtual.id,
      nome: usuarioAtual.nome,
      login: usuarioAtual.login,
      perfil: usuarioAtual.perfil,
      empresaId: sessUsuario.empresaId
    };
    return req.session.usuario;
  }

  negar(res, status, erro) {
    return res.status(status).json({ erro: erro });
  }

  // Rotas da empresa: admin e operador.
  exigirLogin(req, res, next) {
    const usuario = this.validarSessaoUsuario(req);
    if (!usuario) return this.negar(res, 401, 'Faça login para acessar.');
    if (usuario.perfil === 'dev') return this.negar(res, 403, 'Esta área é das empresas clientes.');
    next();
  }

  exigirAdmin(req, res, next) {
    const usuario = this.validarSessaoUsuario(req);
    if (!usuario) return this.negar(res, 401, 'Faça login para acessar.');
    if (usuario.perfil !== 'admin') return this.negar(res, 403, 'Acesso restrito a administradores.');
    next();
  }

  // Rotas da plataforma: só a equipe da DevCore.
  exigirDev(req, res, next) {
    const usuario = this.validarSessaoUsuario(req);
    if (!usuario) return this.negar(res, 401, 'Faça login para acessar.');
    if (usuario.perfil !== 'dev') return this.negar(res, 403, 'Acesso restrito à equipe DevCore.');
    next();
  }
}

module.exports = new ControleAcesso();
