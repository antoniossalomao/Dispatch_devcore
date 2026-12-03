// Fotos de perfil (pessoas fictícias, ilustrações do DiceBear "personas", CC0) dos usuários da Construtora Aguapeí
// de demonstração. Só preenche quem ainda não tem foto, então nunca sobrescreve uma foto escolhida pelo usuário.
// A equipe dev (outro banco) não é tocada.
const fs = require('fs');
const path = require('path');

const PASTA = path.join(__dirname, '..', 'db', 'fotos-demo');

class FotosDemo {
  // Foto de um login de demonstração, como data URL (ou null se não houver arquivo).
  foto(login) {
    const arquivo = path.join(PASTA, String(login || '').replace(/[^a-z.]/g, '') + '.jpg');
    if (!fs.existsSync(arquivo)) return null;
    return 'data:image/jpeg;base64,' + fs.readFileSync(arquivo).toString('base64');
  }

  aplicar(conexao) {
    try {
      const sem = conexao.prepare("SELECT login FROM usuario WHERE foto IS NULL OR foto = ''").all();
      const gravar = conexao.prepare('UPDATE usuario SET foto = ? WHERE login = ?');
      sem.forEach((u) => {
        const foto = this.foto(u.login);
        if (foto) gravar.run(foto, u.login);
      });
    } catch (erro) {
      console.warn('Fotos de demonstração não aplicadas:', erro.message);
    }
  }
}

module.exports = new FotosDemo();
