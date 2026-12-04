// Abre o banco da plataforma (empresas, e-mails liberados, convites, equipe dev e sessões).
// Fica ao lado do banco padrão, em data/plataforma.db (ou no PLATAFORMA_DB).
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const bancos = require('./bancosEmpresa');

const caminho = process.env.PLATAFORMA_DB || path.join(bancos.pastaDados(), 'plataforma.db');
fs.mkdirSync(path.dirname(caminho), { recursive: true });

const db = new DatabaseSync(caminho);
db.exec('PRAGMA foreign_keys = ON');
db.exec('PRAGMA busy_timeout = 5000');
db.exec('PRAGMA synchronous = NORMAL');
db.exec(fs.readFileSync(path.join(__dirname, 'plataforma.sql'), 'utf-8'));

// Colunas novas da empresa (plano e vencimento) em bancos criados antes da cobrança.
for (const [coluna, definicao] of [
  ['plano_id', 'INTEGER REFERENCES plano(id)'],
  ['vence_em', 'TEXT'], // AAAA-MM-DD; vazio = sem vencimento
  ['limites_json', 'TEXT'], // limites combinados só com esta empresa (plano Personalizado)
  ['cobranca_cliente_id', 'TEXT'] // id do cliente no provedor de cobrança
]) {
  const existe = db.prepare('PRAGMA table_info(empresa)').all().some((c) => c.name === coluna);
  if (!existe) db.exec('ALTER TABLE empresa ADD COLUMN ' + coluna + ' ' + definicao);
}

// Foto de perfil da equipe dev (data URL pequena), igual à dos usuários das empresas.
if (!db.prepare('PRAGMA table_info(usuario_dev)').all().some((c) => c.name === 'foto')) {
  db.exec('ALTER TABLE usuario_dev ADD COLUMN foto TEXT');
}

module.exports = db;
module.exports.caminho = caminho;
