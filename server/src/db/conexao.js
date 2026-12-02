// O servidor na nuvem costuma rodar em UTC, o que deixava todos os horários 3 h adiantados.
// Fixa o fuso do Brasil (a menos que o ambiente já defina TZ); vale para o Date do JavaScript e para o 'localtime' do SQLite.
process.env.TZ = process.env.TZ || 'America/Sao_Paulo';

// Abre a conexão com o SQLite para todas as consultas do servidor.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

class ConexaoBanco {
  constructor() {
    const caminhoPadrao = path.join(__dirname, '..', '..', 'data', 'dispatch.db');
    this.caminho = process.env.DB_CAMINHO || caminhoPadrao;
  }

  conectar() {
    if (!fs.existsSync(this.caminho)) {
      console.log('Banco não encontrado em: ' + this.caminho);
      console.log('Rode antes o comando: npm run criar-banco');
      process.exit(1);
    }

    const db = new DatabaseSync(this.caminho);

    // No SQLite a conferência de chave estrangeira vem desligada por padrão.
    // Ligando aqui, o banco barra registros ligados a um ID que não existe.
    db.exec('PRAGMA foreign_keys = ON');

    // Se dois pedidos tentarem gravar ao mesmo tempo, espera até 5 segundos antes de dar erro de ocupado.
    db.exec('PRAGMA busy_timeout = 5000');

    // Desempenho (principalmente no Azure, onde o arquivo fica em disco de rede):
    // - cache_size negativo = KB: 32 MB de cache guardam o banco inteiro na memória e evitam reler o disco;
    // - synchronous NORMAL: menos esperas de gravação no disco (o risco só existe em queda de energia no meio de uma gravação);
    // - temp_store em memória: ordenações e índices temporários não vão para o disco.
    db.exec('PRAGMA cache_size = -32000');
    db.exec('PRAGMA synchronous = NORMAL');
    db.exec('PRAGMA temp_store = MEMORY');

    return db;
  }
}

module.exports = new ConexaoBanco().conectar();
