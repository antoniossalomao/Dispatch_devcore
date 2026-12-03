const crypto = require('crypto');
const db = require('../db/conexao');
const contexto = require('../db/contexto');
const datas = require('../regras/datas');

// Registra tudo que foi criado, editado ou excluído no sistema e confere se o histórico não foi mexido por fora.
class Auditoria {
  constructor() {
    this.cacheIntegridade = new Map();
  }

  chaveEmpresa() {
    const empresa = contexto.atual();
    return empresa ? String(empresa.id) : 'padrao';
  }

  // Cada registro gera uma "impressão digital" (SHA-256) juntando seus dados com o hash da linha anterior.
  // Se alguém editar uma linha direto no arquivo do banco, todos os hashes seguintes deixam de bater.
  gerarHash(dados) {
    const texto = [
      dados.hashAnterior,
      dados.quando,
      dados.usuarioId,
      dados.acao,
      dados.tabela,
      dados.registroId,
      dados.resumo,
      dados.antesJson || '',
      dados.depoisJson || ''
    ].join('|');
    return crypto.createHash('sha256').update(texto).digest('hex');
  }

  registrarLog(info) {
    // SAVEPOINT cria um ponto de restauração no SQLite caso dê algum erro no meio da gravação.
    db.exec('SAVEPOINT auditoria_sp');
    try {
      const ultimo = db.prepare('SELECT hash FROM log_auditoria ORDER BY id DESC LIMIT 1').get();
      const hashAnterior = ultimo ? ultimo.hash : 'INICIO';
      // `quando` só vem de fora na carga de demonstração (histórico retroativo); no uso normal é sempre agora.
      const quando = info.quando || datas.agoraLocal();
      const antesJson = info.antes ? JSON.stringify(info.antes) : null;
      const depoisJson = info.depois ? JSON.stringify(info.depois) : null;
      const hash = this.gerarHash({
        hashAnterior: hashAnterior,
        quando: quando,
        usuarioId: info.usuarioId,
        acao: info.acao,
        tabela: info.tabela,
        registroId: info.registroId,
        resumo: info.resumo,
        antesJson: antesJson,
        depoisJson: depoisJson
      });

      db.prepare(
        'INSERT INTO log_auditoria ' +
          '(quando, usuario_id, acao, tabela, registro_id, resumo, antes_json, depois_json, hash_anterior, hash) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        quando,
        info.usuarioId,
        info.acao,
        info.tabela,
        info.registroId,
        info.resumo,
        antesJson,
        depoisJson,
        hashAnterior,
        hash
      );
      db.exec('RELEASE SAVEPOINT auditoria_sp');
    } catch (erro) {
      db.exec('ROLLBACK TO SAVEPOINT auditoria_sp');
      db.exec('RELEASE SAVEPOINT auditoria_sp');
      throw erro;
    }
  }

  // Mesmo resultado de verificarIntegridadeLog, mas reaproveita uma conferência recente da mesma empresa.
  // Percorrer milhares de linhas recalculando SHA-256 a cada varredura de avisos pesa; adulteração é detectada
  // em até `maxIdadeMs` (padrão 10 min). Se a última conferência achou problema, confere de novo sempre.
  verificarIntegridadeLogEmCache(maxIdadeMs) {
    const limite = maxIdadeMs === undefined ? 600000 : maxIdadeMs;
    const agora = Date.now();
    const chave = this.chaveEmpresa();
    const guardado = this.cacheIntegridade.get(chave);
    if (guardado && guardado.resultado.integro && agora - guardado.em < limite) {
      return guardado.resultado;
    }
    const resultado = this.verificarIntegridadeLog();
    this.cacheIntegridade.set(chave, { resultado: resultado, em: agora });
    return resultado;
  }

  // Recalcula linha por linha do começo ao fim para confirmar que ninguém apagou ou alterou registros.
  // Conferência completa (sempre recalcula). Todo resultado fica guardado para a versão em cache usar depois.
  verificarIntegridadeLog() {
    const resultado = this.calcularIntegridade();
    this.cacheIntegridade.set(this.chaveEmpresa(), { resultado: resultado, em: Date.now() });
    return resultado;
  }

  calcularIntegridade() {
    const linhas = db.prepare('SELECT * FROM log_auditoria ORDER BY id ASC').all();
    let esperadoAnterior = 'INICIO';

    for (let i = 0; i < linhas.length; i++) {
      const registro = linhas[i];
      if (registro.hash_anterior !== esperadoAnterior) {
        return {
          integro: false,
          totalLinhas: linhas.length,
          linhaComProblema: registro.id,
          motivo: 'O elo com o registro anterior foi quebrado na linha #' + registro.id + '.'
        };
      }
      const recalculado = this.gerarHash({
        hashAnterior: registro.hash_anterior,
        quando: registro.quando,
        usuarioId: registro.usuario_id,
        acao: registro.acao,
        tabela: registro.tabela,
        registroId: registro.registro_id,
        resumo: registro.resumo,
        antesJson: registro.antes_json,
        depoisJson: registro.depois_json
      });
      if (registro.hash !== recalculado) {
        return {
          integro: false,
          totalLinhas: linhas.length,
          linhaComProblema: registro.id,
          motivo: 'Os dados da linha #' + registro.id + ' foram alterados fora do sistema.'
        };
      }
      esperadoAnterior = registro.hash;
    }

    return {
      integro: true,
      totalLinhas: linhas.length,
      linhaComProblema: null,
      motivo: 'Todos os registros conferem com a cadeia de hashes.'
    };
  }
}

module.exports = new Auditoria();
