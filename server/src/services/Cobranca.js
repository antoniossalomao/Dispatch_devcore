// Planos, limites e vencimento das empresas. TUDO isto só vale com COBRANCA_ATIVA=true no ambiente.
// Desligada (padrão), toda empresa usa o sistema sem limite e sem vencimento.
const plataformaDb = require('../db/plataforma');
const db = require('../db/conexao');
const contexto = require('../db/contexto');

const DIAS_TOLERANCIA = 5;
// Tabela do recurso (no banco da empresa) e a coluna do limite no plano.
const RECURSOS = {
  usuarios: { sql: 'SELECT COUNT(*) AS t FROM usuario WHERE ativo = 1', limite: 'limite_usuarios', rotulo: 'usuários' },
  colaboradores: { sql: 'SELECT COUNT(*) AS t FROM pessoa WHERE ativo = 1', limite: 'limite_colaboradores', rotulo: 'colaboradores' },
  veiculos: { sql: 'SELECT COUNT(*) AS t FROM veiculo WHERE ativo = 1', limite: 'limite_veiculos', rotulo: 'veículos' },
  alojamentos: { sql: 'SELECT COUNT(*) AS t FROM alojamento WHERE ativo = 1', limite: 'limite_alojamentos', rotulo: 'alojamentos' }
};

class Cobranca {
  ativa() {
    return String(process.env.COBRANCA_ATIVA || '').toLowerCase() === 'true';
  }

  planoDaEmpresa(empresa) {
    if (!empresa || !empresa.plano_id) return null;
    return plataformaDb.prepare('SELECT * FROM plano WHERE id = ?').get(empresa.plano_id) || null;
  }

  // 'em_dia' | 'tolerancia' (vencida há poucos dias: só leitura não, ainda funciona e avisa) | 'suspensa' (só leitura)
  situacao(empresa, hoje) {
    if (!this.ativa() || !empresa || !empresa.vence_em) return { estado: 'em_dia', diasAtraso: 0 };
    const dia = hoje || new Date().toISOString().slice(0, 10);
    const atraso = Math.floor((Date.parse(dia) - Date.parse(empresa.vence_em)) / 86400000);
    if (atraso <= 0) return { estado: 'em_dia', diasAtraso: 0 };
    return { estado: atraso <= DIAS_TOLERANCIA ? 'tolerancia' : 'suspensa', diasAtraso: atraso };
  }

  // Uso atual da empresa da requisição (precisa estar no contexto da empresa).
  uso() {
    const uso = {};
    Object.keys(RECURSOS).forEach((chave) => {
      uso[chave] = db.prepare(RECURSOS[chave].sql).get().t;
    });
    return uso;
  }

  // Devolve a mensagem de bloqueio quando criar mais um item passaria do limite do plano; null se pode.
  bloqueioDeLimite(recurso, empresa) {
    if (!this.ativa()) return null;
    const plano = this.planoDaEmpresa(empresa);
    const regra = RECURSOS[recurso];
    const limite = this.limiteEfetivo(empresa, plano, recurso);
    if (!plano || !regra || limite === null) return null;
    const atual = db.prepare(regra.sql).get().t;
    if (atual >= limite) {
      return 'O plano ' + plano.nome + ' permite até ' + limite + ' ' + regra.rotulo + '. Fale com a DevCore para ampliar.';
    }
    return null;
  }

  // Limite do plano, ou o valor combinado só com esta empresa (plano Personalizado): empresa.limites_json vence o plano.
  limiteEfetivo(empresa, plano, recurso) {
    const regra = RECURSOS[recurso];
    if (!regra) return null;
    let sob = {};
    try { sob = JSON.parse((empresa && empresa.limites_json) || '{}') || {}; } catch (_) { sob = {}; }
    if (Object.prototype.hasOwnProperty.call(sob, recurso)) {
      return sob[recurso] === null ? null : Number(sob[recurso]);
    }
    if (!plano || plano[regra.limite] === null || plano[regra.limite] === undefined) return null;
    return Number(plano[regra.limite]);
  }

  // Recursos que o plano liga ou desliga (assistente de IA, alertas por Telegram).
  recursoLiberado(empresa, recurso) {
    if (!this.ativa()) return true;
    const plano = this.planoDaEmpresa(empresa);
    return !plano || plano[recurso] === 1;
  }

  exigirRecurso(recurso, rotulo) {
    return (req, res, next) => {
      if (!this.ativa() || !contexto.atual()) return next();
      const empresa = require('./Plataforma').empresaPorId(contexto.atual().id);
      if (this.recursoLiberado(empresa, recurso)) return next();
      res.status(402).json({ erro: rotulo + ' não está incluído no seu plano. Fale com a DevCore para liberar.', recurso: true });
    };
  }

  // Planos iniciais (só se a tabela estiver vazia). Preços e limites são pontos de partida: a DevCore ajusta em /plataforma.
  semearPlanos() {
    if (plataformaDb.prepare('SELECT 1 FROM plano LIMIT 1').get()) return this.migrarPlanoInicial();
    const inserir = plataformaDb.prepare(
      'INSERT INTO plano (nome, preco_centavos, limite_usuarios, limite_colaboradores, limite_veiculos, limite_alojamentos, ia, telegram) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    inserir.run('Básico', 14900, 5, 50, 15, 5, 0, 0);
    inserir.run('Profissional', 34900, 15, 200, 50, 20, 1, 1);
    inserir.run('Ilimitado', 110000, null, null, null, null, 1, 1);
    // Personalizado: sem limite no plano; os limites e o preço são combinados empresa a empresa (limites_json).
    inserir.run('Personalizado', 0, null, null, null, null, 1, 1);
    this.migrarPlanoInicial();
  }

  // Migrações pontuais marcadas em user_version:
  // v1: quem já era cliente antes dos planos fica no Ilimitado, sem mudar nada para ele.
  // v2: atualiza os valores padrão dos planos (Básico 50 colab., Profissional 200 colab., Ilimitado R$ 1.100) se ainda estiverem nos defaults anteriores.
  migrarPlanoInicial() {
    const versao = plataformaDb.prepare('PRAGMA user_version').get().user_version;
    if (versao < 1) {
      const ilimitado = plataformaDb.prepare("SELECT id FROM plano WHERE nome = 'Ilimitado'").get();
      if (ilimitado) plataformaDb.prepare('UPDATE empresa SET plano_id = ? WHERE plano_id IS NULL').run(ilimitado.id);
      plataformaDb.exec('PRAGMA user_version = 1');
    }
    if (versao < 2) {
      plataformaDb.prepare("UPDATE plano SET limite_colaboradores = 50 WHERE nome = 'Básico' AND limite_colaboradores = 100").run();
      plataformaDb.prepare("UPDATE plano SET limite_colaboradores = 200 WHERE nome = 'Profissional' AND limite_colaboradores = 500").run();
      plataformaDb.prepare("UPDATE plano SET preco_centavos = 110000 WHERE nome = 'Ilimitado' AND preco_centavos = 79900").run();
      plataformaDb.exec('PRAGMA user_version = 2');
    }
  }

  // Empresa nova começa no plano Básico.
  planoInicialId() {
    const basico = plataformaDb.prepare("SELECT id FROM plano WHERE nome = 'Básico'").get();
    return basico ? basico.id : null;
  }

  // Middleware das rotas que criam itens contáveis: responde 402 quando o plano não comporta mais um.
  limitar(recurso) {
    return (req, res, next) => {
      if (!this.ativa()) return next();
      const empresa = require('./Plataforma').empresaPorId(contexto.atual().id);
      const msg = this.bloqueioDeLimite(recurso, empresa);
      if (msg) return res.status(402).json({ erro: msg, limite: true });
      next();
    };
  }

  // Middleware global das rotas da empresa: conta suspensa por falta de pagamento só lê, não grava.
  somenteLeituraSeSuspensa(req, res, next) {
    if (!this.ativa() || req.method === 'GET' || req.method === 'HEAD' || !contexto.atual()) return next();
    if (/^\/(auth|plataforma|cobranca)\b/.test(req.path)) return next();
    const empresa = require('./Plataforma').empresaPorId(contexto.atual().id);
    if (this.situacao(empresa).estado === 'suspensa') {
      return res.status(402).json({ erro: 'A assinatura está vencida. A conta está em modo leitura até a regularização. Fale com a DevCore.', suspensa: true });
    }
    next();
  }

  // Resumo para a tela "Plano" da empresa.
  resumo(empresa) {
    const plano = this.planoDaEmpresa(empresa);
    return {
      ativa: this.ativa(),
      plano: plano
        ? { nome: plano.nome, precoCentavos: plano.preco_centavos, ia: plano.ia === 1, telegram: plano.telegram === 1,
            limites: {
              usuarios: this.limiteEfetivo(empresa, plano, 'usuarios'),
              colaboradores: this.limiteEfetivo(empresa, plano, 'colaboradores'),
              veiculos: this.limiteEfetivo(empresa, plano, 'veiculos'),
              alojamentos: this.limiteEfetivo(empresa, plano, 'alojamentos') } }
        : null,
      vencimento: empresa.vence_em || null,
      situacao: this.situacao(empresa),
      uso: this.uso(),
      diasTolerancia: DIAS_TOLERANCIA
    };
  }

  // Webhook do provedor de cobrança (formato do Asaas): pagamento confirmado renova 30 dias; vencido marca atraso.
  // O empresaId vem do campo externalReference ("empresa-<id>") definido ao criar a cobrança.
  processarEvento(corpo) {
    const evento = String((corpo && corpo.event) || '');
    const pagamento = (corpo && corpo.payment) || {};
    const m = /^empresa-(\d+)$/.exec(String(pagamento.externalReference || ''));
    if (!m) return { ignorado: true };
    const empresaId = Number(m[1]);
    const empresa = plataformaDb.prepare('SELECT id, vence_em FROM empresa WHERE id = ?').get(empresaId);
    if (!empresa) return { ignorado: true };

    if (pagamento.id) {
      const repetido = plataformaDb.prepare('SELECT 1 FROM pagamento WHERE externo_id = ?').get(String(pagamento.id) + ':' + evento);
      if (repetido) return { repetido: true };
    }
    plataformaDb
      .prepare('INSERT INTO pagamento (empresa_id, externo_id, evento, valor_centavos) VALUES (?, ?, ?, ?)')
      .run(empresaId, pagamento.id ? String(pagamento.id) + ':' + evento : null, evento, Math.round(Number(pagamento.value || 0) * 100) || null);

    if (evento === 'PAYMENT_CONFIRMED' || evento === 'PAYMENT_RECEIVED') {
      const base = empresa.vence_em && empresa.vence_em > new Date().toISOString().slice(0, 10) ? new Date(empresa.vence_em) : new Date();
      base.setDate(base.getDate() + 30);
      plataformaDb.prepare('UPDATE empresa SET vence_em = ? WHERE id = ?').run(base.toISOString().slice(0, 10), empresaId);
      return { renovada: true };
    }
    return { registrado: true };
  }
}

module.exports = new Cobranca();
