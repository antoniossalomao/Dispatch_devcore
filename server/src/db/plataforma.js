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

module.exports = db;
module.exports.caminho = caminho;
