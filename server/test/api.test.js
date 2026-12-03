const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

// Cada execução usa um banco temporário e não altera os dados do projeto.
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'dispatch-teste-'));
process.env.DB_CAMINHO = path.join(pasta, 'teste.db');
delete process.env.GROQ_API_KEY;
delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.CADASTRO_CODIGO;
// Não existe senha padrão no sistema: o criar-banco só cria o admin de teste porque recebe esta senha.
const SENHA_ADMIN = 'Teste!Dispatch-2026';
process.env.ADMIN_INICIAL_SENHA = SENHA_ADMIN;
execFileSync(process.execPath, [path.join(__dirname, '../src/db/criar-banco.js')]);
const Servidor = require('../src/server');
const db = require('../src/db/conexao');
const configuracao = require('../src/services/Configuracao');
const notificacoes = require('../src/services/Notificacoes');

assert.equal(configuracao.caminhoConfig, path.join(pasta, 'config.json'));

function cliente(endereco) {
  let cookie = '';
  const req = async (rota, metodo = 'GET', corpo, headersExtras = {}) => {
    const resposta = await fetch(endereco + '/api' + rota, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        ...headersExtras
      },
      body:
        corpo === undefined
          ? undefined
          : typeof corpo === 'string'
            ? corpo
            : JSON.stringify(corpo)
    });
    if (resposta.headers.has('set-cookie')) {
      cookie = resposta.headers.get('set-cookie').split(';')[0];
    }
    const dados = await resposta.json();
    assert.notEqual(resposta.status, 500, JSON.stringify(dados));
    return { status: resposta.status, dados, headers: resposta.headers };
  };
  req.cookie = () => cookie;
  return req;
}

test('cadastros, movimentações, permissões e segurança continuam funcionando juntos', async (t) => {
  const servidor = new Servidor().app.listen(0, '127.0.0.1');
  await new Promise((ok) => servidor.once('listening', ok));
  const endereco = 'http://127.0.0.1:' + servidor.address().port;
  const admin = cliente(endereco);
  const operador = cliente(endereco);
  let pessoaId, alojamentoId, leitoId, estadiaId, veiculoId, usoId;

  try {
    await t.test('sessão, cadastro bloqueado e acesso restrito de operador', async () => {
      assert.equal((await admin('/pessoas')).status, 401);
      assert.equal((await admin('/resumo')).status, 401);
      assert.equal((await admin('/notificacoes')).status, 401);
      assert.equal((await admin('/configuracoes')).status, 401);
      assert.equal((await admin('/auditoria')).status, 401);

      const statusCadastro = await admin('/auth/cadastro-status');
      assert.equal(statusCadastro.status, 200);
      assert.equal(statusCadastro.dados.ativo, true);

      // Cadastro aberto, mas o e-mail precisa ter sido liberado pela DevCore.
      assert.equal(
        (
          await operador('/auth/cadastro', 'POST', {
            razaoSocial: 'Empresa Teste',
            cnpj: '11222333000181',
            telefoneEmpresa: '11999990000',
            nome: 'Dono',
            email: 'dono@empresa.com',
            senha: 'Dono@2026!x'
          })
        ).status,
        403
      );
      // Com o e-mail liberado e sem SMTP, a empresa é criada na hora e o dono já entra.
      require('../src/db/plataforma')
        .prepare('INSERT INTO email_liberado (email, criado_por) VALUES (?, ?)')
        .run('dono@empresa.com', 'teste');
      const dono = cliente(endereco);
      const cadastroOk = await dono('/auth/cadastro', 'POST', {
        razaoSocial: 'Empresa Teste',
        cnpj: '11222333000181',
        telefoneEmpresa: '11999990000',
        nome: 'Dono',
        email: 'dono@empresa.com',
        senha: 'Dono@2026!x'
      });
      assert.equal(cadastroOk.status, 201);
      assert.equal(cadastroOk.dados.destino, '/resumo');
      const euDono = await dono('/auth/eu');
      assert.equal(euDono.dados.usuario.perfil, 'admin');
      assert.equal(euDono.dados.nomeEmpresa, 'Empresa Teste');

      assert.equal(
        (await admin('/auth/login', 'POST', { usuario: 'admin', senha: 'errada' })).status,
        401
      );
      const loginAdmin = await admin('/auth/login', 'POST', {
        usuario: 'admin',
        senha: SENHA_ADMIN
      });
      assert.equal(loginAdmin.status, 200);
      const cookie1 = admin.cookie();
      assert.ok(cookie1.startsWith('dispatch.sid='));
      const setCookie = loginAdmin.headers.get('set-cookie') || '';
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /SameSite=Lax/i);

      // Segundo login deve regenerar o ID de sessão.
      await admin('/auth/login', 'POST', { usuario: 'admin', senha: SENHA_ADMIN });
      assert.notEqual(admin.cookie(), cookie1);

      const eu = await admin('/auth/eu');
      assert.equal(eu.status, 200);
      assert.equal(eu.dados.usuario.perfil, 'admin');
      assert.ok(eu.dados.nomeEmpresa);

      // Admin convida o operador por e-mail; a pessoa define a própria senha pelo link.
      assert.equal(
        (await admin('/configuracoes/usuarios', 'POST', { nome: 'Operador', email: 'invalido', perfil: 'operador' }))
          .status,
        400
      );
      const convite = await admin('/configuracoes/usuarios', 'POST', {
        nome: 'Operador',
        email: 'operador@teste.com',
        perfil: 'operador'
      });
      assert.equal(convite.status, 201);
      const tokenConvite = new URL(convite.dados.link).searchParams.get('token');
      assert.equal((await operador('/auth/convite/' + tokenConvite)).status, 200);
      assert.equal(
        (await operador('/auth/convite/' + tokenConvite, 'POST', { nome: 'Operador', senha: '1234567' })).status,
        400
      );
      assert.equal(
        (await operador('/auth/convite/' + tokenConvite, 'POST', { nome: 'Operador', senha: 'Oper@2026!x' })).status,
        201
      );
      assert.equal((await operador('/auth/convite/' + tokenConvite)).status, 404);

      assert.equal((await operador('/pessoas')).status, 200);
      assert.equal((await operador('/resumo')).status, 200);
      assert.equal((await operador('/notificacoes')).status, 200);
      assert.equal((await operador('/configuracoes')).status, 403);
      assert.equal((await operador('/configuracoes/backup')).status, 403);
      assert.equal((await operador('/auditoria')).status, 403);
      assert.equal((await operador('/auditoria/integridade')).status, 403);
      assert.equal((await operador('/pessoas/seed-exemplos', 'POST', {})).status, 403);

      // Operador só mexe na própria conta; Telegram, usuários e parâmetros são do administrador.
      assert.equal((await operador('/configuracoes/minha-conta')).status, 200);
      assert.equal(
        (await operador('/configuracoes/minha-conta', 'PUT', { nome: 'Operador Novo', telegram_chat_id: '' }))
          .status,
        200
      );
      assert.equal((await operador('/configuracoes/telegram', 'PUT', { chatId: '123456' })).status, 403);
      assert.equal((await operador('/configuracoes/parametros', 'PUT', {})).status, 403);
      assert.equal((await operador('/configuracoes/usuarios', 'POST', {})).status, 403);

      // Telegram pela tela: o token é salvo no servidor e nunca volta nas respostas.
      assert.equal((await admin('/configuracoes/telegram', 'PUT', { token: 'curto' })).status, 400);
      const tokenTeste = '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
      const salvo = await admin('/configuracoes/telegram', 'PUT', { token: tokenTeste, chatId: '-100123456' });
      assert.equal(salvo.status, 200);
      assert.equal(salvo.dados.ambiente.telegramOrigem, 'painel');
      const lido = await admin('/configuracoes');
      assert.equal(lido.dados.ambiente.telegramAtivo, true);
      assert.equal(lido.dados.ambiente.telegramChatPadrao, '-100123456');
      assert.ok(!JSON.stringify(lido.dados).includes(tokenTeste));
      assert.ok(!JSON.stringify(salvo.dados).includes(tokenTeste));
      assert.equal((await admin('/configuracoes/telegram', 'PUT', { removerToken: true })).status, 200);
      assert.equal((await admin('/configuracoes')).dados.ambiente.telegramOrigem, '');

      // Personalização: só tipos conhecidos entram e o prefixo tem limite.
      const parametros = (await admin('/configuracoes')).dados.parametros;
      const salvoPers = await admin('/configuracoes/parametros', 'PUT', {
        ...parametros,
        telegramTipos: ['nao_voltou', 'invalido'],
        telegramPrefixo: 'Obra Norte',
        telegramRedigirIa: false
      });
      assert.equal(salvoPers.status, 200);
      assert.deepEqual(salvoPers.dados.parametros.telegramTipos, ['nao_voltou']);
      assert.equal(salvoPers.dados.parametros.telegramPrefixo, 'Obra Norte');
      assert.equal(salvoPers.dados.parametros.telegramRedigirIa, false);
      assert.equal(
        (await admin('/configuracoes/parametros', 'PUT', { ...parametros, telegramPrefixo: 'x'.repeat(41) })).status,
        400
      );
    });

    await t.test('segurança: regras de senha, sessões e exportação', async () => {
      assert.equal((await operador('/configuracoes/seguranca')).status, 403);
      assert.equal((await operador('/configuracoes/exportar')).status, 403);
      const lida = await admin('/configuracoes/seguranca');
      assert.equal(lida.status, 200);
      assert.equal(lida.dados.seguranca.senhaMinimo, 8);
      assert.equal((await admin('/configuracoes/seguranca', 'PUT', { sessaoInatividadeMin: 7, senhaMinimo: 8 })).status, 400);
      assert.equal((await admin('/configuracoes/seguranca', 'PUT', { sessaoInatividadeMin: 60, senhaMinimo: 4 })).status, 400);
      assert.equal(
        (await admin('/configuracoes/seguranca', 'PUT', { sessaoInatividadeMin: 60, senhaMinimo: 12, senhaExigeNumero: true, senhaExigeSimbolo: true })).status,
        200
      );
      // A nova regra vale para a troca de senha do próprio admin.
      const fraca = await admin('/configuracoes/minha-senha', 'PUT', { senhaAtual: SENHA_ADMIN, novaSenha: 'Abcdefghijkl' });
      assert.equal(fraca.status, 400);
      assert.match(fraca.dados.erro, /número|símbolo/);
      const sessoes = await admin('/configuracoes/sessoes');
      assert.equal(sessoes.status, 200);
      assert.ok(sessoes.dados.sessoes.some((x) => x.atual));
      const exportado = await fetch(endereco + '/api/configuracoes/exportar', { headers: { Cookie: admin.cookie() } });
      assert.equal(exportado.status, 200);
      const corpoExport = await exportado.text();
      assert.ok(!corpoExport.includes('senha_hash'));
      assert.ok(JSON.parse(corpoExport).dados.pessoa);
      // volta ao padrão para não afetar os testes seguintes
      await admin('/configuracoes/seguranca', 'PUT', { sessaoInatividadeMin: 480, senhaMinimo: 8, senhaExigeNumero: false, senhaExigeSimbolo: false });
    });

    await t.test('planos: limites, recursos, vencimento e webhook só valem com a cobrança ligada', async () => {
      const plat = require('../src/db/plataforma');
      const empresaId = plat.prepare('SELECT id FROM empresa ORDER BY id LIMIT 1').get().id;
      const planos = plat.prepare('SELECT nome, limite_usuarios, ia FROM plano ORDER BY id').all().map((p) => ({ ...p }));
      assert.deepEqual(planos.map((p) => p.nome), ['Básico', 'Ilimitado', 'Personalizado', 'Profissional'].sort((a, b) => planos.findIndex((x) => x.nome === a) - planos.findIndex((x) => x.nome === b)));
      assert.equal(planos.find((p) => p.nome === 'Básico').limite_usuarios, 5);

      // Desligada (padrão): plano com limite zero não bloqueia nada.
      const basico = plat.prepare("SELECT id FROM plano WHERE nome = 'Básico'").get().id;
      plat.prepare('UPDATE empresa SET plano_id = ?, limites_json = ? WHERE id = ?').run(basico, JSON.stringify({ colaboradores: 0 }), empresaId);
      const resumoOff = await admin('/configuracoes/plano');
      assert.equal(resumoOff.dados.ativa, false);
      const pessoaPlano = { nome: 'Plano Um', matricula: 'PL-01', cargo: 'Ajudante' };
      assert.equal((await admin('/pessoas', 'POST', pessoaPlano)).status, 201);

      process.env.COBRANCA_ATIVA = 'true';
      process.env.COBRANCA_WEBHOOK_TOKEN = 'token-teste-cobranca';
      try {
        // Limite combinado (Personalizado) de 0 colaboradores bloqueia o cadastro com 402.
        const bloqueado = await admin('/pessoas', 'POST', { ...pessoaPlano, matricula: 'PL-02' });
        assert.equal(bloqueado.status, 402);
        assert.match(bloqueado.dados.erro, /permite até 0 colaboradores/);
        const resumoOn = await admin('/configuracoes/plano');
        assert.equal(resumoOn.dados.ativa, true);
        assert.equal(resumoOn.dados.plano.nome, 'Básico');
        assert.equal(resumoOn.dados.plano.limites.usuarios, 5);
        assert.equal(resumoOn.dados.plano.limites.colaboradores, 0);
        // Plano sem IA: o assistente responde 402.
        assert.equal((await admin('/ia/perguntar', 'POST', { pergunta: 'Qual a ocupação?' })).status, 402);

        // Vencida há mais de 5 dias: modo leitura (GET segue, escrita 402).
        plat.prepare('UPDATE empresa SET limites_json = NULL, vence_em = ? WHERE id = ?').run('2020-01-01', empresaId);
        assert.equal((await admin('/pessoas')).status, 200);
        const suspensa = await admin('/pessoas', 'POST', { ...pessoaPlano, matricula: 'PL-03' });
        assert.equal(suspensa.status, 402);
        assert.equal(suspensa.dados.suspensa, true);

        // Webhook: token errado é recusado; pagamento confirmado renova 30 dias e a escrita volta.
        const corpoWebhook = { event: 'PAYMENT_CONFIRMED', payment: { id: 'pay_1', value: 149, externalReference: 'empresa-' + empresaId } };
        const anonimo = cliente(endereco);
        assert.equal((await anonimo('/cobranca/webhook', 'POST', corpoWebhook)).status, 401);
        assert.equal(
          (await anonimo('/cobranca/webhook', 'POST', corpoWebhook, { 'asaas-access-token': 'token-teste-cobranca' })).status,
          200
        );
        assert.equal(
          (await anonimo('/cobranca/webhook', 'POST', corpoWebhook, { 'asaas-access-token': 'token-teste-cobranca' })).dados.resultado.repetido,
          true
        );
        const renovada = plat.prepare('SELECT vence_em FROM empresa WHERE id = ?').get(empresaId).vence_em;
        assert.ok(renovada > new Date().toISOString().slice(0, 10));
        assert.equal((await admin('/pessoas', 'POST', { ...pessoaPlano, matricula: 'PL-04' })).status, 201);
      } finally {
        delete process.env.COBRANCA_ATIVA;
        delete process.env.COBRANCA_WEBHOOK_TOKEN;
        plat.prepare('UPDATE empresa SET plano_id = NULL, vence_em = NULL, limites_json = NULL WHERE id = ?').run(empresaId);
      }
      // Desligada de novo: o webhook some.
      assert.equal((await cliente(endereco)('/cobranca/webhook', 'POST', {})).status, 404);
    });

    await t.test('colaborador: cadastro, matrícula duplicada e edição', async () => {
      const pessoa = {
        nome: 'Motorista',
        matricula: 'T-01',
        cargo: 'Motorista',
        cnh_categorias: 'D',
        cnh_validade: '2099-12-31'
      };
      const resposta = await admin('/pessoas', 'POST', pessoa);
      assert.equal(resposta.status, 201);
      pessoaId = resposta.dados.id;
      assert.equal((await admin('/pessoas', 'POST', pessoa)).status, 400);
      assert.equal(
        (await admin('/pessoas/' + pessoaId, 'PUT', { ...pessoa, nome: 'Motorista de teste' }))
          .status,
        200
      );
      assert.equal(
        (await admin('/pessoas/' + pessoaId)).dados.colaborador.nome,
        'Motorista de teste'
      );
    });

    await t.test('quarto, ocupação e bloqueio de alojamento ocupado', async () => {
      const resposta = await admin('/alojamentos', 'POST', {
        nome: 'Casa de teste',
        cidade: 'Marília',
        responsavel_id: pessoaId
      });
      assert.equal(resposta.status, 201);
      alojamentoId = resposta.dados.id;
      const quarto = { nome: 'Quarto 1', area_m2: 3, leitos: [{ codigo: '1', tipo: 'cama' }] };
      assert.equal(
        (
          await admin('/alojamentos/' + alojamentoId + '/quartos', 'POST', {
            ...quarto,
            area_m2: 2
          })
        ).status,
        400
      );
      assert.equal(
        (await admin('/alojamentos/' + alojamentoId + '/quartos', 'POST', quarto)).status,
        201
      );
      leitoId = (await admin('/alojamentos/' + alojamentoId)).dados.quartos[0].leitos[0].id;
      const estadia = await admin('/alojamentos/estadias', 'POST', {
        pessoa_id: pessoaId,
        leito_id: leitoId,
        inicio: '2026-01-01T08:00'
      });
      assert.equal(estadia.status, 201);
      estadiaId = estadia.dados.id;
      assert.equal(
        (await admin('/alojamentos/estadias', 'POST', { pessoa_id: pessoaId, leito_id: leitoId }))
          .status,
        400
      );
      assert.equal(
        (await admin('/alojamentos/' + alojamentoId + '/status', 'PUT', { ativo: false })).status,
        400
      );
      assert.equal(
        (
          await admin('/alojamentos/estadias/' + estadiaId + '/saida', 'PUT', {
            fim: '2026-01-02T08:00'
          })
        ).status,
        200
      );
    });

    await t.test('saída, retorno, manutenção e continuidade do km', async () => {
      const veiculo = await admin('/frota', 'POST', {
        placa: 'abc1d23',
        modelo: 'Van',
        lugares: 8,
        categoria_cnh_exigida: 'D',
        km_inicial: 100,
        licenciamento_validade: '2099-12-31'
      });
      assert.equal(veiculo.status, 201);
      veiculoId = veiculo.dados.id;
      const saida = {
        veiculo_id: veiculoId,
        motorista_id: pessoaId,
        destino: 'Obra',
        km_saida: 100,
        saida: '2026-01-03T08:00'
      };
      assert.equal(
        (await admin('/frota/usos', 'POST', { ...saida, passageiros: [pessoaId] })).status,
        400
      );
      const uso = await admin('/frota/usos', 'POST', saida);
      assert.equal(uso.status, 201);
      usoId = uso.dados.id;
      assert.equal((await admin('/frota/usos', 'POST', saida)).status, 400);
      assert.equal(
        (
          await admin('/frota/usos/' + usoId + '/retorno', 'PUT', {
            km_retorno: 99,
            retorno: '2026-01-03T10:00'
          })
        ).status,
        400
      );
      assert.equal(
        (
          await admin('/frota/usos/' + usoId + '/retorno', 'PUT', {
            km_retorno: 150,
            retorno: '2026-01-03T10:00'
          })
        ).status,
        200
      );
      assert.equal(
        (await admin('/frota/usos', 'POST', { ...saida, saida: '2026-01-04T08:00', km_saida: 149 }))
          .status,
        400
      );
      const manutencao = await admin('/frota/' + veiculoId + '/manutencoes', 'POST', {
        tipo: 'preventiva',
        descricao: 'Revisão',
        inicio: '2026-01-04T08:00'
      });
      assert.equal(manutencao.status, 201);
      assert.equal((await admin('/frota/usos', 'POST', { ...saida, km_saida: 150 })).status, 400);
      assert.equal(
        (
          await admin('/frota/manutencoes/' + manutencao.dados.id + '/concluir', 'PUT', {
            fim: '2026-01-04T12:00'
          })
        ).status,
        200
      );
    });

    await t.test('relatórios, notificações, IA desligada e cadeia da auditoria', async () => {
      for (const rota of [
        '/resumo',
        '/relatorios/ocupacao',
        '/relatorios/frota',
        '/relatorios/movimentacoes',
        '/relatorios/gargalos',
        '/notificacoes',
        '/configuracoes',
        '/auditoria',
        '/auditoria?limite=999999'
      ]) {
        assert.equal((await admin(rota)).status, 200, rota);
      }
      assert.equal((await admin('/relatorios/ocupacao?de=2026-02-01&ate=2026-01-01')).status, 400);
      assert.equal(
        (await admin('/ia/perguntar', 'POST', { pergunta: 'Qual a ocupação?' })).status,
        503
      );
      assert.equal((await admin('/ia/resumo', 'POST', {})).status, 503);
      assert.equal(
        (await admin('/ia/suporte', 'POST', { mensagem: 'Como cadastrar?' })).status,
        503
      );
      await admin('/notificacoes/lidas', 'PUT', {});
      assert.equal((await admin('/notificacoes')).dados.nao_lidas, 0);
      assert.equal((await admin('/auditoria/integridade')).dados.integro, true);
      db.prepare("UPDATE log_auditoria SET resumo = 'Alteração externa' WHERE id = 1").run();
      assert.equal((await admin('/auditoria/integridade')).dados.integro, false);

      // Alerta de log adulterado é visível e dispensável somente por administradores.
      notificacoes.ultimaVerificacao = 0;
      const avisosOperador = await operador('/notificacoes');
      assert.equal(avisosOperador.status, 200);
      assert.equal(
        avisosOperador.dados.notificacoes.some((n) => n.tipo === 'log_adulterado'),
        false
      );
      const avisosAdmin = await admin('/notificacoes');
      const alertaLog = avisosAdmin.dados.notificacoes.find((n) => n.tipo === 'log_adulterado');
      assert.ok(alertaLog);
      assert.equal(
        (await operador('/notificacoes/' + alertaLog.id + '/lida', 'PUT', {})).status,
        403
      );
      await operador('/notificacoes/lidas', 'PUT', {});
      assert.ok((await admin('/notificacoes')).dados.nao_lidas >= 1);
      assert.equal((await admin('/notificacoes?todas=1')).status, 200);

      await admin('/auth/sair', 'POST', {});
      assert.equal((await admin('/auth/eu')).status, 401);
      await admin('/auth/login', 'POST', { usuario: 'admin', senha: SENHA_ADMIN });
    });

    await t.test('convite de usuário e revogação imediata de sessão', async () => {
      const novo = cliente(endereco);
      const convite = await admin('/configuracoes/usuarios', 'POST', {
        nome: 'Convidado',
        email: 'Convidado1@Obra.com.br',
        perfil: 'admin'
      });
      assert.equal(convite.status, 201);
      const token = new URL(convite.dados.link).searchParams.get('token');
      assert.equal((await novo('/auth/convite/' + token, 'POST', { nome: 'Convidado', senha: '12345678' })).status, 400);
      assert.equal(
        (
          await novo('/auth/convite/' + token, 'POST', {
            nome: 'Convidado',
            telefone: '123',
            senha: 'Senha@2026!x'
          })
        ).status,
        400,
        'telefone sem DDD é recusado'
      );
      assert.equal(
        (
          await novo('/auth/convite/' + token, 'POST', {
            nome: 'Convidado',
            telefone: '(14) 99123-4567',
            senha: 'Senha@2026!x'
          })
        ).status,
        201
      );
      assert.equal((await novo('/auth/eu')).status, 200);
      // E-mail repetido depois do cadastro não abre segundo convite.
      assert.equal(
        (await admin('/configuracoes/usuarios', 'POST', { nome: 'X', email: 'convidado1@obra.com.br', perfil: 'operador' })).status,
        400
      );
      const convidadoBanco = db
        .prepare('SELECT id, perfil, email FROM usuario WHERE email = ?')
        .get('convidado1@obra.com.br');
      assert.equal(convidadoBanco.perfil, 'admin');
      assert.equal(
        (await novo('/auth/login', 'POST', { usuario: 'Convidado1@obra.com.br', senha: 'Senha@2026!x' })).status,
        200
      );

      // Alteração de perfil revoga sessões existentes do usuário alvo.
      assert.equal(
        (await admin('/configuracoes/usuarios/' + convidadoBanco.id + '/perfil', 'PUT', { perfil: 'operador' })).status,
        200
      );
      assert.equal((await novo('/auth/eu')).status, 401);

      // Desativação revoga sessão imediatamente.
      assert.equal(
        (await novo('/auth/login', 'POST', { usuario: 'convidado1@obra.com.br', senha: 'Senha@2026!x' })).status,
        200
      );
      assert.equal(
        (await admin('/configuracoes/usuarios/' + convidadoBanco.id + '/ativo', 'PUT', { ativo: false })).status,
        200
      );
      assert.equal((await novo('/auth/eu')).status, 401);

      // Reativa, faz login e redefine senha: deve derrubar a sessão ativa.
      await admin('/configuracoes/usuarios/' + convidadoBanco.id + '/ativo', 'PUT', { ativo: true });
      assert.equal(
        (await novo('/auth/login', 'POST', { usuario: 'convidado1@obra.com.br', senha: 'Senha@2026!x' })).status,
        200
      );
      assert.equal(
        (await admin('/configuracoes/usuarios/' + convidadoBanco.id + '/senha', 'PUT', { novaSenha: 'Nova@2026!xy' })).status,
        200
      );
      assert.equal((await novo('/auth/eu')).status, 401);

      // Mesmo se um usuário for desativado fora do controlador, a sessão é bloqueada.
      assert.equal(
        (await novo('/auth/login', 'POST', { usuario: 'convidado1@obra.com.br', senha: 'Nova@2026!xy' })).status,
        200
      );
      db.prepare('UPDATE usuario SET ativo = 0 WHERE id = ?').run(convidadoBanco.id);
      assert.equal((await novo('/auth/eu')).status, 401);
    });

    await t.test('cabeçalhos de segurança, proteção CSRF e validação estrita de entradas', async () => {
      const raiz = await fetch(endereco + '/');
      assert.equal(raiz.status, 200);
      const csp = raiz.headers.get('content-security-policy') || '';
      assert.ok(csp.includes("script-src 'self'"));
      assert.equal(csp.includes("'unsafe-inline'"), false);
      assert.equal(raiz.headers.get('x-frame-options'), 'DENY');
      assert.equal(raiz.headers.get('x-powered-by'), null);
      assert.equal(raiz.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

      // CSRF em rotas mutáveis
      assert.equal(
        (
          await admin('/pessoas', 'POST', { nome: 'Teste' }, { Origin: 'https://evil.com' })
        ).status,
        403
      );
      assert.equal(
        (await admin('/pessoas', 'POST', { nome: 'Teste' }, { Origin: 'null' })).status,
        403
      );
      assert.equal(
        (
          await admin(
            '/pessoas',
            'POST',
            { nome: 'Teste' },
            { Referer: 'https://evil.com/ataque.html' }
          )
        ).status,
        403
      );
      assert.equal(
        (
          await admin('/pessoas', 'POST', { nome: 'Teste' }, { 'Sec-Fetch-Site': 'cross-site' })
        ).status,
        403
      );

      // IDs inválidos, datas impossíveis, CNH inválida, JSON malformado e payload grande
      assert.equal((await admin('/pessoas/abc')).status, 400);
      assert.equal((await admin('/frota/0')).status, 400);
      assert.equal((await admin('/alojamentos/-5')).status, 400);
      assert.equal((await admin('/notificacoes/xyz/lida', 'PUT', {})).status, 400);
      assert.equal((await admin('/configuracoes/usuarios/abc/perfil', 'PUT', {})).status, 400);
      assert.equal(
        (
          await admin('/pessoas', 'POST', {
            nome: 'CNH Ruim',
            matricula: 'T-99',
            cargo: 'Motorista',
            cnh_categorias: 'X',
            cnh_validade: '2099-12-31'
          })
        ).status,
        400
      );
      assert.equal(
        (
          await admin('/pessoas', 'POST', {
            nome: 'Data Falsa',
            matricula: 'T-98',
            cargo: 'Motorista',
            cnh_categorias: 'B',
            cnh_validade: '2026-02-30'
          })
        ).status,
        400
      );
      assert.equal(
        (
          await admin('/frota', 'POST', {
            placa: 'XYZ-1234',
            modelo: 'Furgão',
            lugares: 4,
            categoria_cnh_exigida: 'B',
            licenciamento_validade: '2026-02-31'
          })
        ).status,
        400
      );
      assert.equal(
        (await admin('/auth/login', 'POST', { usuario: { toString: null }, senha: 'x' })).status,
        400
      );
      assert.equal((await admin('/auth/login', 'POST', '{json-quebrado')).status, 400);
      assert.equal(
        (await admin('/pessoas', 'POST', { nome: 'a'.repeat(120000) })).status,
        413
      );
      assert.equal((await admin('/rota-inexistente')).status, 404);
    });
  } finally {
    await new Promise((ok) => servidor.close(ok));
  }
});

test('CORS em produção, proxy HTTPS do Azure e rate limit funcionam juntos', async () => {
  const nodeEnvOriginal = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const servidorProd = new Servidor().app.listen(0, '127.0.0.1');
  await new Promise((ok) => servidorProd.once('listening', ok));
  const enderecoProd = 'http://127.0.0.1:' + servidorProd.address().port;

  try {
    const preflightLive = await fetch(enderecoProd + '/api/pessoas', {
      method: 'OPTIONS',
      headers: { Origin: 'http://localhost:5500' }
    });
    assert.equal(preflightLive.status, 403);
    assert.equal(preflightLive.headers.get('access-control-allow-origin'), null);

    const preflightSpoof = await fetch(enderecoProd + '/api/pessoas', {
      method: 'OPTIONS',
      headers: { Origin: 'https://localhost.evil.com' }
    });
    assert.equal(preflightSpoof.status, 403);
    assert.equal(preflightSpoof.headers.get('access-control-allow-origin'), null);

    const raizProd = await fetch(enderecoProd + '/');
    const cspProd = raizProd.headers.get('content-security-policy') || '';
    assert.ok(cspProd.includes('upgrade-insecure-requests'));
    assert.ok(raizProd.headers.get('strict-transport-security'));

    // Atrás de proxy HTTPS do Azure, cookie recebe Secure e CSRF aceita mesma origem HTTPS.
    const requisitarHttp = (caminho, metodo, headers, corpo) =>
      new Promise((resolve, reject) => {
        const dados = corpo === undefined ? null : JSON.stringify(corpo);
        const req = http.request(
          {
            hostname: '127.0.0.1',
            port: servidorProd.address().port,
            path: '/api' + caminho,
            method: metodo,
            headers: {
              ...(dados ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(dados) } : {}),
              ...headers
            }
          },
          (res) => {
            let txt = '';
            res.on('data', (chunk) => {
              txt += chunk;
            });
            res.on('end', () => {
              resolve({ status: res.statusCode, headers: res.headers, txt: txt });
            });
          }
        );
        req.on('error', reject);
        if (dados) req.write(dados);
        req.end();
      });

    const loginAzure = await requisitarHttp(
      '/auth/login',
      'POST',
      {
        Host: 'dispach-teste.azurewebsites.net',
        'X-Forwarded-Proto': 'https',
        Origin: 'https://dispach-teste.azurewebsites.net'
      },
      { usuario: 'admin', senha: SENHA_ADMIN }
    );
    assert.equal(loginAzure.status, 200);
    const cookieAzure = Array.isArray(loginAzure.headers['set-cookie'])
      ? loginAzure.headers['set-cookie'][0]
      : loginAzure.headers['set-cookie'] || '';
    assert.match(cookieAzure, /;\s*Secure/i);

    const optMesmaOrigem = await requisitarHttp('/pessoas', 'OPTIONS', {
      Host: 'dispach-teste.azurewebsites.net',
      'X-Forwarded-Proto': 'https',
      Origin: 'https://dispach-teste.azurewebsites.net'
    });
    assert.equal(optMesmaOrigem.status, 204);

    const autenticadoHttps = await requisitarHttp(
      '/pessoas',
      'POST',
      {
        Host: 'dispach-teste.azurewebsites.net',
        'X-Forwarded-Proto': 'https',
        Origin: 'https://dispach-teste.azurewebsites.net',
        Cookie: cookieAzure.split(';')[0]
      },
      { nome: 'SemMat' }
    );
    assert.equal(autenticadoHttps.status, 400);

    const downgradeCsrf = await requisitarHttp(
      '/pessoas',
      'POST',
      {
        Host: 'dispach-teste.azurewebsites.net',
        'X-Forwarded-Proto': 'https',
        Origin: 'http://dispach-teste.azurewebsites.net',
        Cookie: cookieAzure.split(';')[0]
      },
      { nome: 'SemMat' }
    );
    assert.equal(downgradeCsrf.status, 403);

    const c = cliente(enderecoProd);
    for (let i = 0; i < 10; i++) {
      assert.equal(
        (await c('/auth/login', 'POST', { usuario: 'admin', senha: 'errada' })).status,
        401
      );
    }
    assert.equal(
      (await c('/auth/login', 'POST', { usuario: 'admin', senha: 'errada' })).status,
      429
    );
  } finally {
    if (nodeEnvOriginal === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = nodeEnvOriginal;
    await new Promise((ok) => servidorProd.close(ok));
  }
});

test('telas do sistema abrem a casca única e endereços antigos redirecionam', async () => {
  const servidor = new Servidor().app.listen(0, '127.0.0.1');
  await new Promise((ok) => servidor.once('listening', ok));
  const endereco = 'http://127.0.0.1:' + servidor.address().port;
  const pegar = (rota) => fetch(endereco + rota, { redirect: 'manual' });
  try {
    const telas = [
      'resumo',
      'movimentacoes',
      'assistente',
      'colaboradores',
      'alojamentos',
      'frota',
      'relatorios',
      'alertas',
      'auditoria',
      'configuracoes'
    ];
    for (const tela of telas) {
      const resposta = await pegar('/' + tela);
      assert.equal(resposta.status, 200, tela);
      const texto = await resposta.text();
      assert.match(texto, /js\/app\/App\.js/, tela + ' deve entregar a casca');
      assert.equal(resposta.headers.get('cache-control'), 'no-cache');

      const fragmento = await pegar('/telas/' + tela + '.html');
      assert.equal(fragmento.status, 200, 'fragmento ' + tela);
      assert.match(await fragmento.text(), /data-parte="conteudo"/);
    }

    const antigo = await pegar('/frota.html');
    assert.equal(antigo.status, 301);
    assert.equal(antigo.headers.get('location'), '/frota');

    const casca = await pegar('/app');
    assert.equal(casca.status, 301);
    assert.equal(casca.headers.get('location'), '/resumo');

    assert.equal((await pegar('/')).status, 200);
    assert.equal((await pegar('/login')).status, 200);
  } finally {
    await new Promise((ok) => servidor.close(ok));
  }
});

test('login com Google só entra em usuário ativo com o e-mail ligado pelo admin', async () => {
  const servidor = new Servidor().app.listen(0, '127.0.0.1');
  await new Promise((ok) => servidor.once('listening', ok));
  const endereco = 'http://127.0.0.1:' + servidor.address().port;
  const fetchOriginal = globalThis.fetch;
  const envAntes = { id: process.env.GOOGLE_CLIENT_ID, segredo: process.env.GOOGLE_CLIENT_SECRET };
  let cargaGoogle = null;

  // Só o endpoint de token do Google é simulado; o resto passa pelo fetch de verdade.
  globalThis.fetch = async (url, opcoes) => {
    if (String(url).startsWith('https://oauth2.googleapis.com/token')) {
      const corpo = new URLSearchParams(opcoes.body);
      assert.equal(corpo.get('code'), 'codigo-teste');
      assert.equal(corpo.get('client_secret'), 'segredo-teste');
      const jwt = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
      return new Response(
        JSON.stringify({ id_token: jwt({ alg: 'RS256' }) + '.' + jwt(cargaGoogle) + '.assinatura' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return fetchOriginal(url, opcoes);
  };

  const pegar = async (rota, cookie) => {
    const r = await fetchOriginal(endereco + rota, {
      redirect: 'manual',
      headers: cookie ? { Cookie: cookie } : {}
    });
    const novo = r.headers.get('set-cookie');
    return { r, cookie: novo ? novo.split(';')[0] : cookie };
  };
  const tentar = async (claims) => {
    const ida = await pegar('/api/auth/google');
    assert.equal(ida.r.status, 302);
    const destino = new URL(ida.r.headers.get('location'));
    assert.equal(destino.host, 'accounts.google.com');
    assert.equal(destino.searchParams.get('client_id'), 'cliente-teste');
    const estado = destino.searchParams.get('state');
    cargaGoogle = Object.assign(
      {
        iss: 'https://accounts.google.com',
        aud: 'cliente-teste',
        exp: Math.floor(Date.now() / 1000) + 300,
        nonce: destino.searchParams.get('nonce'),
        email: 'Admin.Teste@Gmail.com',
        email_verified: true
      },
      claims
    );
    const volta = await pegar(
      '/api/auth/google/retorno?code=codigo-teste&state=' + encodeURIComponent(estado),
      ida.cookie
    );
    return { local: volta.r.headers.get('location'), cookie: volta.cookie };
  };

  try {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    const desligado = await (await fetchOriginal(endereco + '/api/auth/google/status')).json();
    assert.equal(desligado.ativo, false);
    assert.equal((await pegar('/api/auth/google')).r.headers.get('location'), '/login?google=indisponivel');

    process.env.GOOGLE_CLIENT_ID = 'cliente-teste';
    process.env.GOOGLE_CLIENT_SECRET = 'segredo-teste';
    assert.equal((await (await fetchOriginal(endereco + '/api/auth/google/status')).json()).ativo, true);

    // Sem e-mail ligado, a conta Google não entra.
    assert.equal((await tentar({})).local, '/login?google=sem-acesso');

    // Admin liga o e-mail ao usuário admin.
    const admin = cliente(endereco);
    assert.equal((await admin('/auth/login', 'POST', { usuario: 'admin', senha: SENHA_ADMIN })).status, 200);
    const config = await admin('/configuracoes');
    const idAdmin = config.dados.usuarios.find((u) => u.login === 'admin').id;
    assert.equal((await admin('/configuracoes/usuarios/' + idAdmin + '/email', 'PUT', { email: 'nao-e-email' })).status, 400);
    assert.equal((await admin('/configuracoes/usuarios/' + idAdmin + '/email', 'PUT', { email: 'admin.teste@gmail.com' })).status, 200);

    // Estado trocado, token de outro cliente e e-mail não verificado continuam barrados.
    const ida = await pegar('/api/auth/google');
    const forjado = await pegar('/api/auth/google/retorno?code=codigo-teste&state=forjado', ida.cookie);
    assert.equal(forjado.r.headers.get('location'), '/login?google=expirado');
    assert.equal((await tentar({ aud: 'outro-cliente' })).local, '/login?google=falhou');
    assert.equal((await tentar({ email_verified: false })).local, '/login?google=falhou');
    assert.equal((await tentar({ nonce: 'outro' })).local, '/login?google=falhou');

    // Tudo certo: entra e a sessão vale para a API.
    const ok = await tentar({});
    assert.equal(ok.local, '/resumo');
    const eu = await fetchOriginal(endereco + '/api/auth/eu', { headers: { Cookie: ok.cookie } });
    assert.equal(eu.status, 200);
    assert.equal((await eu.json()).usuario.login, 'admin');

    // Remover o e-mail tira o acesso pelo Google.
    assert.equal((await admin('/configuracoes/usuarios/' + idAdmin + '/email', 'PUT', { email: '' })).status, 200);
    assert.equal((await tentar({})).local, '/login?google=sem-acesso');

    // Cadastro pelo Google não existe mais: só entra quem já tem conta.
    assert.equal((await cliente(endereco)('/auth/google/cadastro', 'POST', { codigo: 'x' })).status, 404);
  } finally {
    globalThis.fetch = fetchOriginal;
    if (envAntes.id === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = envAntes.id;
    if (envAntes.segredo === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = envAntes.segredo;
    await new Promise((ok) => servidor.close(ok));
  }
});

test.after(() => {
  db.close();
  fs.rmSync(pasta, { recursive: true, force: true });
});
