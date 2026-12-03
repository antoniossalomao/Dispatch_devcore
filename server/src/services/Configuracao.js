const fs = require('fs');
const path = require('path');
const contexto = require('../db/contexto');
const bancos = require('../db/bancosEmpresa');

// Guarda e lê as regras da empresa num arquivo JSON (com valores padrão caso ainda não exista).
class Configuracao {
  constructor() {
    this.configPadrao = {
      nomeEmpresa: 'Construtora Aguapeí',
      cidadeBase: 'Marília/SP',
      documentoEmpresa: '45.123.890/0001-67',
      diasAvisoVencimento: 30,
      horasAlertaRetorno: 12,
      kmConfirmacaoViagem: 2000,
      diasAlertaPendencia: 7,
      maxLeitosQuarto: 8,
      areaMinimaCama: 3,
      areaMinimaBeliche: 4.5,
      lotacaoAlertaPct: 90,
      bloquearDocVencido: true,
      avisarSeguroVencido: true,
      telegramCriticos: false,
      // Personalização dos alertas enviados pelo Telegram.
      telegramTipos: ['km_sem_registro', 'nao_voltou', 'cnh_vencida', 'log_adulterado'],
      telegramPrefixo: '',
      telegramRedigirIa: true,
      // Segurança: vale para todos os usuários da empresa.
      sessaoInatividadeMin: 480,
      senhaMinimo: 8,
      senhaExigeNumero: false,
      senhaExigeSimbolo: false
    };
    this.opcoesInatividade = [15, 30, 60, 120, 240, 480];
    this.tiposTelegram = ['km_sem_registro', 'nao_voltou', 'cnh_vencida', 'log_adulterado'];
  }

  // Cada empresa tem o config.json na própria pasta (ao lado do banco dela).
  get caminhoConfig() {
    if (process.env.CONFIG_CAMINHO) return process.env.CONFIG_CAMINHO;
    const empresa = contexto.atual();
    const banco = empresa ? empresa.caminhoBanco : bancos.caminhoPadrao();
    return path.join(path.dirname(path.resolve(banco)), 'config.json');
  }

  // Os limites da NR-24 são lei, não preferência da empresa: a tela só mostra, e a conta de verdade
  // fica no models/Quarto.js. Mesmo que um config.json antigo tenha outro número, aqui volta pro da norma.
  aplicarNr24(config) {
    config.maxLeitosQuarto = 8;
    config.areaMinimaCama = 3;
    config.areaMinimaBeliche = 4.5;
    delete config.validarNr24;
    return config;
  }

  // Junta o que foi salvo no arquivo com o padrão, para nunca faltar nenhum campo novo.
  lerConfig() {
    const caminho = this.caminhoConfig;
    // Cache curto: as regras de sessão são lidas em toda requisição.
    if (!this.cache) this.cache = new Map();
    const guardado = this.cache.get(caminho);
    if (guardado && Date.now() - guardado.em < 2000) return Object.assign({}, guardado.config);
    let config;
    if (!fs.existsSync(caminho)) {
      config = this.aplicarNr24(Object.assign({}, this.configPadrao));
    } else {
      try {
        const salvo = JSON.parse(fs.readFileSync(caminho, 'utf-8'));
        config = this.aplicarNr24(Object.assign({}, this.configPadrao, salvo));
      } catch (erro) {
        config = this.aplicarNr24(Object.assign({}, this.configPadrao));
      }
    }
    this.cache.set(caminho, { em: Date.now(), config: config });
    return Object.assign({}, config);
  }

  salvarConfig(dados) {
    fs.mkdirSync(path.dirname(this.caminhoConfig), { recursive: true });
    fs.writeFileSync(this.caminhoConfig, JSON.stringify(dados, null, 2), 'utf-8');
    if (this.cache) this.cache.delete(this.caminhoConfig);
  }
}

module.exports = new Configuracao();
