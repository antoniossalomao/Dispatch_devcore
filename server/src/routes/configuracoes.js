// Rotas de configurações, parâmetros de alerta, backup e gestão de contas.
const express = require('express');
const ControladorConfiguracoes = require('../controllers/ControladorConfiguracoes');
const controleAcesso = require('../middlewares/autenticacao');
const cobranca = require('../services/Cobranca');

const controlador = new ControladorConfiguracoes();
const router = express.Router();

// A própria conta (nome, Telegram e senha) qualquer usuário logado pode ver e alterar.
router.get('/minha-conta', controleAcesso.exigirLogin, controlador.consultarMinhaConta.bind(controlador));
router.put('/minha-conta', controleAcesso.exigirLogin, controlador.atualizarConta.bind(controlador));
router.post('/minhas-sessoes/encerrar', controleAcesso.exigirLogin, controlador.encerrarMinhasSessoes.bind(controlador));
router.put('/minha-foto', controleAcesso.exigirLogin, controlador.salvarFoto.bind(controlador));
router.delete('/minha-foto', controleAcesso.exigirLogin, controlador.removerFoto.bind(controlador));
router.put('/minha-senha', controleAcesso.exigirLogin, controlador.atualizarSenha.bind(controlador));

// Daqui para baixo, somente administradores: ajustes da empresa, Telegram e contas de usuários.
// Banco, backup e integridade ficam só com a equipe DevCore (rotas /api/plataforma).
router.use(controleAcesso.exigirAdmin);
router.get('/', controlador.consultar.bind(controlador));
router.put('/parametros', controlador.salvarParametros.bind(controlador));
router.get('/plano', controlador.consultarPlano.bind(controlador));
router.get('/seguranca', controlador.consultarSeguranca.bind(controlador));
router.put('/seguranca', controlador.salvarSeguranca.bind(controlador));
router.get('/sessoes', controlador.listarSessoes.bind(controlador));
router.post('/sessoes/encerrar', controlador.encerrarSessoes.bind(controlador));
router.get('/exportar', controlador.exportarDados.bind(controlador));
router.post('/restaurar-padrao', controlador.restaurarPadrao.bind(controlador));
router.post('/testar-alerta', cobranca.exigirRecurso('telegram', 'O alerta por Telegram'), controlador.testarAlerta.bind(controlador));
router.put('/telegram', cobranca.exigirRecurso('telegram', 'O alerta por Telegram'), controlador.salvarTelegram.bind(controlador));
router.post('/usuarios', cobranca.limitar('usuarios'), controlador.cadastrarUsuario.bind(controlador));
router.delete('/convites/:id', controlador.cancelarConvite.bind(controlador));
router.put('/usuarios/:id/perfil', controlador.alterarPerfil.bind(controlador));
router.put('/usuarios/:id/ativo', controlador.alterarStatus.bind(controlador));
router.put('/usuarios/:id/senha', controlador.redefinirSenha.bind(controlador));
router.put('/usuarios/:id/email', controlador.alterarEmailGoogle.bind(controlador));

module.exports = router;
