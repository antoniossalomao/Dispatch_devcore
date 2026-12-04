// Painel da equipe DevCore: empresas clientes, e-mails liberados para cadastro, convite do admin de uma empresa,
// e as coisas internas de cada empresa (banco, backup e integridade da auditoria), que o admin da empresa não vê.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const db = require('../db/conexao');
const plataformaDb = require('../db/plataforma');
const plataforma = require('../services/Plataforma');
const auditoria = require('../services/Auditoria');
const sessionStore = require('../services/SessionStore');
const validador = require('../regras/validacao');
const datas = require('../regras/datas');
const cobranca = require('../services/Cobranca');

class ControladorPlataforma {
  // ---------- e-mails liberados ----------
  listarEmails(req, res) {
    const emails = plataformaDb
      .prepare(
        'SELECT e.id, e.email, e.observacao, e.criado_por, e.criado_em, e.usado_em, p.razao_social AS empresa ' +
          'FROM email_liberado e LEFT JOIN empresa p ON p.id = e.empresa_id ORDER BY e.id DESC'
      )
      .all();
    res.json({ emails: emails });
  }

  liberarEmail(req, res) {
    const emailLiberado = validador.lerEmail(req.body && req.body.email);
    if (!emailLiberado) return res.status(400).json({ erro: 'Informe um e-mail válido.' });
    const observacao = validador.lerTexto(req.body && req.body.observacao).slice(0, 200);
    if (plataforma.emailJaCadastrado(emailLiberado)) {
      return res.status(400).json({ erro: 'Já existe uma conta com esse e-mail.' });
    }
    if (plataformaDb.prepare('SELECT 1 FROM email_liberado WHERE email = ?').get(emailLiberado)) {
      return res.status(400).json({ erro: 'Esse e-mail já está liberado.' });
    }
    plataformaDb
      .prepare('INSERT INTO email_liberado (email, observacao, criado_por) VALUES (?, ?, ?)')
      .run(emailLiberado, observacao || null, req.session.usuario.login);
    res.status(201).json({ mensagem: emailLiberado + ' liberado para cadastro.' });
  }

  removerEmail(req, res) {
    const id = validador.lerIdPositivo(req.params.id);
    if (!id) return res.status(400).json({ erro: 'ID inválido.' });
    const resultado = plataformaDb
      .prepare('DELETE FROM email_liberado WHERE id = ? AND usado_em IS NULL')
      .run(id);
    if (!resultado.changes) {
      return res.status(404).json({ erro: 'E-mail não encontrado ou já usado em um cadastro.' });
    }
    res.json({ mensagem: 'Liberação removida.' });
  }

  // ---------- empresas ----------
  tamanhoKb(caminho) {
    return fs.existsSync(caminho) ? Math.round((fs.statSync(caminho).size / 1024) * 10) / 10 : 0;
  }

  resumirEmpresa(empresa) {
    let contagens = { usuarios: 0, admins: 0, colaboradores: 0, alojamentos: 0, veiculos: 0 };
    try {
      contagens = plataforma.naEmpresa(empresa, () => ({
        usuarios: db.prepare('SELECT COUNT(*) AS t FROM usuario WHERE ativo = 1').get().t,
        admins: db.prepare("SELECT COUNT(*) AS t FROM usuario WHERE ativo = 1 AND perfil = 'admin'").get().t,
        colaboradores: db.prepare('SELECT COUNT(*) AS t FROM pessoa WHERE ativo = 1').get().t,
        alojamentos: db.prepare('SELECT COUNT(*) AS t FROM alojamento WHERE ativo = 1').get().t,
        veiculos: db.prepare('SELECT COUNT(*) AS t FROM veiculo WHERE ativo = 1').get().t
      }));
    } catch (erro) {
      console.error('Não foi possível ler a empresa ' + empresa.id + ':', erro.message);
    }
    return {
      id: empresa.id,
      razaoSocial: empresa.razao_social,
      cnpj: empresa.cnpj,
      segmento: empresa.segmento,
      email: empresa.email,
      ativa: empresa.ativa === 1,
      planoId: empresa.plano_id || null,
      vencimento: empresa.vence_em || null,
      limites: (() => { try { return JSON.parse(empresa.limites_json || 'null'); } catch (_) { return null; } })(),
      situacao: cobranca.situacao(empresa),
      criadaEm: empresa.criada_em,
      tamanhoKb: this.tamanhoKb(empresa.caminho_banco),
      contagens: contagens
    };
  }

  listarEmpresas(req, res) {
    const empresas = plataformaDb.prepare('SELECT * FROM empresa ORDER BY id').all();
    res.json({ empresas: empresas.map((e) => this.resumirEmpresa(e)) });
  }

  empresaDaRota(req, res) {
    const id = validador.lerIdPositivo(req.params.id);
    const empresa = id ? plataforma.empresaPorId(id) : null;
    if (!empresa) {
      res.status(404).json({ erro: 'Empresa não encontrada.' });
      return null;
    }
    return empresa;
  }

  // Suporte: abre o sistema da empresa como o primeiro admin ativo, guardando quem é o dev para poder voltar.
  entrarNaEmpresa(req, res, next) {
    const empresa = this.empresaDaRota(req, res);
    if (!empresa) return;
    const dev = req.session.usuario;
    let admin = null;
    const banco = new DatabaseSync(empresa.caminho_banco);
    try {
      admin = banco.prepare("SELECT id, nome, login, perfil FROM usuario WHERE perfil = 'admin' AND ativo = 1 ORDER BY id LIMIT 1").get();
    } finally {
      banco.close();
    }
    if (!admin) return res.status(409).json({ erro: 'Essa empresa não tem admin ativo.' });
    plataforma.naEmpresa(empresa, () => {
      auditoria.registrarLog({
        usuarioId: admin.id,
        acao: 'alterou',
        tabela: 'usuario',
        registroId: admin.id,
        resumo: 'Acesso de suporte DevCore iniciado por ' + dev.nome + ' (@' + dev.login + ')'
      });
    });
    req.session.regenerate((erro) => {
      if (erro) return next(erro);
      req.session.entrouEm = Date.now();
      req.session.ultimaAtividade = Date.now();
      req.session.suporteDev = { id: dev.id, nome: dev.nome, login: dev.login };
      req.session.usuario = { id: admin.id, nome: admin.nome, login: admin.login, perfil: admin.perfil, empresaId: empresa.id };
      req.session.save((e) => (e ? next(e) : res.json({ destino: '/resumo' })));
    });
  }

  alterarAtiva(req, res) {
    const empresa = this.empresaDaRota(req, res);
    if (!empresa) return;
    const ativa = req.body && req.body.ativa ? 1 : 0;
    plataformaDb.prepare('UPDATE empresa SET ativa = ? WHERE id = ?').run(ativa, empresa.id);
    if (!ativa) sessionStore.revogarPorEmpresa(empresa.id);
    res.json({ mensagem: ativa ? 'Empresa reativada.' : 'Empresa desativada. Quem estava logado foi desconectado.' });
  }

  // Convida o admin (dono ou gestor) de uma empresa que já existe, por exemplo a empresa de demonstração.
  async convidarAdmin(req, res, next) {
    try {
      const empresa = this.empresaDaRota(req, res);
      if (!empresa) return;
      const nome = validador.lerTexto(req.body && req.body.nome);
      const emailConvidado = validador.lerEmail(req.body && req.body.email);
      if (nome === '' || !emailConvidado) return res.status(400).json({ erro: 'Preencha o nome e um e-mail válido.' });
      if (plataforma.emailJaCadastrado(emailConvidado)) {
        return res.status(400).json({ erro: 'Já existe uma conta com esse e-mail.' });
      }
      const resultado = await plataforma.convidarUsuario({
        empresa: empresa,
        nome: nome,
        email: emailConvidado,
        perfil: 'admin',
        enderecoBase: plataforma.enderecoPublico(req),
        convidadoPor: 'A equipe DevCore'
      });
      res.status(201).json({
        mensagem: resultado.emailEnviado
          ? 'Convite enviado para ' + emailConvidado + '.'
          : 'Convite criado. Copie o link e envie para ' + emailConvidado + '.',
        link: resultado.link,
        emailEnviado: resultado.emailEnviado
      });
    } catch (erro) {
      next(erro);
    }
  }

  // ---------- planos e cobrança ----------
  listarPlanos(req, res) {
    res.json({
      cobrancaAtiva: cobranca.ativa(),
      planos: plataformaDb.prepare('SELECT * FROM plano ORDER BY id').all()
    });
  }

  lerLimite(valor) {
    if (valor === null || valor === '' || valor === undefined) return null;
    const n = Number(valor);
    return Number.isInteger(n) && n >= 0 && n <= 1000000 ? n : undefined;
  }

  salvarPlano(req, res) {
    const d = req.body || {};
    const nome = validador.lerTexto(d.nome).slice(0, 60);
    if (nome === '') return res.status(400).json({ erro: 'Informe o nome do plano.' });
    const campos = ['limite_usuarios', 'limite_colaboradores', 'limite_veiculos', 'limite_alojamentos'];
    const limites = campos.map((c) => this.lerLimite(d[c]));
    if (limites.includes(undefined)) return res.status(400).json({ erro: 'Limites devem ser números inteiros ou vazios (sem limite).' });
    const preco = Number(d.preco_centavos);
    if (!Number.isInteger(preco) || preco < 0 || preco > 100000000) return res.status(400).json({ erro: 'Preço inválido.' });
    const id = req.params.id ? validador.lerIdPositivo(req.params.id) : null;
    const valores = [nome, preco, ...limites, d.ia ? 1 : 0, d.telegram ? 1 : 0];
    try {
      if (id) {
        const r = plataformaDb.prepare('UPDATE plano SET nome = ?, preco_centavos = ?, limite_usuarios = ?, limite_colaboradores = ?, limite_veiculos = ?, limite_alojamentos = ?, ia = ?, telegram = ? WHERE id = ?').run(...valores, id);
        if (!r.changes) return res.status(404).json({ erro: 'Plano não encontrado.' });
        return res.json({ mensagem: 'Plano atualizado.' });
      }
      plataformaDb.prepare('INSERT INTO plano (nome, preco_centavos, limite_usuarios, limite_colaboradores, limite_veiculos, limite_alojamentos, ia, telegram) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(...valores);
      res.status(201).json({ mensagem: 'Plano criado.' });
    } catch (erro) {
      res.status(400).json({ erro: 'Já existe um plano com esse nome.' });
    }
  }

  // Plano, vencimento e limites combinados (Personalizado) de uma empresa.
  definirPlanoDaEmpresa(req, res) {
    const empresa = this.empresaDaRota(req, res);
    if (!empresa) return;
    const d = req.body || {};
    let planoId = null;
    if (d.planoId) {
      planoId = validador.lerIdPositivo(d.planoId);
      if (!planoId || !plataformaDb.prepare('SELECT 1 FROM plano WHERE id = ?').get(planoId)) {
        return res.status(400).json({ erro: 'Plano inválido.' });
      }
    }
    const vencimento = validador.lerTexto(d.vencimento);
    if (vencimento !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(vencimento)) {
      return res.status(400).json({ erro: 'Vencimento no formato AAAA-MM-DD.' });
    }
    let limitesJson = null;
    if (d.limites && typeof d.limites === 'object') {
      const lim = {};
      for (const chave of ['usuarios', 'colaboradores', 'veiculos', 'alojamentos']) {
        if (Object.prototype.hasOwnProperty.call(d.limites, chave)) {
          const v = this.lerLimite(d.limites[chave]);
          if (v === undefined) return res.status(400).json({ erro: 'Limites devem ser números inteiros ou vazios.' });
          lim[chave] = v;
        }
      }
      limitesJson = Object.keys(lim).length ? JSON.stringify(lim) : null;
    }
    plataformaDb
      .prepare('UPDATE empresa SET plano_id = ?, vence_em = ?, limites_json = ? WHERE id = ?')
      .run(planoId, vencimento || null, limitesJson, empresa.id);
    res.json({ mensagem: 'Plano da empresa atualizado.' });
  }

  // ---------- visão geral, contas e banco (painel) ----------
  empresasComBanco(fn) {
    return plataformaDb.prepare('SELECT * FROM empresa ORDER BY id').all().map((e) => {
      try {
        return fn(e);
      } catch (erro) {
        return { empresaId: e.id, razaoSocial: e.razao_social, erro: erro.message };
      }
    });
  }

  resumoGeral(req, res) {
    const empresas = plataformaDb.prepare('SELECT * FROM empresa ORDER BY id').all().map((e) => this.resumirEmpresa(e));
    const planos = plataformaDb.prepare('SELECT id, nome, preco_centavos FROM plano').all();
    const soma = (campo) => empresas.reduce((t, e) => t + (e.contagens[campo] || 0), 0);
    const receita = empresas
      .filter((e) => e.ativa)
      .reduce((t, e) => t + ((planos.find((p) => p.id === e.planoId) || {}).preco_centavos || 0), 0);
    const emails = plataformaDb.prepare('SELECT COUNT(*) AS t, SUM(usado_em IS NULL) AS livres FROM email_liberado').get();
    // Séries dos gráficos: atividade (alterações registradas) dos últimos 14 dias em todas as empresas e cadastros por mês.
    const dia = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const dias = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dias.push(dia(d));
    }
    const porDia = Object.fromEntries(dias.map((d) => [d, 0]));
    plataformaDb.prepare('SELECT * FROM empresa').all().forEach((e) => {
      try {
        plataforma.naEmpresa(e, () => {
          db.prepare('SELECT substr(quando, 1, 10) AS d, COUNT(*) AS t FROM log_auditoria WHERE quando >= ? GROUP BY d').all(dias[0]).forEach((l) => {
            if (l.d in porDia) porDia[l.d] += l.t;
          });
        });
      } catch (_) {}
    });
    const meses = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      meses.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
    }
    const cadastrosPorMes = meses.map((m) => ({ mes: m, total: empresas.filter((e) => String(e.criadaEm || '').startsWith(m)).length }));
    const porPlano = planos
      .map((p) => ({ nome: p.nome, total: empresas.filter((e) => e.planoId === p.id).length }))
      .concat([{ nome: 'Sem plano', total: empresas.filter((e) => !e.planoId).length }])
      .filter((x) => x.total > 0);
    const hoje = dia(new Date());
    const em7 = new Date();
    em7.setDate(em7.getDate() + 7);
    const alertas = [];
    empresas.forEach((e) => {
      if (!e.ativa) return;
      if (e.situacao && e.situacao.estado === 'suspensa') alertas.push({ nivel: 'erro', texto: e.razaoSocial + ': plano suspenso por atraso.' });
      else if (e.situacao && e.situacao.estado === 'tolerancia') alertas.push({ nivel: 'atencao', texto: e.razaoSocial + ': pagamento atrasado há ' + e.situacao.diasAtraso + ' dia(s).' });
      else if (e.vencimento && e.vencimento >= hoje && e.vencimento <= dia(em7)) alertas.push({ nivel: 'atencao', texto: e.razaoSocial + ': vence em ' + e.vencimento.split('-').reverse().join('/') + '.' });
      if (e.contagens.admins === 0) alertas.push({ nivel: 'erro', texto: e.razaoSocial + ': sem administrador ativo.' });
    });
    if (Number(emails.livres || 0) > 0) alertas.push({ nivel: 'info', texto: Number(emails.livres) + ' e-mail(s) liberado(s) aguardando cadastro.' });
    const topEmpresas = empresas
      .map((e) => ({ razaoSocial: e.razaoSocial, colaboradores: e.contagens.colaboradores, veiculos: e.contagens.veiculos, alojamentos: e.contagens.alojamentos, usuarios: e.contagens.usuarios, tamanhoKb: e.tamanhoKb }))
      .sort((a, b) => b.colaboradores + b.veiculos + b.alojamentos - (a.colaboradores + a.veiculos + a.alojamentos))
      .slice(0, 6);
    res.json({
      atividade: dias.map((d) => ({ dia: d, total: porDia[d] })),
      cadastrosPorMes: cadastrosPorMes,
      porPlano: porPlano,
      alertas: alertas,
      topEmpresas: topEmpresas,
      empresas: empresas.length,
      ativas: empresas.filter((e) => e.ativa).length,
      usuarios: soma('usuarios'),
      colaboradores: soma('colaboradores'),
      veiculos: soma('veiculos'),
      alojamentos: soma('alojamentos'),
      bancoKb: Math.round(empresas.reduce((t, e) => t + e.tamanhoKb, 0) * 10) / 10,
      receitaMensalCentavos: receita,
      cobrancaAtiva: cobranca.ativa(),
      comAtraso: empresas.filter((e) => e.situacao && e.situacao.estado !== 'em_dia').length,
      semPlano: empresas.filter((e) => !e.planoId).length,
      emailsAguardando: Number(emails.livres || 0),
      recentes: empresas.slice(-5).reverse().map((e) => ({ id: e.id, razaoSocial: e.razaoSocial, criadaEm: e.criadaEm, planoId: e.planoId }))
    });
  }

  listarContas(req, res) {
    const devs = plataformaDb.prepare('SELECT id, nome, login, ativo FROM usuario_dev ORDER BY id').all();
    const contas = [];
    this.empresasComBanco((e) =>
      plataforma.naEmpresa(e, () => {
        db.prepare('SELECT id, nome, login, email, perfil, ativo FROM usuario ORDER BY id').all().forEach((u) => {
          contas.push({ empresaId: e.id, empresa: e.razao_social, empresaAtiva: e.ativa === 1, id: u.id, nome: u.nome, login: u.login, email: u.email || '', perfil: u.perfil, ativo: u.ativo === 1 });
        });
        return null;
      })
    );
    res.json({ contas: contas, devs: devs.map((d) => ({ id: d.id, nome: d.nome, login: d.login, ativo: d.ativo === 1 })) });
  }

  alterarContaAtiva(req, res) {
    const empresa = this.empresaDaRota(req, res);
    if (!empresa) return;
    const uid = validador.lerIdPositivo(req.params.uid);
    if (!uid) return res.status(400).json({ erro: 'Conta inválida.' });
    const ativo = req.body && req.body.ativo ? 1 : 0;
    const resultado = plataforma.naEmpresa(empresa, () => {
      const u = db.prepare('SELECT id, perfil, ativo FROM usuario WHERE id = ?').get(uid);
      if (!u) return { status: 404, erro: 'Conta não encontrada.' };
      if (!ativo && u.perfil === 'admin') {
        const outros = db.prepare("SELECT COUNT(*) AS t FROM usuario WHERE perfil = 'admin' AND ativo = 1 AND id <> ?").get(uid).t;
        if (outros === 0) return { status: 409, erro: 'Não dá para desativar o único admin ativo da empresa.' };
      }
      db.prepare('UPDATE usuario SET ativo = ? WHERE id = ?').run(ativo, uid);
      if (!ativo) sessionStore.revogarPorUsuario(uid);
      return { status: 200 };
    });
    if (resultado.status !== 200) return res.status(resultado.status).json({ erro: resultado.erro });
    res.json({ mensagem: ativo ? 'Conta reativada.' : 'Conta desativada. O acesso é cortado na hora.' });
  }

  bancoGeral(req, res) {
    const tamanho = (c) => this.tamanhoKb(c);
    const empresas = this.empresasComBanco((e) =>
      plataforma.naEmpresa(e, () => {
        const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all()
          .map((t) => ({ nome: t.name, linhas: db.prepare('SELECT COUNT(*) AS t FROM "' + t.name + '"').get().t }));
        const integro = db.prepare('PRAGMA integrity_check').get();
        const log = auditoria.verificarIntegridadeLog();
        return {
          empresaId: e.id,
          razaoSocial: e.razao_social,
          ativa: e.ativa === 1,
          arquivo: path.basename(e.caminho_banco),
          tamanhoKb: tamanho(e.caminho_banco),
          walKb: tamanho(e.caminho_banco + '-wal'),
          tabelas: tabelas,
          registros: tabelas.reduce((t, x) => t + x.linhas, 0),
          integridadeBanco: Object.values(integro)[0] === 'ok',
          integridadeLog: log
        };
      })
    );
    res.json({ empresas: empresas });
  }

  // ---------- coisas internas de cada empresa ----------
  consultarBanco(req, res) {
    const empresa = this.empresaDaRota(req, res);
    if (!empresa) return;
    const dados = plataforma.naEmpresa(empresa, () => {
      const contar = (tabela) => db.prepare('SELECT COUNT(*) AS t FROM ' + tabela).get().t;
      return {
        totalTabelas: db
          .prepare("SELECT COUNT(*) AS total FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
          .get().total,
        contagens: {
          usuarios: contar('usuario'),
          colaboradores: contar('pessoa'),
          alojamentos: contar('alojamento'),
          veiculos: contar('veiculo'),
          logs: contar('log_auditoria')
        },
        integridade: auditoria.verificarIntegridadeLog(),
        ultimosLogs: db
          .prepare(
            'SELECT l.id, l.quando, l.acao, l.tabela, l.resumo, u.login AS autor FROM log_auditoria l ' +
              'JOIN usuario u ON u.id = l.usuario_id ORDER BY l.id DESC LIMIT 6'
          )
          .all()
      };
    });
    res.json({
      empresa: { id: empresa.id, razaoSocial: empresa.razao_social },
      banco: Object.assign({ arquivo: path.basename(empresa.caminho_banco), tamanhoKb: this.tamanhoKb(empresa.caminho_banco) }, dados)
    });
  }

  // Cópia segura do banco da empresa (VACUUM INTO não corrompe dados em andamento).
  baixarBackup(req, res, next) {
    const empresa = this.empresaDaRota(req, res);
    if (!empresa) return;
    if (!fs.existsSync(empresa.caminho_banco)) {
      return res.status(404).json({ erro: 'Arquivo do banco não encontrado.' });
    }
    const hoje = datas.agoraLocal().slice(0, 10);
    const caminhoTemp = path.join(os.tmpdir(), 'dispatch-backup-' + crypto.randomUUID() + '.db');
    try {
      plataforma.naEmpresa(empresa, () => {
        db.exec("VACUUM INTO '" + caminhoTemp.replace(/'/g, "''") + "'");
      });
      const conteudo = fs.readFileSync(caminhoTemp);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment; filename="dispatch-empresa-' + empresa.id + '-' + hoje + '.db"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(conteudo);
    } catch (erro) {
      next(erro);
    } finally {
      [caminhoTemp, caminhoTemp + '-wal', caminhoTemp + '-shm'].forEach((arq) => {
        if (fs.existsSync(arq)) {
          try {
            fs.unlinkSync(arq);
          } catch (_) {}
        }
      });
    }
  }
  // ----- conta de quem é da equipe DevCore -----
  minhaConta(req, res) {
    const dev = plataformaDb.prepare('SELECT id, nome, login, foto FROM usuario_dev WHERE id = ?').get(Number(req.session.usuario.id));
    if (!dev) return res.status(404).json({ erro: 'Conta não encontrada.' });
    res.json({ nome: dev.nome, login: dev.login, foto: dev.foto || null });
  }

  salvarMinhaFoto(req, res) {
    const foto = typeof (req.body && req.body.foto) === 'string' ? req.body.foto : '';
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(foto) || foto.length > 90000) {
      return res.status(400).json({ erro: 'Envie uma imagem JPG, PNG ou WebP pequena.' });
    }
    plataformaDb.prepare('UPDATE usuario_dev SET foto = ? WHERE id = ?').run(foto, Number(req.session.usuario.id));
    res.json({ mensagem: 'Foto atualizada.', foto: foto });
  }

  removerMinhaFoto(req, res) {
    plataformaDb.prepare('UPDATE usuario_dev SET foto = NULL WHERE id = ?').run(Number(req.session.usuario.id));
    res.json({ mensagem: 'Foto removida.' });
  }

  async alterarMinhaSenha(req, res, next) {
    try {
      const atualTexto = typeof (req.body && req.body.senhaAtual) === 'string' ? req.body.senhaAtual : '';
      const novaTexto = typeof (req.body && req.body.novaSenha) === 'string' ? req.body.novaSenha : '';
      if (atualTexto === '' || novaTexto === '') return res.status(400).json({ erro: 'Preencha a senha atual e a nova senha.' });
      const dev = plataformaDb.prepare('SELECT id, login, senha_hash FROM usuario_dev WHERE id = ?').get(Number(req.session.usuario.id));
      const erroSenha = validador.validarSenha(novaTexto, dev ? dev.login : '');
      if (erroSenha) return res.status(400).json({ erro: erroSenha });
      if (!dev || atualTexto.length > 72 || !(await bcrypt.compare(atualTexto, dev.senha_hash))) {
        return res.status(400).json({ erro: 'A senha atual está incorreta.' });
      }
      if (novaTexto === atualTexto) return res.status(400).json({ erro: 'A nova senha precisa ser diferente da atual.' });
      plataformaDb.prepare('UPDATE usuario_dev SET senha_hash = ? WHERE id = ?').run(await bcrypt.hash(novaTexto, 10), dev.id);
      sessionStore.revogarPorUsuario(dev.id, req.sessionID);
      res.json({ mensagem: 'Senha alterada. Os outros aparelhos foram desconectados.' });
    } catch (erro) {
      next(erro);
    }
  }

}

module.exports = ControladorPlataforma;
