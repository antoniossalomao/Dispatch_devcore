// Carrega os dados de demonstração da Construtora Aguapeí (Marília/SP), usados na apresentação.
// Tudo aqui é fictício: empresa, pessoas, documentos, placas e telefones.
//
// Cenário: a construtora tem 4 obras na região de Marília e um alojamento perto de cada uma, mais 11 frentes
// de expansão espalhadas pelo Brasil (cada uma com alojamento e equipe própria, só para povoar o mapa).
//   - Residencial Vale do Aguapeí (Marília)      → República Centro (Marília)
//   - Duplicação SP-294, lote 2 (Pompéia)          → Alojamento Pompéia
//   - Centro de Distribuição Assis (Assis)        → Alojamento Assis
//   - UBS Jardim Europa (Ourinhos)                 → Alojamento Ourinhos
// Gera 6 meses de histórico (estadias, viagens, manutenções e ocorrências) terminando hoje,
// então os números do painel sempre parecem "do dia".
//
// Uso pelo terminal: npm run seed (depois do npm run criar-banco, com o banco ainda vazio).
// Também é usado pelo botão "Carregar exemplos" da tela Colaboradores (só admin, banco vazio).
const db = require('./colunasUsuario');
const bcrypt = require('bcryptjs');
const auditoria = require('../services/Auditoria');
const contexto = require('./contexto');

class CargaExemplos {
  constructor() {
    // Semente fixa: todo mundo do grupo gera exatamente os mesmos dados.
    this.semente = 20260501;
    this.msHora = 3600000;
    this.msDia = 24 * this.msHora;
    this.agora = Date.now();
    this.inicio = this.agora - 180 * this.msDia;
    this.futuro = this.agora + 3650 * this.msDia;
    this.ocupacao = {};

    this.obras = {
      vale: 'Residencial Vale do Aguapeí · Marília',
      rodovia: 'Duplicação SP-294 · Pompéia',
      assis: 'Centro de Distribuição · Assis',
      ourinhos: 'UBS Jardim Europa · Ourinhos',
      sede: 'Sede · Marília'
    };

    // [nome, matrícula, cargo, obra, CNH, dias até a CNH vencer (negativo = vencida)]
    this.equipe = [
      ['Ricardo Nogueira', 'AG-101', 'Engenheiro Civil Residente', 'vale', 'B', 820],
      ['Juliana Prado', 'AG-102', 'Técnica em Segurança do Trabalho', 'sede', 'B', 540],
      ['Sérgio Antunes', 'AG-103', 'Mestre de Obras', 'vale', 'B', 410],
      ['Paulo Henrique Lima', 'AG-104', 'Encarregado de Obra', 'rodovia', 'B,C', 380],
      ['Edson Carvalho', 'AG-105', 'Encarregado de Obra', 'assis', 'B', 15],
      ['Wellington Rocha', 'AG-106', 'Encarregado de Obra', 'ourinhos', 'B', 260],
      ['Adriano Batista', 'AG-107', 'Motorista de Van', 'rodovia', 'D', 22],
      ['Cláudio Mendes', 'AG-108', 'Motorista de Caminhão', 'rodovia', 'C,E', 700],
      ['Gilmar Teixeira', 'AG-109', 'Operador de Retroescavadeira', 'rodovia', 'B,C', 610],
      ['Renato Siqueira', 'AG-110', 'Topógrafo', 'rodovia', 'A,B', 900],
      ['Diego Fontana', 'AG-111', 'Eletricista Predial', 'vale', 'B', 470],
      ['Marcelo Araújo', 'AG-112', 'Encanador', 'vale', null, null],
      ['José Aparecido Silva', 'AG-113', 'Pedreiro', 'vale', null, null],
      ['Luiz Fernando Costa', 'AG-114', 'Pedreiro', 'assis', 'B', -40],
      ['Anderson Moraes', 'AG-115', 'Armador', 'assis', null, null],
      ['Rogério Barros', 'AG-116', 'Carpinteiro de Formas', 'assis', 'B', 330],
      ['Fábio Lourenço', 'AG-117', 'Soldador', 'assis', 'B', 200],
      ['Thiago Ribeiro', 'AG-118', 'Pintor', 'ourinhos', null, null],
      ['Everton Dias', 'AG-119', 'Azulejista', 'ourinhos', null, null],
      ['Rafael Gomes', 'AG-120', 'Servente', 'ourinhos', null, null],
      ['Leonardo Pires', 'AG-121', 'Servente', 'rodovia', null, null],
      ['Márcio Vieira', 'AG-122', 'Operador de Rolo Compactador', 'rodovia', 'C', 150],
      ['Daniel Ferraz', 'AG-123', 'Apontador de Obra', 'rodovia', 'B', 640],
      ['Samuel Correia', 'AG-124', 'Almoxarife', 'sede', 'B', 75],
      ['Vanessa Ramos', 'AG-125', 'Auxiliar Administrativa', 'sede', 'B', 1100],
      ['Gustavo Henrique Melo', 'AG-126', 'Estagiário de Engenharia', 'vale', 'B', 1300],
      ['Alexandre Tavares', 'AG-127', 'Pedreiro', 'rodovia', null, null],
      ['Cristiano Leite', 'AG-128', 'Eletricista de Força', 'assis', 'B', 480]
    ];

    // Alojamentos: [nome, cidade, bairro, rua, índice do responsável na equipe, quartos]
    // Quartos: [nome, área em m², camas] — "C" = cama, "B" = beliche (2 leitos).
    // As áreas respeitam a NR-24: 3 m² por cama e 4,5 m² por beliche.
    this.alojamentos = [
      ['República Centro', 'Marília', 'Centro', 'Rua São Luiz, 412', 2, [['Q1', 14, 'CCCC'], ['Q2', 12, 'BB']]],
      ['Alojamento Pompéia', 'Pompéia', 'Vila Nova', 'Rua Nove de Julho, 88', 3, [['Q1', 18, 'BBB'], ['Q2', 18, 'BBB'], ['Q3', 9, 'CCC']]],
      ['Alojamento Assis', 'Assis', 'Vila Operária', 'Rua Floriano Peixoto, 1290', 4, [['Q1', 16, 'BBC'], ['Q2', 14, 'BB']]],
      ['Alojamento Ourinhos', 'Ourinhos', 'Jardim Europa', 'Rua Paris, 57', 5, [['Q1', 12, 'CCCC']]]
    ];

    // Expansão pelo Brasil: [cidade, UF, bairro, rua]. Cada frente ganha uma obra, um alojamento (7 leitos, dentro
    // da NR-24) e 4 colaboradores; o responsável é um dos encarregados/engenheiros da equipe de Marília.
    const frentes = [
      ['Manaus', 'AM', 'Distrito Industrial', 'Av. Torquato Tapajós, 1200'],
      ['Belém', 'PA', 'Marco', 'Tv. Perebebuí, 640'],
      ['Porto Velho', 'RO', 'Areal', 'Rua Dom Pedro II, 315'],
      ['Palmas', 'TO', 'Plano Diretor Sul', 'Quadra 603 Sul, Alameda 12'],
      ['Fortaleza', 'CE', 'Messejana', 'Av. Frei Cirilo, 2310'],
      ['Recife', 'PE', 'Ipsep', 'Rua Padre Roma, 88'],
      ['Salvador', 'BA', 'Pirajá', 'Estrada Velha do Aeroporto, 450'],
      ['Cuiabá', 'MT', 'Coxipó', 'Av. Fernando Corrêa da Costa, 970'],
      ['Goiânia', 'GO', 'Setor Campinas', 'Rua 24, 215'],
      ['Belo Horizonte', 'MG', 'Barreiro', 'Rua Rio Pomba, 130'],
      ['Porto Alegre', 'RS', 'Sarandi', 'Av. Assis Brasil, 3500'],
      ['Teresina', 'PI', 'Dirceu', 'Av. Henry Wall de Carvalho, 410'],
      ['São Luís', 'MA', 'Anil', 'Av. Jerônimo de Albuquerque, 1850'],
      ['Natal', 'RN', 'Lagoa Nova', 'Av. Senador Salgado Filho, 2200'],
      ['João Pessoa', 'PB', 'Bairro dos Estados', 'Av. Epitácio Pessoa, 960'],
      ['Maceió', 'AL', 'Farol', 'Rua Barão de Anadia, 125'],
      ['Aracaju', 'SE', 'Atalaia', 'Av. Santos Dumont, 740'],
      ['Rio Branco', 'AC', 'Bosque', 'Av. Ceará, 1530'],
      ['Boa Vista', 'RR', 'Mecejana', 'Av. Ville Roy, 3010'],
      ['Macapá', 'AP', 'Santa Rita', 'Rod. Duca Serra, 88'],
      ['Campo Grande', 'MS', 'Tiradentes', 'Av. Tamandaré, 1475'],
      ['Brasília', 'DF', 'Taguatinga Norte', 'QNA 12, Lote 7'],
      ['Vitória', 'ES', 'Jardim Camburi', 'Av. Dante Michelini, 5300'],
      ['Rio de Janeiro', 'RJ', 'Campo Grande', 'Estrada do Mendanha, 2500'],
      ['Florianópolis', 'SC', 'Capoeiras', 'Rua Prof. Pedro Dias, 210'],
      ['Curitiba', 'PR', 'Cidade Industrial', 'Rua Mateus Leme, 4120'],
      ['Uberlândia', 'MG', 'Distrito Industrial', 'Av. Torquato Neves, 900']
    ];
    const nomes = ['Aldo', 'Bruno', 'Caio', 'Davi', 'Elias', 'Fabrício', 'Gabriel', 'Heitor', 'Igor', 'João', 'Kleber', 'Lucas', 'Murilo', 'Nelson', 'Orlando', 'Paulo', 'Quirino', 'Rômulo', 'Sandro', 'Tadeu'];
    const sobrenomes = ['Almeida', 'Barbosa', 'Cardoso', 'Duarte', 'Esteves', 'Farias', 'Guedes', 'Holanda', 'Inácio', 'Jardim', 'Lacerda', 'Moura', 'Neves', 'Oliveira', 'Pacheco', 'Queiroz', 'Rezende', 'Siqueira', 'Torres', 'Uchoa', 'Vieira', 'Xavier', 'Zanetti'];
    const cargos = ['Pedreiro', 'Servente', 'Carpinteiro de Formas', 'Armador', 'Eletricista Predial', 'Encanador', 'Pintor', 'Soldador'];
    const responsaveis = [2, 3, 4, 5];
    this.chavesObra = ['vale', 'rodovia', 'assis', 'ourinhos'];
    this.chavesExpansao = new Set();
    this.frentesInfo = [];
    let seq = 0;
    frentes.forEach((f, i) => {
      const chave = 'f' + (i + 1);
      this.chavesObra.push(chave);
      this.chavesExpansao.add(chave);
      this.frentesInfo.push({ chave: chave, cidade: f[0], uf: f[1] });
      this.obras[chave] = 'Frente de obra · ' + f[0] + '/' + f[1];
      this.alojamentos.push([
        'Alojamento ' + f[0], f[0] + '/' + f[1], f[2], f[3], responsaveis[i % responsaveis.length],
        [['Q1', 9, 'CCC'], ['Q2', 9, 'BB']]
      ]);
      for (let k = 0; k < 4; k++) {
        const n = seq++;
        this.equipe.push([
          nomes[(n * 7 + 1) % nomes.length] + ' ' + sobrenomes[(n * 11 + 2) % sobrenomes.length],
          'AG-' + (201 + n), cargos[(n * 3 + k) % cargos.length], chave, null, null
        ]);
      }
    });

    // Frota: [placa, modelo, lugares, CNH exigida, km inicial, dias até licenciamento, dias até seguro]
    this.frota = [
      ['RTA-4B21', 'Toyota Hilux CD', 5, 'B', 58200, 210, 140],
      ['RTA-7C05', 'Toyota Hilux CD', 5, 'B', 72400, 95, 18],
      ['FSX-2E48', 'Fiat Strada Endurance', 2, 'B', 31800, 280, 260],
      ['GKD-6H13', 'Fiat Toro Freedom', 5, 'B', 44100, 160, 120],
      ['QPL-3J90', 'Volkswagen Saveiro', 2, 'B', 66900, 60, 9],
      ['BCN-8F72', 'Volkswagen Gol', 5, 'B', 81200, 240, 200],
      ['MHG-5K34', 'Mercedes-Benz Sprinter 416', 16, 'D', 104800, 110, 70],
      ['DRS-1L66', 'Renault Master Minibus', 15, 'D', 93500, 45, 35],
      ['HVR-9M08', 'Volkswagen Delivery 11.180', 3, 'C', 128300, 190, 150],
      ['JTK-2N57', 'Ford Cargo 2429 Basculante', 2, 'C', 156700, 130, 100]
    ];

    // ----- operação "de alguns meses": mais gente, mais carros, mais histórico -----
    // Um motorista (CNH B) por frente de obra e mais 8 colaboradores nas obras de Marília.
    const motoristasFrente = [
      ['Reinaldo Sampaio', 620], ['Edvaldo Pinheiro', 340], ['Osmar Teles', 910], ['Cleber Magalhães', 75],
      ['Wagner Furtado', 450], ['Nilton Brandão', 20], ['Jurandir Cabral', 700], ['Hélio Menezes', 380],
      ['Adilson Prates', 540], ['Marcos Vinícius Leal', 150], ['Evaristo Dornelles', 260],
      ['Ubiratan Coelho', 410], ['Gerson Amaral', 830], ['Alex Sandro Pena', 95], ['Josué Bittencourt', 570],
      ['Elton Varjão', 215], ['Cássio Montenegro', 760], ['Raimundo Nonato', 330], ['Dalton Ferrari', 60],
      ['Silvio Gadelha', 480], ['Orestes Viana', 690], ['Anselmo Tavora', 140], ['Wilson Bastos', 520],
      ['Jaime Corrêa', 310], ['Nivaldo Peixoto', 880], ['Tiago Salgado', 205], ['Claudemir Ramos', 640]
    ];
    this.frentesInfo.forEach((f, i) => {
      this.equipe.push([motoristasFrente[i][0], 'AG-' + (401 + i), 'Motorista', f.chave, 'B', motoristasFrente[i][1]]);
    });
    const baseExtra = [
      ['Jonas Pereira', 'Servente', 'vale'], ['Bruna Salles', 'Técnica de Edificações', 'rodovia'],
      ['Matheus Antunes', 'Pedreiro', 'assis'], ['Priscila Nunes', 'Auxiliar de Escritório', 'ourinhos'],
      ['Otávio Brandão', 'Servente', 'rodovia'], ['Karina Lopes', 'Almoxarife', 'vale'],
      ['Vitor Hugo Dantas', 'Eletricista de Força', 'assis'], ['Simone Aguiar', 'Auxiliar Administrativa', 'ourinhos']
    ];
    baseExtra.forEach((b, i) => this.equipe.push([b[0], 'AG-' + (501 + i), b[1], b[2], null, null]));

    // Mais carros: 3 em Marília e 1 picape em cada frente. [placa, modelo, lugares, CNH, km, dias lic., dias seguro, obra, destinos]
    this.frota.push(
      ['RVK-3C58', 'Toyota Hilux CD', 5, 'B', 41200, 175, 130, null, null],
      ['FTQ-7D20', 'Fiat Fiorino', 2, 'B', 52300, 85, 55, null, null],
      ['GHX-1B46', 'Volkswagen Amarok', 5, 'B', 36800, 300, 240, null, null]
    );
    const picapes = ['Toyota Hilux CD', 'Fiat Strada Endurance', 'Volkswagen Amarok', 'Ford Ranger', 'Chevrolet S10', 'Mitsubishi L200'];
    const placas = ['NAM-2E10', 'OPB-4F77', 'NRC-8A31', 'QTL-5H92', 'PMF-6C14', 'RBE-9G25', 'SAL-3J68', 'NTM-7K03', 'PGO-1M59', 'QBH-4N86', 'IRS-8P12',
      'TER-1A23', 'SLZ-4B56', 'NAT-7C89', 'JPA-2D34', 'MCZ-5E67', 'AJU-8F90', 'RBR-3G12', 'BVB-6H45', 'MCP-9J78', 'CGR-1K01',
      'BSB-4L34', 'VIX-7M67', 'RIO-2N90', 'FLN-5P23', 'CWB-8Q56', 'UDI-3R89'];
    this.frentesInfo.forEach((f, i) => {
      const modelo = picapes[i % picapes.length];
      this.frota.push([
        placas[i], modelo, modelo.indexOf('Strada') !== -1 ? 2 : 5, 'B', 8000 + ((i * 7919) % 42000), 40 + ((i * 53) % 300), 25 + ((i * 41) % 280), f.chave,
        [
          this.obras[f.chave], 'Almoxarifado · ' + f.cidade, 'Fornecedor de materiais · ' + f.cidade,
          'Posto de combustível · ' + f.cidade, 'Concreteira · ' + f.cidade
        ]
      ]);
    });

    // Modelos de ocorrência: [tipo, descrição, solução]
    this.modelosOcorrencia = [
      ['manutencao', 'Chuveiro do banheiro sem aquecimento', 'Resistência trocada'],
      ['manutencao', 'Vazamento na torneira da cozinha', 'Vedação trocada'],
      ['manutencao', 'Ar-condicionado do Q1 não gela', 'Limpeza e recarga de gás'],
      ['manutencao', 'Lâmpada queimada no corredor', 'Lâmpada de LED instalada'],
      ['manutencao', 'Fechadura da porta principal emperrando', 'Fechadura substituída'],
      ['manutencao', 'Geladeira da cozinha parou de gelar', 'Termostato trocado'],
      ['manutencao', 'Infiltração no teto do Q2 depois da chuva', 'Telhado revisado e calha desentupida'],
      ['manutencao', 'Descarga do banheiro vazando', 'Kit de reparo da caixa acoplada trocado'],
      ['manutencao', 'Tomada do Q1 soltando faísca', 'Tomada e fiação trocadas pelo eletricista'],
      ['manutencao', 'Ventilador de teto fazendo barulho', 'Rolamento lubrificado e hélice recolocada'],
      ['manutencao', 'Falta de água pela manhã', 'Boia da caixa d’água regulada'],
      ['reclamacao', 'Barulho depois das 22h no Q2', 'Conversa com os envolvidos e reforço das regras da casa'],
      ['reclamacao', 'Banheiro sem limpeza no fim de semana', 'Escala de limpeza refeita'],
      ['reclamacao', 'Falta de colchão novo em uma cama', 'Colchão substituído'],
      ['reclamacao', 'Cozinha com pouco espaço para guardar marmita', 'Prateleira extra instalada'],
      ['conflito', 'Discussão por causa do uso da máquina de lavar', 'Escala de uso combinada com o encarregado'],
      ['conflito', 'Desentendimento por troca de turno no banheiro', 'Horários redistribuídos'],
      ['regra', 'Entrada de visitante após as 22h sem aviso', 'Advertência verbal e registro'],
      ['regra', 'Bebida alcoólica encontrada no quarto', 'Advertência formal e comunicado ao encarregado'],
      ['regra', 'Cigarro dentro do quarto', 'Orientação e sinalização de área para fumantes'],
      ['outro', 'Pedido de mais um armário no Q2', 'Armário de aço instalado'],
      ['outro', 'Solicitação de ponto de carregador extra', 'Régua de tomadas instalada'],
      ['outro', 'Pedido de filtro de água novo', 'Filtro instalado']
    ];

    this.eventos = []; // histórico de auditoria montado durante a carga e gravado em ordem cronológica
    this.atores = [];

    this.destinos = [
      this.obras.vale,
      this.obras.rodovia,
      this.obras.assis,
      this.obras.ourinhos,
      'Almoxarifado Central · Marília',
      'Fornecedor de aço · Bauru',
      'Concreteira · Garça',
      'Posto Rodovia SP-294',
      'Sede · Marília'
    ];

    // Usuários do sistema (além do admin criado pelo criar-banco). Senha de todos: Aguapei@2026.
    this.usuarios = [
      ['Patrícia Moreira', 'patricia.moreira@construtora-aguapei.com.br', '14998214433', 'operador'],
      ['Rodrigo Albuquerque', 'rodrigo.albuquerque@construtora-aguapei.com.br', '14997302815', 'operador'],
      ['Helena Castro', 'helena.castro@construtora-aguapei.com.br', '14996127790', 'admin']
    ];

    // Usuários extras do sistema (operadores por região) além dos três da apresentação.
    this.usuarios.push(
      ['Tatiane Rocha', 'tatiane.rocha@construtora-aguapei.com.br', '11998761234', 'operador'],
      ['Gilberto Moura', 'gilberto.moura@construtora-aguapei.com.br', '92991234567', 'operador'],
      ['Cíntia Vasconcelos', 'cintia.vasconcelos@construtora-aguapei.com.br', '85997650021', 'operador'],
      ['Felipe Andrade', 'felipe.andrade@construtora-aguapei.com.br', '71996543210', 'operador'],
      ['Larissa Quintela', 'larissa.quintela@construtora-aguapei.com.br', '51999124578', 'operador'],
      ['Mauro Seixas', 'mauro.seixas@construtora-aguapei.com.br', '31998873344', 'admin']
    );

  }

  /* ===== sorteio com semente fixa (sempre os mesmos dados) ===== */

  sortearNumero() {
    this.semente = (this.semente * 1664525 + 1013904223) % 4294967296;
    return this.semente / 4294967296;
  }

  entre(minimo, maximo) {
    return minimo + Math.floor(this.sortearNumero() * (maximo - minimo + 1));
  }

  escolherDaLista(lista) {
    return lista[Math.floor(this.sortearNumero() * lista.length)];
  }

  /* ===== datas ===== */

  doisDigitos(n) {
    return n < 10 ? '0' + n : String(n);
  }

  formatarDataHora(ms) {
    const d = new Date(ms);
    return (
      d.getFullYear() +
      '-' +
      this.doisDigitos(d.getMonth() + 1) +
      '-' +
      this.doisDigitos(d.getDate()) +
      ' ' +
      this.doisDigitos(d.getHours()) +
      ':' +
      this.doisDigitos(d.getMinutes()) +
      ':00'
    );
  }

  dataEmDias(dias) {
    return this.formatarDataHora(this.agora + dias * this.msDia).slice(0, 10);
  }

  diasAtras(dias) {
    return this.formatarDataHora(this.agora - dias * this.msDia);
  }

  /* ===== agenda: ninguém fica em dois leitos ou dois carros ao mesmo tempo ===== */

  estaLivre(chave, ini, fim) {
    const lista = this.ocupacao[chave] || [];
    return lista.every((intervalo) => fim <= intervalo[0] || ini >= intervalo[1]);
  }

  marcarOcupado(chave, ini, fim) {
    if (!this.ocupacao[chave]) this.ocupacao[chave] = [];
    this.ocupacao[chave].push([ini, fim]);
  }

  // Anota um fato para o histórico de auditoria; tudo é gravado em ordem de data no fim da carga.
  evento(ms, acao, tabela, registroId, resumo, antes, depois) {
    this.eventos.push({
      ms: ms,
      acao: acao,
      tabela: tabela,
      registroId: registroId,
      resumo: resumo,
      antes: antes || null,
      depois: depois || null,
      ator: this.escolherDaLista(this.atores)
    });
  }

  gravarHistorico() {
    this.eventos
      .filter((e) => e.ms <= this.agora)
      .sort((a, b) => a.ms - b.ms)
      .forEach((e) => {
        auditoria.registrarLog({
          usuarioId: e.ator.id,
          acao: e.acao,
          tabela: e.tabela,
          registroId: e.registroId,
          resumo: e.resumo,
          antes: e.antes,
          depois: e.depois,
          quando: this.formatarDataHora(e.ms)
        });
      });
    return this.eventos.length;
  }

  cnhServePara(cnh, exigida) {
    const categorias = cnh.replace(/[^A-E]/g, '');
    if (exigida === 'B') return /[BCDE]/.test(categorias);
    if (exigida === 'C') return /[CDE]/.test(categorias);
    if (exigida === 'D') return /[DE]/.test(categorias);
    return categorias.indexOf(exigida) !== -1;
  }

  // CPF fictício, mas com os dígitos verificadores certos (passa na validação do cadastro).
  gerarCpf(base) {
    const numeros = String(base).padStart(9, '0').split('').map(Number);
    let soma = numeros.reduce((total, n, i) => total + n * (10 - i), 0);
    let resto = soma % 11;
    numeros.push(resto < 2 ? 0 : 11 - resto);
    soma = numeros.reduce((total, n, i) => total + n * (11 - i), 0);
    resto = soma % 11;
    numeros.push(resto < 2 ? 0 : 11 - resto);
    return numeros.join('');
  }

  /* ===== cada parte do cenário ===== */

  criarEquipe() {
    const inserir = db.prepare(
      'INSERT INTO pessoa (nome, matricula, cargo, obra, telefone, cnh_categorias, cnh_validade, ativo) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
    );
    return this.equipe.map((item, indice) => {
      // celulares do DDD 14 com números variados
      const telefone = '1499' + String(1000000 + ((indice * 7919 + 3251) % 9000000)).slice(0, 7);
      const resultado = inserir.run(
        item[0],
        item[1],
        item[2],
        this.obras[item[3]],
        telefone,
        item[4],
        item[5] === null ? null : this.dataEmDias(item[5])
      );
      const id = Number(resultado.lastInsertRowid);
      this.evento(this.inicio - 2 * this.msDia + indice * 90000, 'criou', 'pessoa', id, 'Cadastrou o colaborador ' + item[0], null, {
        nome: item[0], matricula: item[1], cargo: item[2], obra: this.obras[item[3]]
      });
      return {
        id: id,
        nome: item[0],
        obra: item[3],
        cnh: item[4],
        validade: item[5]
      };
    });
  }

  criarAlojamentos(pessoas) {
    const inserirAloj = db.prepare(
      'INSERT INTO alojamento (nome, responsavel_id, cidade, rua, bairro, ativo) VALUES (?, ?, ?, ?, ?, 1)'
    );
    const inserirQuarto = db.prepare('INSERT INTO quarto (alojamento_id, nome, area_m2) VALUES (?, ?, ?)');
    const inserirLeito = db.prepare('INSERT INTO leito (quarto_id, codigo, tipo) VALUES (?, ?, ?)');

    const ids = [];
    const leitos = [];
    this.alojamentos.forEach((aloj) => {
      const alojId = Number(
        inserirAloj.run(aloj[0], pessoas[aloj[4]].id, aloj[1], aloj[3], aloj[2]).lastInsertRowid
      );
      ids.push(alojId);
      this.evento(this.inicio - 2 * this.msDia + ids.length * 120000, 'criou', 'alojamento', alojId, 'Cadastrou o alojamento ' + aloj[0] + ' (' + aloj[1] + ')', null, {
        nome: aloj[0], cidade: aloj[1]
      });

      aloj[5].forEach((quarto) => {
        const quartoId = Number(inserirQuarto.run(alojId, quarto[0], quarto[1]).lastInsertRowid);
        let numero = 1;
        const criarLeito = (tipo) => {
          const codigo = quarto[0] + '-' + this.doisDigitos(numero++);
          const leitoId = Number(inserirLeito.run(quartoId, codigo, tipo).lastInsertRowid);
          leitos.push({ id: leitoId, aloj: alojId, codigo: codigo, alojNome: aloj[0] });
        };
        quarto[2].split('').forEach((letra) => {
          if (letra === 'C') {
            criarLeito('cama');
          } else {
            criarLeito('beliche_baixo');
            criarLeito('beliche_cima');
          }
        });
      });
    });
    return { ids: ids, leitos: leitos };
  }

  // Quebra uma estadia longa nos fins de semana das últimas 4 semanas: [[início, fim], ..., [último início, null]].
  // Só quem já estava há mais de 3 semanas alojado entra nesse ritmo, e nem todo mundo vai em todos os fins de semana.
  segmentosDeEstadia(ini) {
    if (ini > this.agora - 21 * this.msDia || this.sortearNumero() > 0.6) return [[ini, null]];
    const partes = [];
    let cursor = ini;
    for (let dias = 28; dias >= 0; dias--) {
      const dia = new Date(this.agora - dias * this.msDia);
      if (dia.getDay() !== 5) continue;
      const sexta = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 18, 0, 0).getTime();
      const segunda = sexta + 2 * this.msDia + 13 * this.msHora;
      if (sexta < cursor + this.msDia || segunda >= this.agora || this.sortearNumero() < 0.2) continue;
      partes.push([cursor, sexta]);
      cursor = segunda;
    }
    partes.push([cursor, null]);
    return partes;
  }

  // Cada alojamento recebe primeiro quem trabalha na obra da mesma cidade.
  criarEstadias(pessoas, alojIds, leitos) {
    const obraDoAlojamento = {};
    this.chavesObra.forEach((obra, i) => {
      obraDoAlojamento[alojIds[i]] = obra;
    });
    const inserir = db.prepare('INSERT INTO estadia (pessoa_id, leito_id, inicio, fim) VALUES (?, ?, ?, ?)');
    const ultimoFim = {};
    const ultimaSaidaDaPessoa = {};

    const candidatosPara = (leito, ini, fim) => {
      const daObra = pessoas.filter(
        (p) => p.obra === obraDoAlojamento[leito.aloj] && this.estaLivre('e' + p.id, ini, fim)
      );
      if (daObra.length > 0 || this.chavesExpansao.has(obraDoAlojamento[leito.aloj])) return daObra;
      return pessoas.filter((p) => p.obra !== 'sede' && this.estaLivre('e' + p.id, ini, fim));
    };

    // estadias que já terminaram
    leitos.forEach((leito) => {
      let tempo = this.inicio + this.entre(0, 20) * this.msDia;
      for (let tentativa = 0; tentativa < 6; tentativa++) {
        const fim = tempo + this.entre(15, 60) * this.msDia;
        if (fim > this.agora - 5 * this.msDia) break;
        const candidatos = candidatosPara(leito, tempo, fim);
        if (candidatos.length === 0) break;
        const escolhido = this.escolherDaLista(candidatos);
        this.marcarOcupado('e' + escolhido.id, tempo, fim);
        const estadiaId = Number(
          inserir.run(escolhido.id, leito.id, this.formatarDataHora(tempo), this.formatarDataHora(fim)).lastInsertRowid
        );
        const onde = escolhido.nome + ' no leito ' + leito.codigo + ' (' + leito.alojNome + ')';
        this.evento(tempo, 'criou', 'estadia', estadiaId, 'Alojou ' + onde, null, { inicio: this.formatarDataHora(tempo) });
        this.evento(fim, 'alterou', 'estadia', estadiaId, 'Registrou a saída de ' + onde, { fim: null }, { fim: this.formatarDataHora(fim) });
        ultimoFim[leito.id] = fim;
        ultimaSaidaDaPessoa[escolhido.id] = Math.max(ultimaSaidaDaPessoa[escolhido.id] || 0, fim);
        tempo = fim + this.entre(0, 10) * this.msDia;
      }
    });

    // quem está alojado hoje: só gente da obra daquele alojamento (senão o maior "puxa" todo mundo).
    // A pessoa só entra depois de sair do último leito e do último dono do leito.
    let ocupadosAgora = 0;
    leitos.forEach((leito) => {
      if (this.sortearNumero() > 0.85) return;
      const daObra = pessoas.filter(
        (p) => p.obra === obraDoAlojamento[leito.aloj] && this.estaLivre('e' + p.id, this.agora - this.msDia, this.futuro)
      );
      if (daObra.length === 0) return;
      const escolhido = this.escolherDaLista(daObra);
      const podeEntrar = Math.max(ultimoFim[leito.id] || this.inicio, ultimaSaidaDaPessoa[escolhido.id] || this.inicio);
      const ini = Math.min(podeEntrar + this.entre(1, 5) * this.msDia, this.agora - 2 * this.msDia);
      if (ini <= podeEntrar || !this.estaLivre('e' + escolhido.id, ini, this.futuro)) return;
      this.marcarOcupado('e' + escolhido.id, ini, this.futuro);
      // Parte do pessoal vai pra casa no fim de semana (sexta 18h até segunda 7h): a ocupação sobe e desce na semana.
      const nomeNoLeito = escolhido.nome + ' no leito ' + leito.codigo + ' (' + leito.alojNome + ')';
      this.segmentosDeEstadia(ini).forEach(([segIni, segFim]) => {
        const estadiaId = Number(
          inserir.run(escolhido.id, leito.id, this.formatarDataHora(segIni), segFim === null ? null : this.formatarDataHora(segFim)).lastInsertRowid
        );
        this.evento(segIni, 'criou', 'estadia', estadiaId, 'Alojou ' + nomeNoLeito, null, { inicio: this.formatarDataHora(segIni) });
        if (segFim !== null) {
          this.evento(segFim, 'alterou', 'estadia', estadiaId, 'Registrou a saída de ' + nomeNoLeito + ' (fim de semana em casa)', { fim: null }, {
            fim: this.formatarDataHora(segFim)
          });
        }
      });
      ocupadosAgora++;
    });
    return ocupadosAgora;
  }

  criarOcorrencias(pessoas, alojIds) {
    const inserir = db.prepare(
      'INSERT INTO ocorrencia (alojamento_id, pessoa_id, tipo, descricao, aberta_em, resolvida_em, solucao) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    // [alojamento, pessoa envolvida, tipo, descrição, aberta há (dias), resolvida há (dias), solução]
    const lista = [
      [0, null, 'manutencao', 'Chuveiro do banheiro social sem aquecimento', 150, 149, 'Resistência trocada'],
      [1, 20, 'reclamacao', 'Barulho depois das 22h no Q2', 120, 118, 'Conversa com os envolvidos e reforço das regras da casa'],
      [2, null, 'manutencao', 'Vazamento na torneira da cozinha', 95, 94, 'Vedação trocada'],
      [1, 8, 'conflito', 'Discussão por causa do uso da máquina de lavar', 70, 69, 'Escala de uso combinada com o encarregado'],
      [3, null, 'manutencao', 'Ventilador de teto do Q1 parou', 48, 46, 'Motor do ventilador substituído'],
      [2, 15, 'regra', 'Entrada de visitante após as 22h sem aviso', 33, 32, 'Advertência verbal e registro'],
      [0, null, 'outro', 'Pedido de mais um armário no Q2', 20, 12, 'Armário de aço instalado'],
      [1, null, 'manutencao', 'Janela do Q1 não fecha direito', 9, null, null],
      [2, null, 'manutencao', 'Fiação exposta perto do tanque', 2, null, null]
    ];
    const registrar = (alojIdx, pessoaId, tipo, descricao, abertaMs, resolvidaMs, solucao) => {
      const id = Number(
        inserir.run(
          alojIds[alojIdx],
          pessoaId,
          tipo,
          descricao,
          this.formatarDataHora(abertaMs),
          resolvidaMs === null ? null : this.formatarDataHora(resolvidaMs),
          solucao
        ).lastInsertRowid
      );
      this.evento(abertaMs, 'criou', 'ocorrencia', id, 'Abriu ocorrência: ' + descricao, null, { tipo: tipo });
      if (resolvidaMs !== null) {
        this.evento(resolvidaMs, 'alterou', 'ocorrencia', id, 'Resolveu ocorrência: ' + descricao, { resolvida_em: null }, { solucao: solucao });
      }
    };
    lista.forEach((o) => {
      registrar(
        o[0],
        o[1] === null ? null : pessoas[o[1]].id,
        o[2],
        o[3],
        this.agora - o[4] * this.msDia,
        o[5] === null ? null : this.agora - o[5] * this.msDia,
        o[6]
      );
    });

    // Seis meses de rotina nos alojamentos: dezenas de ocorrências já resolvidas e algumas ainda abertas.
    let total = lista.length;
    const sortear = (aberta) => {
      const i = this.entre(0, alojIds.length - 1);
      const modelo = this.escolherDaLista(this.modelosOcorrencia);
      const envolvidos = pessoas.filter((p) => p.obra === this.chavesObra[i]);
      const pessoa = modelo[0] !== 'manutencao' && envolvidos.length > 0 ? this.escolherDaLista(envolvidos) : null;
      return { i: i, modelo: modelo, pessoaId: pessoa ? pessoa.id : null };
    };
    for (let n = 0; n < 150; n++) {
      const o = sortear(false);
      const dias = this.entre(8, 175) + this.sortearNumero();
      const duracao = 0.2 + this.sortearNumero() * (o.modelo[0] === 'manutencao' ? 8 : 3);
      registrar(o.i, o.pessoaId, o.modelo[0], o.modelo[1], this.agora - dias * this.msDia, this.agora - (dias - duracao) * this.msDia, o.modelo[2]);
      total++;
    }
    // abertas agora: cinco recentes e duas paradas há semanas (para o alerta de ocorrência antiga)
    [2, 3, 4, 5, 6, 8, 9, 11, 13, 24, 37].forEach((dias) => {
      const o = sortear(true);
      registrar(o.i, o.pessoaId, o.modelo[0], o.modelo[1], this.agora - (dias + this.sortearNumero()) * this.msDia, null, null);
      total++;
    });
    return total;
  }

  criarFrota() {
    const inserir = db.prepare(
      'INSERT INTO veiculo (placa, modelo, lugares, categoria_cnh_exigida, km_inicial, licenciamento_validade, seguro_validade, ativo) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
    );
    return this.frota.map((v) => {
      const id = Number(
        inserir.run(v[0], v[1], v[2], v[3], v[4], this.dataEmDias(v[5]), this.dataEmDias(v[6])).lastInsertRowid
      );
      this.evento(this.inicio - 2 * this.msDia + 600000, 'criou', 'veiculo', id, 'Cadastrou o veículo ' + v[1] + ' ' + v[0], null, {
        placa: v[0], modelo: v[1]
      });
      return {
        id: id, placa: v[0], modelo: v[1], lugares: v[2], cat: v[3], km: v[4], kmInicial: v[4],
        obra: v[7] || null, destinos: v[8] || null
      };
    });
  }

  criarViagens(pessoas, veiculos) {
    const inserirUso = db.prepare(
      'INSERT INTO uso_veiculo (veiculo_id, motorista_id, destino, saida, retorno, km_saida, km_retorno) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const inserirPassageiro = db.prepare('INSERT INTO uso_passageiro (uso_veiculo_id, pessoa_id) VALUES (?, ?)');
    const motoristas = pessoas.filter((p) => p.cnh);
    let total = 0;

    veiculos.forEach((veiculo, indice) => {
      let tempo = this.inicio + this.entre(0, 5) * this.msDia;
      let km = veiculo.km;
      let viagensDoVeiculo = 0;
      // cada frente usa o próprio carro e a própria equipe; os carros de Marília só circulam pela equipe de Marília
      const doGrupo = (p) => (veiculo.obra ? p.obra === veiculo.obra : !this.chavesExpansao.has(p.obra));

      while (tempo < this.agora - 2 * this.msDia) {
        const fim = tempo + this.entre(2, 30) * this.msHora;
        if (fim > this.agora - this.msDia) break;

        // carro na oficina não sai: pula para depois da manutenção
        if (!this.estaLivre('m' + veiculo.id, tempo, fim)) {
          tempo = fim + this.msDia;
          continue;
        }

        // só dirige quem tem a categoria certa e estava com a CNH válida na data
        const aptos = motoristas.filter((p) => {
          const cnhValidaNaData =
            p.validade === null || this.formatarDataHora(fim).slice(0, 10) <= this.dataEmDias(p.validade);
          return doGrupo(p) && this.cnhServePara(p.cnh, veiculo.cat) && cnhValidaNaData && this.estaLivre('v' + p.id, tempo, fim);
        });
        if (aptos.length === 0) {
          tempo = fim + this.msDia;
          continue;
        }

        const motorista = this.escolherDaLista(aptos);
        // a Saveiro tem 38 km rodados sem anotação numa viagem, para o alerta de quilometragem aparecer
        const kmSaida = km + (indice === 4 && viagensDoVeiculo === 5 ? 38 : 0);
        const kmVolta = kmSaida + this.entre(20, 380);
        this.marcarOcupado('v' + motorista.id, tempo, fim);

        const destino = this.escolherDaLista(veiculo.destinos || this.destinos);
        const usoId = Number(
          inserirUso.run(
            veiculo.id,
            motorista.id,
            destino,
            this.formatarDataHora(tempo),
            this.formatarDataHora(fim),
            kmSaida,
            kmVolta
          ).lastInsertRowid
        );

        const carro = veiculo.modelo + ' ' + veiculo.placa;
        this.evento(tempo, 'criou', 'uso_veiculo', usoId, 'Registrou a saída de ' + carro + ' com ' + motorista.nome + ' para ' + destino, null, {
          km_saida: kmSaida
        });
        this.evento(fim, 'alterou', 'uso_veiculo', usoId, 'Registrou o retorno de ' + carro + ' (' + (kmVolta - kmSaida) + ' km rodados)', { retorno: null }, {
          km_retorno: kmVolta
        });

        const quantosPassageiros = Math.min(veiculo.lugares - 1, this.entre(0, veiculo.lugares > 5 ? 8 : 3));
        const jaNoCarro = {};
        for (let i = 0; i < quantosPassageiros; i++) {
          const livres = pessoas.filter(
            (p) => doGrupo(p) && p.id !== motorista.id && !jaNoCarro[p.id] && this.estaLivre('v' + p.id, tempo, fim)
          );
          if (livres.length === 0) break;
          const passageiro = this.escolherDaLista(livres);
          jaNoCarro[passageiro.id] = true;
          this.marcarOcupado('v' + passageiro.id, tempo, fim);
          inserirPassageiro.run(usoId, passageiro.id);
        }

        km = kmVolta;
        viagensDoVeiculo++;
        total++;
        tempo = fim + this.entre(0, 4) * this.msDia + this.entre(1, 12) * this.msHora;
      }
      veiculo.km = km;
    });

    // Três veículos na rua agora: dois dentro do prazo e a Sprinter atrasada (para o alerta aparecer).
    const saidaAgora = (veiculo, horas, motoristaIdx, destino, passageirosIdx) => {
      const tempo = this.agora - horas * this.msHora;
      const motorista = pessoas[motoristaIdx];
      if (!this.estaLivre('v' + motorista.id, tempo, this.futuro)) return;
      const usoId = Number(
        inserirUso.run(veiculo.id, motorista.id, destino, this.formatarDataHora(tempo), null, veiculo.km, null)
          .lastInsertRowid
      );
      this.marcarOcupado('v' + motorista.id, tempo, this.futuro);
      passageirosIdx.forEach((idx) => {
        if (!this.estaLivre('v' + pessoas[idx].id, tempo, this.futuro)) return;
        inserirPassageiro.run(usoId, pessoas[idx].id);
        this.marcarOcupado('v' + pessoas[idx].id, tempo, this.futuro);
      });
      total++;
    };
    saidaAgora(veiculos[0], 3, 0, this.obras.vale, [25]);
    saidaAgora(veiculos[3], 5, 3, this.obras.rodovia, [9, 22]);
    saidaAgora(veiculos[6], 20, 6, this.obras.rodovia, [20, 26]);
    // e quatro carros das frentes que estão na rua agora, com o motorista da própria frente
    [[13, 2], [16, 4], [20, 1], [22, 6], [27, 3], [30, 5], [34, 2], [38, 7]].forEach(([vi, horas]) => {
      const v = veiculos[vi];
      const idxMot = pessoas.findIndex((p) => p.obra === v.obra && p.cnh);
      const idxPass = pessoas.findIndex((p) => p.obra === v.obra && !p.cnh);
      saidaAgora(v, horas, idxMot, v.destinos[1 + (vi % 3)], idxPass >= 0 ? [idxPass] : []);
    });
    return total;
  }

  // Planeja as manutenções ANTES das viagens, para o carro não aparecer rodando enquanto está na oficina.
  planejarManutencoes(veiculos) {
    const dia = this.msDia;
    this.planoManutencao = [];
    const adicionar = (v, tipo, descricao, iniMs, fimMs) => {
      this.planoManutencao.push({ veiculo: v, tipo: tipo, descricao: descricao, ini: iniMs, fim: fimMs });
      this.marcarOcupado('m' + v.id, iniMs, fimMs === null ? this.futuro : fimMs);
    };

    // [veículo, tipo, descrição, começou há (dias), terminou há (dias ou null = ainda na oficina)]
    [
      [0, 'preventiva', 'Revisão dos 60 mil km', 140, 139],
      [1, 'corretiva', 'Troca de pastilhas e discos de freio', 100, 98],
      [6, 'preventiva', 'Troca de óleo, filtros e correia', 75, 74],
      [8, 'corretiva', 'Reparo no sistema de embreagem', 52, 47],
      [9, 'preventiva', 'Revisão do basculante e lubrificação', 30, 29],
      [5, 'corretiva', 'Alternador com defeito', 25, 22],
      [7, 'corretiva', 'Troca do kit de suspensão dianteira', 8, null],
      [12, 'corretiva', 'Troca do conjunto de embreagem e volante', 5, null],
      [19, 'corretiva', 'Reparo na caixa de direção', 11, null],
      [25, 'corretiva', 'Troca do alternador e da bateria', 4, null],
      [32, 'preventiva', 'Revisão programada dos 40 mil km', 2, null]
    ].forEach((m) => {
      adicionar(veiculos[m[0]], m[1], m[2], this.agora - m[3] * dia, m[4] === null ? null : this.agora - m[4] * dia);
    });

    const preventivas = [
      'Revisão programada', 'Troca de óleo e filtros', 'Alinhamento e balanceamento', 'Troca de pneus', 'Revisão do sistema de freios'
    ];
    const corretivas = [
      'Troca de pastilhas de freio', 'Reparo no ar-condicionado', 'Substituição da bateria', 'Reparo elétrico no painel',
      'Troca de amortecedores', 'Vazamento no radiador', 'Troca da correia dentada', 'Reparo no sistema de arrefecimento'
    ];
    veiculos.forEach((v) => {
      const quantas = this.entre(2, 4);
      for (let k = 0; k < quantas; k++) {
        for (let tentativa = 0; tentativa < 12; tentativa++) {
          const preventiva = this.sortearNumero() < 0.55;
          const iniMs = this.agora - this.entre(12, 170) * dia - this.entre(0, 8) * this.msHora;
          const fimMs = iniMs + (preventiva ? this.entre(1, 2) : this.entre(2, 6)) * dia;
          if (fimMs > this.agora - 3 * dia || !this.estaLivre('m' + v.id, iniMs - dia, fimMs + dia)) continue;
          adicionar(v, preventiva ? 'preventiva' : 'corretiva', this.escolherDaLista(preventiva ? preventivas : corretivas), iniMs, fimMs);
          break;
        }
      }
    });
  }

  criarManutencoes(veiculos) {
    const inserir = db.prepare(
      'INSERT INTO manutencao (veiculo_id, tipo, descricao, inicio, fim, km) VALUES (?, ?, ?, ?, ?, ?)'
    );
    this.planoManutencao
      .sort((a, b) => a.ini - b.ini)
      .forEach((m) => {
        const v = m.veiculo;
        // km aproximado na data: proporcional ao que o carro rodou nos 6 meses de histórico
        const fracao = Math.max(0, Math.min(1, (m.ini - this.inicio) / (this.agora - this.inicio)));
        const km = Math.round(v.kmInicial + (v.km - v.kmInicial) * fracao);
        const id = Number(
          inserir.run(v.id, m.tipo, m.descricao, this.formatarDataHora(m.ini), m.fim === null ? null : this.formatarDataHora(m.fim), km)
            .lastInsertRowid
        );
        this.evento(m.ini, 'criou', 'manutencao', id, 'Registrou a entrada de ' + v.modelo + ' ' + v.placa + ' na oficina: ' + m.descricao, null, {
          tipo: m.tipo
        });
        if (m.fim !== null) {
          this.evento(m.fim, 'alterou', 'manutencao', id, 'Registrou a saída de ' + v.modelo + ' ' + v.placa + ' da oficina', { fim: null }, {
            fim: this.formatarDataHora(m.fim)
          });
        }
      });
    return this.planoManutencao.length;
  }

  // Avisos do sino que já foram lidos ao longo dos meses (os de hoje são gerados pelo próprio sistema).
  criarNotificacoes(pessoas, veiculos, alojamentos) {
    const inserir = db.prepare(
      'INSERT INTO notificacao (tipo, severidade, mensagem, tabela, registro_id, criada_em, lida, enviada_telegram) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    );
    const motoristas = pessoas.filter((p) => p.cnh);
    const modelos = [
      () => {
        const p = this.escolherDaLista(motoristas);
        return ['cnh_vencendo', 'atencao', 'A CNH de ' + p.nome + ' vence em ' + this.entre(5, 30) + ' dias.', 'pessoa', p.id];
      },
      () => {
        const v = this.escolherDaLista(veiculos);
        return ['km_sem_registro', 'critico', v.modelo + ' ' + v.placa + ' rodou ' + this.entre(20, 90) + ' km sem registro de uso.', 'veiculo', v.id];
      },
      () => {
        const v = this.escolherDaLista(veiculos);
        return ['nao_voltou', 'critico', v.modelo + ' ' + v.placa + ' não voltou no prazo (saiu há ' + this.entre(14, 40) + ' h).', 'veiculo', v.id];
      },
      () => {
        const i = this.entre(0, alojamentos.ids.length - 1);
        return ['alojamento_lotado', 'atencao', this.alojamentos[i][0] + ' está sem vagas.', 'alojamento', alojamentos.ids[i]];
      },
      () => {
        const i = this.entre(0, alojamentos.ids.length - 1);
        return ['ocorrencia_antiga', 'atencao', 'Há ocorrência aberta há ' + this.entre(8, 20) + ' dias em ' + this.alojamentos[i][0] + '.', 'alojamento', alojamentos.ids[i]];
      },
      () => {
        const v = this.escolherDaLista(veiculos);
        return ['oficina_longa', 'atencao', v.modelo + ' ' + v.placa + ' está na oficina há ' + this.entre(7, 15) + ' dias.', 'veiculo', v.id];
      },
      () => {
        const v = this.escolherDaLista(veiculos);
        return ['licenciamento_vencendo', 'atencao', 'O licenciamento de ' + v.modelo + ' ' + v.placa + ' vence em ' + this.entre(5, 30) + ' dias.', 'veiculo', v.id];
      },
      () => {
        const v = this.escolherDaLista(veiculos);
        return ['seguro_vencendo', 'atencao', 'O seguro de ' + v.modelo + ' ' + v.placa + ' vence em ' + this.entre(5, 30) + ' dias.', 'veiculo', v.id];
      }
    ];
    const total = 60;
    for (let n = 0; n < total; n++) {
      const [tipo, severidade, mensagem, tabela, registroId] = modelos[n % modelos.length]();
      const quando = this.agora - (this.entre(2, 175) + this.sortearNumero()) * this.msDia;
      inserir.run(tipo, severidade, mensagem, tabela, registroId, this.formatarDataHora(quando), severidade === 'critico' ? 1 : 0);
    }
    return total;
  }

  criarUsuarios() {
    // Usuários de demonstração (com senha pública) só existem no banco de apresentação gerado pelo script.
    // Quando uma empresa de verdade carrega os exemplos pela tela, ela fica só com os próprios usuários.
    if (contexto.emRequisicao()) return 0;
    const senhaHash = bcrypt.hashSync('Aguapei@2026', 10);
    const inserir = db.prepare(
      'INSERT INTO usuario (nome, login, senha_hash, perfil, ativo, email, documento, telefone) VALUES (?, ?, ?, ?, 1, ?, ?, ?)'
    );
    let criados = 0;
    this.usuarios.forEach((u, i) => {
      const login = u[1].split('@')[0];
      const jaExiste = db.prepare('SELECT 1 FROM usuario WHERE login = ? OR email = ?').get(login, u[1]);
      if (jaExiste) return;
      const id = Number(inserir.run(u[0], login, senhaHash, u[3], u[1], this.gerarCpf(318475620 + i * 1371), u[2]).lastInsertRowid);
      this.atores.push({ id: id });
      criados++;
    });
    require('../services/FotosDemo').aplicar(db);
    // O admin do criar-banco também ganha e-mail, para entrar pelo e-mail na apresentação.
    db.prepare(
      "UPDATE usuario SET email = 'administracao@construtora-aguapei.com.br' WHERE login = 'admin' AND email IS NULL"
    ).run();
    return criados;
  }

  /* ===== carga completa ===== */

  // Carrega tudo numa transação e devolve um resumo. Dá erro (sem gravar nada) se o banco já tiver colaboradores.
  carregar() {
    if (db.prepare('SELECT COUNT(*) AS n FROM pessoa').get().n > 0) {
      throw new Error('O banco já possui colaboradores cadastrados.');
    }
    // Transação: se algo falhar no meio, nada fica gravado pela metade.
    db.exec('BEGIN');
    try {
      this.atores = [];
      const usuarios = this.criarUsuarios();
      const admin = db.prepare("SELECT id FROM usuario WHERE perfil = 'admin' ORDER BY id LIMIT 1").get();
      if (!admin) {
        throw new Error('Não há nenhum usuário administrador para registrar a carga.');
      }
      this.atores.unshift({ id: admin.id });
      const pessoas = this.criarEquipe();
      const alojamentos = this.criarAlojamentos(pessoas);
      const alojadosAgora = this.criarEstadias(pessoas, alojamentos.ids, alojamentos.leitos);
      const ocorrencias = this.criarOcorrencias(pessoas, alojamentos.ids);
      const veiculos = this.criarFrota();
      this.planejarManutencoes(veiculos);
      const viagens = this.criarViagens(pessoas, veiculos);
      const manutencoes = this.criarManutencoes(veiculos);
      const notificacoes = this.criarNotificacoes(pessoas, veiculos, alojamentos);
      const eventos = this.gravarHistorico();

      const resumo = {
        colaboradores: pessoas.length,
        alojamentos: alojamentos.ids.length,
        leitos: alojamentos.leitos.length,
        alojadosAgora: alojadosAgora,
        ocorrencias: ocorrencias,
        veiculos: veiculos.length,
        viagens: viagens,
        manutencoes: manutencoes,
        usuarios: usuarios,
        notificacoes: notificacoes,
        eventos: eventos
      };

      db.exec('COMMIT');
      return resumo;
    } catch (erro) {
      db.exec('ROLLBACK');
      throw erro;
    }
  }

  // Versão para o terminal (npm run seed): mostra o resumo ou o erro.
  executar() {
    try {
      const r = this.carregar();
      console.log('Dados da Construtora Aguapeí carregados:');
      console.log(
        '- ' + r.colaboradores + ' colaboradores, ' + r.alojamentos + ' alojamentos, ' + r.leitos +
          ' leitos (' + r.alojadosAgora + ' ocupados agora), ' + r.ocorrencias + ' ocorrências'
      );
      console.log('- ' + r.veiculos + ' veículos, ' + r.viagens + ' viagens, ' + r.manutencoes + ' manutenções');
      console.log('- ' + r.usuarios + ' usuários extras (senha Aguapei@2026), ' + r.notificacoes + ' avisos antigos e ' + r.eventos + ' registros de auditoria');
    } catch (erro) {
      console.log('Não foi possível carregar os dados: ' + erro.message);
      process.exit(1);
    }
  }
}

if (require.main === module) {
  new CargaExemplos().executar();
}

module.exports = CargaExemplos;
