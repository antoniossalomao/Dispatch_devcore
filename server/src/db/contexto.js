// Guarda, para cada requisição, de qual empresa ela é. O servidor abre um banco SQLite por empresa
// e o conexao.js escolhe o banco certo olhando este contexto, então nenhuma consulta precisa filtrar por empresa
// (e uma empresa nunca enxerga os dados de outra).
const { AsyncLocalStorage } = require('node:async_hooks');

const armazenamento = new AsyncLocalStorage();

module.exports = {
  // Roda a função "dentro" da empresa. empresa = { id, caminhoBanco } ou null (requisição sem empresa, ex.: dev).
  executar(empresa, funcao) {
    return armazenamento.run({ empresa: empresa || null, requisicao: true }, funcao);
  },
  atual() {
    const contexto = armazenamento.getStore();
    return contexto ? contexto.empresa : null;
  },
  // true quando o código roda dentro de uma requisição do servidor (e não num script, como o seed).
  emRequisicao() {
    const contexto = armazenamento.getStore();
    return Boolean(contexto && contexto.requisicao);
  }
};
