// O servidor atende várias empresas, cada uma com o seu banco SQLite. Quem importa este arquivo continua usando
// db.prepare(...) e db.exec(...) como sempre: a chamada vai para o banco da empresa da requisição atual (db/contexto.js).
// Fora de uma requisição (scripts como o seed, testes) usa o banco padrão do DB_CAMINHO.
//
// O servidor Express roda sempre dentro de uma requisição; se uma rota da empresa for chamada sem empresa no contexto
// (ex.: sessão de dev), o acesso é negado em vez de cair num banco por engano.
// O fuso do Brasil vem fixo: o servidor na nuvem costuma rodar em UTC e os horários ficavam 3 h adiantados.
process.env.TZ = process.env.TZ || 'America/Sao_Paulo';

const contexto = require('./contexto');
const bancos = require('./bancosEmpresa');

function bancoAtual() {
  const empresa = contexto.atual();
  if (empresa) return bancos.abrir(empresa.caminhoBanco);
  if (contexto.emRequisicao()) {
    throw new Error('Esta requisição não pertence a nenhuma empresa.');
  }
  const padrao = bancos.caminhoPadrao();
  try {
    return bancos.abrir(padrao);
  } catch (erro) {
    console.log('Banco não encontrado em: ' + padrao);
    console.log('Rode antes o comando: npm run criar-banco');
    process.exit(1);
  }
}

module.exports = new Proxy(
  {},
  {
    get(_alvo, propriedade) {
      const real = bancoAtual();
      const valor = real[propriedade];
      return typeof valor === 'function' ? valor.bind(real) : valor;
    }
  }
);
