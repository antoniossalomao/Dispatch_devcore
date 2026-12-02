const db = require('../db/conexao');
const relatorios = require('./Relatorios');
const datas = require('../regras/datas');

// Ferramentas que a IA pode chamar dentro do sistema. Todas só LEEM dados (nenhuma grava nada) e
// respeitam o perfil de quem está logado. Ações de tela (abrir página, filtrar, mostrar relatório) não
// são executadas aqui: voltam como "acoes" e é o navegador que faz, dentro do que a pessoa já pode ver.
class FerramentasIA {
  constructor() {
    this.telas = ['resumo', 'colaboradores', 'alojamentos', 'frota', 'movimentacoes', 'relatorios', 'alertas', 'assistente', 'auditoria', 'configuracoes'];
    this.abasRelatorio = ['ocupacao', 'frota', 'gargalos', 'dirigindo'];
    // Configurações: o administrador vê tudo; o operador só tem "Minha conta".
    this.abasConfig = ['regras', 'alertas', 'usuarios', 'banco', 'conta'];
  }

  definicoes() {
    const texto = (descricao) => ({ type: 'string', description: descricao });
    const funcao = (name, description, properties, required) => ({
      type: 'function',
      function: {
        name: name,
        description: description,
        parameters: { type: 'object', properties: properties, required: required || [] }
      }
    });
    const periodo = {
      de: texto('Início do período, AAAA-MM-DD. Opcional (padrão: últimos 30 dias).'),
      ate: texto('Fim do período, AAAA-MM-DD. Opcional.')
    };

    return [
      funcao(
        'abrir_tela',
        'Abre uma tela para a pessoa ver (pedido de ir, abrir, mostrar ou "onde fica"). Auditoria (quem alterou o quê) e Configurações só para administrador.',
        {
          tela: { type: 'string', enum: this.telas },
          aba: texto('Opcional. relatorios: ocupacao|frota|gargalos|dirigindo. configuracoes: regras|alertas|usuarios|banco|conta.'),
          busca: texto('Opcional. Filtra a lista (colaboradores, movimentacoes), ex.: um nome.'),
          ...periodo
        },
        ['tela']
      ),
      funcao('consultar_resumo', 'Números atuais: veículos, ocupação dos alojamentos, gargalos.', periodo),
      funcao('buscar_colaborador', 'Acha colaboradores por nome ou matrícula (cargo, CNH, alojamento).', {
        busca: texto('Nome ou parte do nome, ou a matrícula.')
      }, ['busca']),
      funcao('buscar_veiculo', 'Acha veículos por placa ou modelo (situação e documentos).', {
        busca: texto('Placa ou parte do modelo.')
      }, ['busca']),
      funcao('quem_dirigia', 'Quem dirigia um veículo em uma data/hora (multas).', {
        placa: texto('Placa do veículo.'),
        quando: texto('Data e hora, AAAA-MM-DD ou AAAA-MM-DD HH:MM.')
      }, ['placa', 'quando']),
      funcao(
        'gerar_relatorio',
        'Monta e abre um relatório com tudo que existir no período. Use para criar/gerar/montar relatório.',
        periodo
      )
    ];
  }

  lerPeriodo(args) {
    const consulta = {};
    if (args.de) consulta.de = String(args.de).slice(0, 19);
    if (args.ate) consulta.ate = String(args.ate).slice(0, 19);
    return relatorios.lerPeriodo(consulta);
  }

  // dependencias: { montarContexto(periodo) } vem do controlador, que já sabe montar o retrato numérico do banco.
  executar(nome, argumentos, usuario, dependencias) {
    const args = argumentos && typeof argumentos === 'object' ? argumentos : {};
    switch (nome) {
      case 'abrir_tela':
        return this.abrirTela(args, usuario);
      case 'consultar_resumo':
        return this.consultarResumo(args, dependencias);
      case 'buscar_colaborador':
        return this.buscarColaborador(args);
      case 'buscar_veiculo':
        return this.buscarVeiculo(args);
      case 'quem_dirigia':
        return this.quemDirigia(args);
      case 'gerar_relatorio':
        return this.gerarRelatorio(args, dependencias);
      default:
        return { resultado: { erro: 'Ferramenta desconhecida.' } };
    }
  }

  abrirTela(args, usuario) {
    const tela = String(args.tela || '');
    if (!this.telas.includes(tela)) return { resultado: { erro: 'Tela inexistente.' } };
    const admin = usuario.perfil === 'admin';
    let aba = args.aba ? String(args.aba) : '';
    if (tela === 'auditoria' && !admin) {
      return { resultado: { erro: 'A auditoria é restrita a administradores.' } };
    }

    if (tela === 'configuracoes') {
      // Operador só pode abrir a própria conta; o resto da tela é do administrador.
      if (!admin) aba = 'conta';
      if (aba && !this.abasConfig.includes(aba)) aba = '';
    } else if (tela === 'relatorios') {
      if (aba && !this.abasRelatorio.includes(aba)) aba = '';
    } else {
      aba = '';
    }

    const acao = { tipo: 'abrir_tela', tela: tela, aba: aba };
    if (['colaboradores', 'movimentacoes'].includes(tela) && args.busca) {
      acao.busca = String(args.busca).trim().slice(0, 80);
    }
    if (tela === 'relatorios' && (args.de || args.ate)) {
      const periodo = this.lerPeriodo(args);
      if (!periodo) return { resultado: { erro: 'Período inválido.' } };
      acao.de = periodo.de.slice(0, 10);
      acao.ate = periodo.ate.slice(0, 10);
    }
    const aviso =
      tela === 'configuracoes' && !admin
        ? 'Só a conta da própria pessoa pode ser aberta; o restante das configurações é restrito a administradores.'
        : undefined;
    return { resultado: { ok: true, tela: tela, aba: aba || undefined, aviso: aviso }, acoes: [acao] };
  }

  consultarResumo(args, dependencias) {
    const periodo = this.lerPeriodo(args);
    if (!periodo) return { resultado: { erro: 'Período inválido.' } };
    return { resultado: dependencias.montarContexto(periodo) };
  }

  buscarColaborador(args) {
    const busca = String(args.busca || '').trim().slice(0, 60);
    if (busca === '') return { resultado: { erro: 'Informe o nome ou a matrícula.' } };
    const like = '%' + busca.replace(/[%_]/g, '') + '%';
    const lista = db
      .prepare(
        'SELECT id, nome, matricula, cargo, cnh_categorias, cnh_validade, ativo FROM pessoa ' +
          'WHERE nome LIKE ? OR matricula LIKE ? ORDER BY ativo DESC, nome LIMIT 5'
      )
      .all(like, like);
    const alojamentoAtual = db.prepare(
      'SELECT a.nome AS alojamento, q.nome AS quarto, l.codigo AS leito, e.inicio FROM estadia e ' +
        'JOIN leito l ON l.id = e.leito_id JOIN quarto q ON q.id = l.quarto_id JOIN alojamento a ON a.id = q.alojamento_id ' +
        'WHERE e.pessoa_id = ? AND e.fim IS NULL LIMIT 1'
    );
    return {
      resultado: {
        encontrados: lista.map((pessoa) => ({
          nome: pessoa.nome,
          matricula: pessoa.matricula,
          cargo: pessoa.cargo,
          ativo: Boolean(pessoa.ativo),
          cnh: pessoa.cnh_categorias ? pessoa.cnh_categorias + ' (vence em ' + pessoa.cnh_validade + ')' : 'sem CNH',
          alojamento_atual: alojamentoAtual.get(pessoa.id) || 'nenhum'
        }))
      }
    };
  }

  buscarVeiculo(args) {
    const busca = String(args.busca || '').trim().slice(0, 40);
    if (busca === '') return { resultado: { erro: 'Informe a placa ou o modelo.' } };
    const like = '%' + busca.replace(/[%_]/g, '') + '%';
    const lista = db
      .prepare(
        'SELECT id, placa, modelo, licenciamento_validade, seguro_validade, ativo FROM veiculo ' +
          'WHERE placa LIKE ? OR modelo LIKE ? ORDER BY ativo DESC, placa LIMIT 5'
      )
      .all(like, like);
    const emUso = db.prepare(
      'SELECT p.nome AS motorista, u.destino, u.saida FROM uso_veiculo u JOIN pessoa p ON p.id = u.motorista_id ' +
        'WHERE u.veiculo_id = ? AND u.retorno IS NULL ORDER BY u.saida DESC LIMIT 1'
    );
    const naOficina = db.prepare('SELECT tipo, descricao, inicio FROM manutencao WHERE veiculo_id = ? AND fim IS NULL LIMIT 1');
    return {
      resultado: {
        encontrados: lista.map((veiculo) => {
          const uso = emUso.get(veiculo.id);
          const oficina = naOficina.get(veiculo.id);
          return {
            placa: veiculo.placa,
            modelo: veiculo.modelo,
            ativo: Boolean(veiculo.ativo),
            situacao: oficina ? 'em manutenção' : uso ? 'em uso' : 'disponível',
            em_uso: uso || undefined,
            manutencao_aberta: oficina || undefined,
            licenciamento_validade: veiculo.licenciamento_validade,
            seguro_validade: veiculo.seguro_validade
          };
        })
      }
    };
  }

  quemDirigia(args) {
    const placa = String(args.placa || '').trim().toUpperCase().slice(0, 10);
    const bruto = String(args.quando || '').trim().slice(0, 19);
    const quando = datas.normalizarData(bruto.length <= 10 ? bruto + ' 12:00:00' : bruto);
    if (!placa || !quando) return { resultado: { erro: 'Informe a placa e a data (AAAA-MM-DD ou AAAA-MM-DD HH:MM).' } };
    const veiculo = db.prepare('SELECT id, placa, modelo FROM veiculo WHERE placa = ?').get(placa);
    if (!veiculo) return { resultado: { erro: 'Veículo não encontrado com essa placa.' } };
    const uso = db
      .prepare(
        'SELECT u.id, u.destino, u.saida, u.retorno, p.nome AS motorista, p.matricula FROM uso_veiculo u JOIN pessoa p ON p.id = u.motorista_id ' +
          'WHERE u.veiculo_id = ? AND u.saida <= ? AND (u.retorno IS NULL OR u.retorno >= ?) ORDER BY u.saida DESC LIMIT 1'
      )
      .get(veiculo.id, quando, quando);
    if (!uso) return { resultado: { encontrado: false, veiculo: veiculo, quando: quando, aviso: 'Nenhum uso registrado nesse horário.' } };
    return { resultado: { encontrado: true, veiculo: veiculo, quando: quando, motorista: uso.motorista, matricula: uso.matricula, destino: uso.destino, saida: uso.saida, retorno: uso.retorno } };
  }

  // Junta tudo que existe no período. O texto do resumo é preenchido depois pelo controlador, com a resposta da IA.
  gerarRelatorio(args, dependencias) {
    const periodo = this.lerPeriodo(args);
    if (!periodo) return { resultado: { erro: 'Período inválido.' } };
    const ocupacao = relatorios.calcularOcupacao(periodo);
    const frota = relatorios.calcularFrota(periodo);
    const gargalos = relatorios.calcularGargalos(periodo);
    const movimentacoes = relatorios.calcularMovimentacoes(periodo, {});
    const retrato = dependencias.montarContexto(periodo);

    const dados = {
      geradoEm: datas.agoraLocal(),
      periodo: { de: periodo.de, ate: periodo.ate, dias: Math.round(periodo.dias) },
      empresa: retrato.empresa,
      resumo: '',
      indicadores: retrato,
      ocupacao: ocupacao.alojamentos,
      frota: frota.veiculos,
      gargalos: gargalos.gargalos,
      movimentacoes: { total: movimentacoes.total, por_tipo: movimentacoes.por_tipo }
    };
    return {
      // O modelo recebe só um resumo enxuto; o relatório completo vai direto para a tela.
      resultado: {
        ok: true,
        periodo: dados.periodo,
        alojamentos: ocupacao.alojamentos.length,
        veiculos: frota.veiculos.length,
        gargalos: gargalos.total,
        movimentacoes: movimentacoes.total,
        indicadores: retrato,
        instrucao: 'O relatório já foi aberto na tela. Escreva um resumo executivo curto (até 5 tópicos) copiando EXATAMENTE os números de indicadores.totais (ocupacao_media_periodo_pct, leitos_livres_agora, veiculos_em_uso, veiculos_em_manutencao etc.), sem somar nem recalcular.'
      },
      acoes: [{ tipo: 'relatorio', dados: dados }]
    };
  }
}

module.exports = new FerramentasIA();
