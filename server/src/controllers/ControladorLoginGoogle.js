// Entrar com o Google (só para quem já tem conta: o cadastro de empresa e os convites são por e-mail e senha).
// É uma classe filha de ControladorAutenticacao: herda dela a abertura da sessão e a busca no índice de logins.
// A conversa com o Google em si fica no serviço LoginGoogle.
const loginGoogle = require('../services/LoginGoogle');
const ControladorAutenticacao = require('./ControladorAutenticacao');

class ControladorLoginGoogle extends ControladorAutenticacao {
  googleStatus(req, res) {
    res.json({ ativo: loginGoogle.configuracao().ativo });
  }

  googleIniciar(req, res, next) {
    if (!loginGoogle.configuracao().ativo) {
      return res.redirect(302, '/login?google=indisponivel');
    }
    const { url, guardar } = loginGoogle.iniciar(req);
    req.session.google = guardar;
    req.session.save((erro) => {
      if (erro) return next(erro);
      res.redirect(302, url);
    });
  }

  async googleRetorno(req, res) {
    const guardado = req.session.google;
    delete req.session.google;
    const voltar = (motivo) => res.redirect(302, '/login?google=' + motivo);

    try {
      if (!loginGoogle.configuracao().ativo) return voltar('indisponivel');
      if (req.query.error) return voltar('cancelado');
      const codigo = typeof req.query.code === 'string' ? req.query.code : '';
      if (!codigo || !loginGoogle.estadoValido(guardado, req.query.state)) return voltar('expirado');

      const identidade = await loginGoogle.confirmarIdentidade(codigo, guardado);
      const alvo = this.localizarLogin(identidade.email);
      if (!alvo || alvo.usuario.perfil === 'dev' || alvo.usuario.ativo !== 1) return voltar('sem-acesso');

      this.abrirSessao(req, alvo.usuario, alvo.empresaId, (erro) => {
        if (erro) return voltar('falhou');
        res.redirect(302, '/resumo');
      });
    } catch (erro) {
      console.error('Login com Google falhou:', erro.message);
      voltar('falhou');
    }
  }
}

module.exports = ControladorLoginGoogle;
