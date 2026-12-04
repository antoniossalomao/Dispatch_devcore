// Guarda os logins ativos dentro do SQLite para ninguém perder a sessão se o servidor reiniciar
// e permitir encerrar sessões na hora quando um usuário é bloqueado ou troca a senha.
const session = require('express-session');
const db = require('../db/plataforma');
const contexto = require('../db/contexto');

class SqliteSessionStore extends session.Store {
  constructor(conexao, opcoes = {}) {
    super();
    this.db = conexao;
    this.ttlMs = opcoes.ttlMs || 1000 * 60 * 60 * 8;

    // Faxina automática a cada 15 minutos para apagar sessões antigas que já venceram.
    this.timerLimpeza = setInterval(() => {
      this.limparExpiradas();
    }, 15 * 60 * 1000);
    // O .unref() avisa o Node para não segurar o processo aberto só por causa desse timer na hora de fechar.
    if (this.timerLimpeza.unref) this.timerLimpeza.unref();
  }

  get(sid, cb) {
    try {
      const linha = this.db
        .prepare('SELECT dados, expira_em FROM sessao WHERE sid = ?')
        .get(sid);
      if (!linha) return cb(null, null);

      if (linha.expira_em <= Date.now()) {
        this.db.prepare('DELETE FROM sessao WHERE sid = ?').run(sid);
        return cb(null, null);
      }
      return cb(null, JSON.parse(linha.dados));
    } catch (erro) {
      return cb(erro);
    }
  }

  set(sid, sess, cb) {
    try {
      const expiraEm =
        sess && sess.cookie && sess.cookie.expires
          ? new Date(sess.cookie.expires).getTime()
          : Date.now() + this.ttlMs;
      const uid =
        sess && sess.usuario && Number.isInteger(Number(sess.usuario.id))
          ? Number(sess.usuario.id)
          : null;
      const empresaId = sess && sess.usuario && sess.usuario.empresaId ? Number(sess.usuario.empresaId) : null;
      const dadosJson = JSON.stringify(sess);

      this.db
        .prepare(
          'INSERT INTO sessao (sid, empresa_id, usuario_id, dados, expira_em) VALUES (?, ?, ?, ?, ?) ' +
            'ON CONFLICT(sid) DO UPDATE SET empresa_id = excluded.empresa_id, usuario_id = excluded.usuario_id, dados = excluded.dados, expira_em = excluded.expira_em'
        )
        .run(sid, empresaId, uid, dadosJson, expiraEm);
      if (cb) cb(null);
    } catch (erro) {
      if (cb) cb(erro);
    }
  }

  destroy(sid, cb) {
    try {
      this.db.prepare('DELETE FROM sessao WHERE sid = ?').run(sid);
      if (cb) cb(null);
    } catch (erro) {
      if (cb) cb(erro);
    }
  }

  touch(sid, sess, cb) {
    // O express-session chama touch em TODA requisição. Gravar no banco a cada uma é caro (no Azure o banco fica num
    // disco de rede) e quase sempre grava o mesmo valor. Regrava no máximo 1 vez a cada 5 minutos por sessão.
    const agora = Date.now();
    if (!this.ultimoToque) this.ultimoToque = new Map();
    const anterior = this.ultimoToque.get(sid);
    if (anterior && agora - anterior < 300000) {
      if (cb) cb(null);
      return;
    }
    this.ultimoToque.set(sid, agora);
    if (this.ultimoToque.size > 5000) this.ultimoToque.clear();
    try {
      const expiraEm =
        sess && sess.cookie && sess.cookie.expires
          ? new Date(sess.cookie.expires).getTime()
          : Date.now() + this.ttlMs;
      this.db.prepare('UPDATE sessao SET expira_em = ? WHERE sid = ?').run(expiraEm, sid);
      if (cb) cb(null);
    } catch (erro) {
      if (cb) cb(erro);
    }
  }

  limparExpiradas() {
    try {
      this.db.prepare('DELETE FROM sessao WHERE expira_em <= ?').run(Date.now());
    } catch (_) {
      // Se o banco já fechou durante o desligamento ou nos testes, apenas ignora.
    }
  }

  // Derruba todas as sessões de um usuário da empresa da requisição atual
  // (opcionalmente mantendo a sessão atual se ele mesmo trocou a senha).
  revogarPorUsuario(usuarioId, excetoSid) {
    const uid = Number(usuarioId);
    if (!Number.isInteger(uid) || uid <= 0) return;
    const empresa = contexto.atual();
    const empresaId = empresa ? empresa.id : null;

    if (excetoSid) {
      this.db
        .prepare('DELETE FROM sessao WHERE empresa_id IS ? AND usuario_id = ? AND sid != ?')
        .run(empresaId, uid, excetoSid);
    } else {
      this.db.prepare('DELETE FROM sessao WHERE empresa_id IS ? AND usuario_id = ?').run(empresaId, uid);
    }
  }

  // Derruba todas as sessões de uma empresa (quando a DevCore a desativa).
  revogarPorEmpresa(empresaId) {
    this.db.prepare('DELETE FROM sessao WHERE empresa_id = ?').run(Number(empresaId));
  }
}

module.exports = new SqliteSessionStore(db);
module.exports.SqliteSessionStore = SqliteSessionStore;
