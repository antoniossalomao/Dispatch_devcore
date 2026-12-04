// Regras da plataforma: empresas, e-mails liberados pela DevCore, links de convite, equipe dev e o índice de logins.
// Cada empresa tem o próprio banco; o banco da plataforma só sabe quem é de qual empresa.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const plataforma = require('../db/plataforma');
const bancos = require('../db/bancosEmpresa');
const contexto = require('../db/contexto');
const db = require('../db/conexao');
const auditoria = require('./Auditoria');
const configuracao = require('./Configuracao');
const email = require('./Email');

const UM_DIA = 24 * 60 * 60 * 1000;

class Plataforma {
  // Endereço público do sistema para links em e-mails. Em produção exige APP_URL para impedir Host Header Injection.
  enderecoPublico(req) {
    const configurado = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (configurado) return configurado;
    const emProducao = process.env.NODE_ENV === 'production' || Boolean(process.env.WEBSITE_SITE_NAME);
    if (emProducao) {
      const erro = new Error('APP_URL não configurada em produção.');
      erro.status = 503;
      erro.mensagemPublica = 'Configuração do servidor incompleta (APP_URL). Contate o suporte.';
      throw erro;
    }
    return req.protocol + '://' + req.get('host');
  }

  // ---------- tokens de link (confirmação e convite) ----------
  novoToken() {
    return crypto.randomBytes(32).toString('base64url');
  }

  resumir(token) {
    return crypto.createHash('sha256').update(String(token)).digest('hex');
  }

  criarConvite({ tipo, empresaId, email, nome, perfil, dados, validadeMs }) {
    const token = this.novoToken();
    // Um convite novo para o mesmo e-mail e empresa cancela os anteriores que ainda não foram usados.
    plataforma
      .prepare('DELETE FROM convite WHERE tipo = ? AND email = ? AND usado_em IS NULL AND empresa_id IS ?')
      .run(tipo, email, empresaId || null);
    plataforma
      .prepare(
        'INSERT INTO convite (token_hash, tipo, empresa_id, email, nome, perfil, dados_json, expira_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        this.resumir(token),
        tipo,
        empresaId || null,
        email,
        nome || null,
        perfil || null,
        dados ? JSON.stringify(dados) : null,
        Date.now() + (validadeMs || 7 * UM_DIA)
      );
    return token;
  }

  // Devolve o convite se o token existe, não foi usado e não venceu.
  lerConvite(token, tipo) {
    if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
    const convite = plataforma
      .prepare('SELECT * FROM convite WHERE token_hash = ?')
      .get(this.resumir(token));
    if (!convite || convite.usado_em || convite.expira_em <= Date.now()) return null;
    if (tipo && convite.tipo !== tipo) return null;
    return convite;
  }

  marcarConviteUsado(token) {
    plataforma.prepare('UPDATE convite SET usado_em = ? WHERE token_hash = ?').run(Date.now(), this.resumir(token));
  }

  // ---------- e-mails liberados ----------
  emailLiberado(email) {
    return plataforma
      .prepare('SELECT * FROM email_liberado WHERE email = ? AND usado_em IS NULL')
      .get(email);
  }

  // ---------- índice de logins ----------
  indexar(empresaId, usuarioId, identificadores) {
    identificadores.filter(Boolean).forEach((identificador) => {
      plataforma
        .prepare(
          'INSERT INTO indice_usuario (identificador, empresa_id, usuario_id) VALUES (?, ?, ?) ' +
            'ON CONFLICT(identificador) DO UPDATE SET empresa_id = excluded.empresa_id, usuario_id = excluded.usuario_id'
        )
        .run(String(identificador).trim().toLowerCase(), empresaId, usuarioId);
    });
  }

  desindexarUsuario(empresaId, usuarioId) {
    plataforma.prepare('DELETE FROM indice_usuario WHERE empresa_id = ? AND usuario_id = ?').run(empresaId, usuarioId);
  }

  buscarNoIndice(identificador) {
    return plataforma
      .prepare('SELECT empresa_id, usuario_id FROM indice_usuario WHERE identificador = ?')
      .get(String(identificador).trim().toLowerCase());
  }

  emailJaCadastrado(email) {
    return Boolean(this.buscarNoIndice(email));
  }

  // ---------- empresas ----------
  empresaPorId(id) {
    const empresa = plataforma.prepare('SELECT * FROM empresa WHERE id = ?').get(Number(id));
    if (!empresa) return null;
    return Object.assign({ caminhoBanco: empresa.caminho_banco }, empresa);
  }

  // Roda a função dentro do banco da empresa.
  naEmpresa(empresa, funcao) {
    return contexto.executar({ id: empresa.id, caminhoBanco: empresa.caminho_banco }, funcao);
  }

  // Login a partir do e-mail ("maria.souza@gmail.com" vira "maria.souza", "maria.souza2"...). Vale só dentro da empresa.
  loginLivre(email) {
    const base =
      email
        .split('@')[0]
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '')
        .slice(0, 36) || 'usuario';
    let candidato = base.length >= 3 ? base : base + 'usr';
    let n = 2;
    while (db.prepare('SELECT 1 FROM usuario WHERE login = ?').get(candidato)) {
      candidato = base + n++;
    }
    return candidato;
  }

  // Cria o usuário no banco da empresa atual (precisa rodar dentro de naEmpresa) e registra na auditoria.
  inserirUsuarioNaEmpresa({ nome, email, senhaHash, perfil, documento, telefone, origem, autorId }) {
    const login = this.loginLivre(email);
    const resultado = db
      .prepare(
        'INSERT INTO usuario (nome, login, senha_hash, perfil, ativo, email, documento, telefone) VALUES (?, ?, ?, ?, 1, ?, ?, ?)'
      )
      .run(nome, login, senhaHash, perfil, email, documento || null, telefone || null);
    const id = Number(resultado.lastInsertRowid);
    auditoria.registrarLog({
      usuarioId: autorId || id,
      acao: 'criou',
      tabela: 'usuario',
      registroId: id,
      resumo: origem + ' de ' + email + ' (' + perfil + ')',
      // CPF/CNPJ e telefone ficam fora do log: ele é lido por todos os admins.
      depois: { id: id, nome: nome, login: login, perfil: perfil, ativo: 1, email: email }
    });
    return { id: id, login: login, nome: nome, perfil: perfil };
  }

  // Cria a empresa, o banco dela e o primeiro admin (o dono). Chamada depois da confirmação do e-mail.
  criarEmpresaComAdmin({ empresa, admin }) {
    const resultado = plataforma
      .prepare(
        'INSERT INTO empresa (razao_social, cnpj, segmento, email, telefone, caminho_banco) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(empresa.razaoSocial, empresa.cnpj || null, empresa.segmento || 'construtora', admin.email, empresa.telefone || null, '');
    const empresaId = Number(resultado.lastInsertRowid);
    plataforma.prepare('UPDATE empresa SET plano_id = ? WHERE id = ?').run(require('./Cobranca').planoInicialId(), empresaId);
    const pasta = path.join(bancos.pastaDados(), 'empresas', String(empresaId));
    const caminhoBanco = path.join(pasta, 'dispatch.db');
    try {
      bancos.criar(caminhoBanco);
      plataforma.prepare('UPDATE empresa SET caminho_banco = ? WHERE id = ?').run(caminhoBanco, empresaId);
      const usuario = contexto.executar({ id: empresaId, caminhoBanco: caminhoBanco }, () => {
        configuracao.salvarConfig(
          Object.assign({}, configuracao.configPadrao, {
            nomeEmpresa: empresa.razaoSocial,
            cidadeBase: '',
            documentoEmpresa: empresa.cnpj || ''
          })
        );
        return this.inserirUsuarioNaEmpresa({
          nome: admin.nome,
          email: admin.email,
          senhaHash: admin.senhaHash,
          perfil: 'admin',
          documento: admin.documento,
          telefone: admin.telefone,
          origem: 'Cadastro da empresa, dono'
        });
      });
      this.indexar(empresaId, usuario.id, [admin.email]);
      plataforma
        .prepare("UPDATE email_liberado SET usado_em = datetime('now','localtime'), empresa_id = ? WHERE email = ?")
        .run(empresaId, admin.email);
      return { empresaId: empresaId, usuario: usuario };
    } catch (erro) {
      // Desfaz o que já foi criado para o cadastro poder ser tentado de novo.
      plataforma.prepare('DELETE FROM indice_usuario WHERE empresa_id = ?').run(empresaId);
      plataforma.prepare('DELETE FROM empresa WHERE id = ?').run(empresaId);
      fs.rmSync(pasta, { recursive: true, force: true });
      throw erro;
    }
  }

  // Troca o e-mail de login de um usuário no índice (o login antigo, de bancos anteriores ao multiempresa, continua valendo).
  reindexarEmail(empresaId, usuarioId, novoEmail) {
    plataforma
      .prepare("DELETE FROM indice_usuario WHERE empresa_id = ? AND usuario_id = ? AND identificador LIKE '%@%'")
      .run(empresaId, usuarioId);
    if (novoEmail) this.indexar(empresaId, usuarioId, [novoEmail]);
  }

  // Cria o link de convite de um usuário da empresa e tenta mandar por e-mail.
  // Sempre devolve o link: se o e-mail não sair (ou não estiver configurado), quem convidou copia e envia.
  async convidarUsuario({ empresa, nome, email: emailConvidado, perfil, enderecoBase, convidadoPor }) {
    const token = this.criarConvite({
      tipo: 'usuario',
      empresaId: empresa.id,
      email: emailConvidado,
      nome: nome,
      perfil: perfil,
      validadeMs: 7 * UM_DIA
    });
    const link = enderecoBase + '/convite?token=' + token;
    const envio = await email.enviar({
      para: emailConvidado,
      assunto: 'Você foi convidado para o Dispatch de ' + empresa.razao_social,
      titulo: 'Crie o seu acesso ao Dispatch',
      paragrafos: [
        (nome ? 'Olá, ' + nome + '. ' : 'Olá. ') + convidadoPor + ' convidou você para usar o Dispatch de ' + empresa.razao_social + '.',
        'Crie a sua senha para entrar. O convite vale por 7 dias.'
      ],
      botao: 'Criar meu acesso',
      link: link
    });
    return { link: link, emailEnviado: envio.enviado };
  }

  // ---------- equipe dev ----------
  criarDev({ nome, login, senha }) {
    const hash = bcrypt.hashSync(senha, 12);
    return this.criarDevComHash({ nome, login, hash });
  }

  criarDevComHash({ nome, login, hash }) {
    const existente = plataforma.prepare('SELECT id FROM usuario_dev WHERE login = ?').get(login);
    if (existente) {
      plataforma.prepare('UPDATE usuario_dev SET senha_hash = ?, nome = ?, ativo = 1 WHERE id = ?').run(hash, nome, existente.id);
      return existente.id;
    }
    return Number(
      plataforma.prepare('INSERT INTO usuario_dev (nome, login, senha_hash) VALUES (?, ?, ?)').run(nome, login, hash).lastInsertRowid
    );
  }

  // Na hora de subir o servidor: cria o dev pedido pelo ambiente (DEV_LOGIN + DEV_SENHA_HASH), se ainda não existe.
  // Assim dá para ter o primeiro dev em produção sem rodar comando no servidor e sem guardar senha em lugar nenhum.
  // Equipe DevCore: todos entram pelo login normal e caem no painel. A senha é a do ambiente (DEV_SENHA_HASH), igual para todos.
  // DEV_LOGIN aceita um ou mais logins separados por vírgula, que se somam a esta lista.
  garantirDevDoAmbiente() {
    const extras = (process.env.DEV_LOGIN || '').split(',').map((l) => l.trim()).filter(Boolean);
    const hash = (process.env.DEV_SENHA_HASH || '').trim();
    if (!extras.length && !hash) return;
    // Avisa no log do servidor (Log Stream do Azure) quando o login dev do ambiente está incompleto ou com o hash quebrado.
    if (!extras.length || !/^\$2[aby]\$\d\d\$.{53}$/.test(hash)) {
      console.warn('DEV_LOGIN/DEV_SENHA_HASH ignorados: defina os dois e confira o hash (60 caracteres, começa com $2b$12$).');
      return;
    }
    const equipe = ['antonio', 'bruno', 'kelvin', 'joao', 'henrique', 'vinicius', 'matheus'];
    Array.from(new Set(extras.concat(equipe))).forEach((login) => {
      if (plataforma.prepare('SELECT id FROM usuario_dev WHERE login = ?').get(login)) return;
      const nome = login === 'devcore' ? 'Dev' : login.charAt(0).toUpperCase() + login.slice(1);
      this.criarDevComHash({ nome: nome, login: login, hash: hash });
      console.log('Login dev "' + login + '" criado a partir do ambiente.');
    });
    this.aplicarFotosDaEquipe();
  }

  // Nome completo e foto de perfil de quem é da equipe (client/assets/equipe/<login>-perfil.jpg).
  // Só mexe no que ainda está no padrão: nome igual ao login capitalizado e foto vazia.
  aplicarFotosDaEquipe() {
    const nomes = {
      bruno: 'Bruno dos Santos', antonio: 'Antonio Salomão', joao: 'João Vitor Fernandes', henrique: 'Henrique Dimano',
      kelvin: 'Kelvin Gomes', vinicius: 'Vinicius Lopes', matheus: 'Matheus'
    };
    const pasta = path.join(__dirname, '..', '..', '..', 'client', 'assets', 'equipe');
    Object.keys(nomes).forEach((login) => {
      try {
        const padrao = login.charAt(0).toUpperCase() + login.slice(1);
        plataforma.prepare('UPDATE usuario_dev SET nome = ? WHERE login = ? AND nome = ?').run(nomes[login], login, padrao);
        const arquivo = path.join(pasta, login + '-perfil.jpg');
        if (!fs.existsSync(arquivo)) return;
        const foto = 'data:image/jpeg;base64,' + fs.readFileSync(arquivo).toString('base64');
        plataforma.prepare("UPDATE usuario_dev SET foto = ? WHERE login = ? AND (foto IS NULL OR foto = '')").run(foto, login);
      } catch (_) {}
    });
  }

  // ---------- banco que existia antes do multiempresa ----------
  // Se a plataforma ainda não conhece nenhuma empresa e já existe um banco no caminho padrão, ele vira a empresa nº 1
  // e o admin padrão antigo (admin / admin123) é desativado.
  registrarBancoLegado() {
    if (plataforma.prepare('SELECT 1 FROM empresa LIMIT 1').get()) return;
    const caminho = path.resolve(bancos.caminhoPadrao());
    if (!fs.existsSync(caminho)) return;

    let nome = 'Empresa';
    let cnpj = null;
    try {
      const salvo = JSON.parse(fs.readFileSync(path.join(path.dirname(caminho), 'config.json'), 'utf-8'));
      nome = salvo.nomeEmpresa || nome;
      cnpj = String(salvo.documentoEmpresa || '').replace(/\D/g, '') || null;
    } catch (_) {
      nome = configuracao.configPadrao.nomeEmpresa;
    }
    const empresaId = Number(
      plataforma
        .prepare('INSERT INTO empresa (razao_social, cnpj, segmento, caminho_banco) VALUES (?, ?, ?, ?)')
        .run(nome, cnpj, 'construtora', caminho).lastInsertRowid
    );
    const banco = bancos.abrir(caminho);
    banco.prepare('SELECT id, login, email, senha_hash, ativo FROM usuario').all().forEach((u) => {
      if (u.login === 'admin' && bcrypt.compareSync('admin123', u.senha_hash)) {
        // Senha padrão conhecida: desativa o login e troca a senha por uma que ninguém sabe.
        banco
          .prepare('UPDATE usuario SET ativo = 0, senha_hash = ? WHERE id = ?')
          .run(bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 10), u.id);
        return;
      }
      this.indexar(empresaId, u.id, [u.login, u.email]);
    });
  }

  iniciar() {
    this.registrarBancoLegado();
    this.garantirDevDoAmbiente();
    require('./Cobranca').semearPlanos();
    require('./FotosDemo').aplicar(db);
  }
}

module.exports = new Plataforma();
