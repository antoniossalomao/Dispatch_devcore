// Mantido por compatibilidade: as colunas email, documento e telefone agora são garantidas ao abrir o banco de
// cada empresa (db/bancosEmpresa.js). Quem importa este arquivo recebe a mesma conexão do conexao.js.
module.exports = require('./conexao');
