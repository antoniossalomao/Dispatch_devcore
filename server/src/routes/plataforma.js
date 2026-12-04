// Rotas do painel da DevCore (perfil dev): empresas, e-mails liberados e o que é interno de cada empresa.
const express = require('express');
const ControladorPlataforma = require('../controllers/ControladorPlataforma');
const controleAcesso = require('../middlewares/autenticacao');

const controlador = new ControladorPlataforma();
const router = express.Router();

router.use(controleAcesso.exigirDev);
router.get('/minha-conta', controlador.minhaConta.bind(controlador));
router.put('/minha-foto', controlador.salvarMinhaFoto.bind(controlador));
router.delete('/minha-foto', controlador.removerMinhaFoto.bind(controlador));
router.put('/minha-senha', controlador.alterarMinhaSenha.bind(controlador));
router.get('/emails-liberados', controlador.listarEmails.bind(controlador));
router.post('/emails-liberados', controlador.liberarEmail.bind(controlador));
router.delete('/emails-liberados/:id', controlador.removerEmail.bind(controlador));
router.get('/resumo', controlador.resumoGeral.bind(controlador));
router.get('/contas', controlador.listarContas.bind(controlador));
router.put('/empresas/:id/contas/:uid/ativo', controlador.alterarContaAtiva.bind(controlador));
router.get('/banco', controlador.bancoGeral.bind(controlador));
router.get('/planos', controlador.listarPlanos.bind(controlador));
router.post('/planos', controlador.salvarPlano.bind(controlador));
router.put('/planos/:id', controlador.salvarPlano.bind(controlador));
router.post('/empresas/:id/entrar', controlador.entrarNaEmpresa.bind(controlador));
router.put('/empresas/:id/plano', controlador.definirPlanoDaEmpresa.bind(controlador));
router.get('/empresas', controlador.listarEmpresas.bind(controlador));
router.put('/empresas/:id/ativa', controlador.alterarAtiva.bind(controlador));
router.post('/empresas/:id/admin', controlador.convidarAdmin.bind(controlador));
router.get('/empresas/:id/banco', controlador.consultarBanco.bind(controlador));
router.get('/empresas/:id/backup', controlador.baixarBackup.bind(controlador));

module.exports = router;
