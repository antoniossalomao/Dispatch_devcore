// Cria (ou troca a senha de) um login da equipe DevCore, com uma senha forte gerada na hora.
// Uso: npm run criar-dev -- <login> ["Nome"]
// A senha aparece uma única vez no terminal e não fica salva em lugar nenhum (só o hash, no banco da plataforma).
// Para produção sem acesso ao terminal do servidor, copie as duas linhas DEV_LOGIN e DEV_SENHA_HASH que aparecem
// no fim para as configurações do ambiente: o servidor cria o dev sozinho ao subir.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const login = (process.argv[2] || 'dev').trim();
const nome = (process.argv[3] || 'Dev DevCore').trim();
if (!/^[a-zA-Z0-9._-]{3,40}$/.test(login)) {
  console.log('Login inválido: use de 3 a 40 letras, números, ponto, hífen ou sublinhado.');
  process.exit(1);
}

// 24 caracteres sorteados de um alfabeto sem letras parecidas (0/O, 1/l/I), com maiúsculas, minúsculas, números e símbolos.
const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#$%*+-=?@';
let senha = '';
while (senha.length < 24) senha += alfabeto[crypto.randomInt(alfabeto.length)];

const hash = bcrypt.hashSync(senha, 12);
const plataforma = require('../services/Plataforma');
plataforma.criarDevComHash({ nome: nome, login: login, hash: hash });

console.log('Login da equipe DevCore pronto.');
console.log('  login: ' + login);
console.log('  senha: ' + senha);
console.log('');
console.log('Guarde a senha agora (ela não é mostrada de novo). Para criar este login em outro ambiente, use:');
console.log('  DEV_LOGIN=' + login);
console.log("  DEV_SENHA_HASH='" + hash + "'");
