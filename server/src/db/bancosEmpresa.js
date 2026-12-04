// Abre (e guarda aberto) o arquivo SQLite de cada empresa e cria o banco de uma empresa nova.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const abertos = new Map();

// As colunas email, documento e telefone vieram depois da primeira versão; bancos antigos ganham as que faltam.
function garantirColunasUsuario(db) {
  const existentes = db.prepare('PRAGMA table_info(usuario)').all().map((coluna) => coluna.name);
  [
    ['email', 'TEXT'],
    ['documento', 'TEXT'],
    ['telefone', 'TEXT'],
    ['foto', 'TEXT']
  ].forEach(([nome, tipo]) => {
    if (!existentes.includes(nome)) db.exec('ALTER TABLE usuario ADD COLUMN ' + nome + ' ' + tipo);
  });
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_usuario_email ON usuario (email) WHERE email IS NOT NULL');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_usuario_documento ON usuario (documento) WHERE documento IS NOT NULL');
}

function configurar(db) {
  // No SQLite a conferência de chave estrangeira vem desligada; ligando, o banco barra IDs que não existem.
  db.exec('PRAGMA foreign_keys = ON');
  // Se dois pedidos gravarem ao mesmo tempo, espera até 5 s antes de dar erro de ocupado.
  db.exec('PRAGMA busy_timeout = 5000');
  // Desempenho em disco de rede (Azure): cache de 32 MB, menos esperas de gravação e temporários em memória.
  db.exec('PRAGMA cache_size = -32000');
  db.exec('PRAGMA synchronous = NORMAL');
  db.exec('PRAGMA temp_store = MEMORY');
}

function abrir(caminho) {
  const chave = path.resolve(caminho);
  if (abertos.has(chave)) return abertos.get(chave);
  if (!fs.existsSync(chave)) {
    throw new Error('Banco da empresa não encontrado em: ' + chave);
  }
  const db = new DatabaseSync(chave);
  configurar(db);
  garantirColunasUsuario(db);
  abertos.set(chave, db);
  return db;
}

// Cria o arquivo de uma empresa nova com todas as tabelas (o schema.sql é o mesmo de sempre).
function criar(caminho) {
  const chave = path.resolve(caminho);
  fs.mkdirSync(path.dirname(chave), { recursive: true });
  const db = new DatabaseSync(chave);
  configurar(db);
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8'));
  db.close();
  return chave;
}

function caminhoPadrao() {
  return process.env.DB_CAMINHO || path.join(__dirname, '..', '..', 'data', 'dispatch.db');
}

// Pasta onde ficam a plataforma e as empresas (ao lado do banco padrão, para os testes ficarem isolados).
function pastaDados() {
  return path.dirname(path.resolve(caminhoPadrao()));
}

module.exports = { abrir, criar, caminhoPadrao, pastaDados, garantirColunasUsuario };
