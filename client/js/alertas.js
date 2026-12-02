// Central de Alertas e pendências: reúne todos os avisos operacionais, filtros por severidade e baixa individual ou em lote.
export default class TelaAlertas {
  constructor(ctx) {
    this.ctx = ctx;
    this.nomeEmpresaMenu = document.getElementById('nome-empresa-menu');
    this.usuarioIniciais = document.getElementById('usuario-iniciais');
    this.perfilNome = document.getElementById('perfil-nome');
    this.perfilTipo = document.getElementById('perfil-tipo');
    this.blocoMenuAdmin = document.getElementById('bloco-menu-admin');

    this.kpiPendentes = document.getElementById('kpi-alertas-pendentes');
    this.kpiCriticos = document.getElementById('kpi-alertas-criticos');
    this.kpiAtencao = document.getElementById('kpi-alertas-atencao');
    this.kpiLidos = document.getElementById('kpi-alertas-lidos');
    this.lista = document.getElementById('alertas-lista');
    this.contagem = document.getElementById('alertas-contagem');
    this.campoBusca = document.getElementById('alertas-busca');
    this.botaoMarcarTodas = document.getElementById('botao-marcar-todas-alertas');
    this.toast = document.getElementById('toast-alertas');
    this.timerToast = null;

    this.avisos = [];
    this.filtro = 'pendentes';
    this.rotasPorTabela = {
      pessoa: { rota: 'colaboradores', label: 'Ver colaboradores' },
      veiculo: { rota: 'frota', label: 'Ver frota' },
      uso_veiculo: { rota: 'frota', label: 'Ver frota' },
      manutencao: { rota: 'frota', label: 'Ver frota' },
      alojamento: { rota: 'alojamentos', label: 'Ver alojamentos' },
      ocorrencia: { rota: 'alojamentos', label: 'Ver alojamentos' },
      log_auditoria: { rota: 'auditoria', label: 'Ver auditoria' }
    };

    this.configurarEventos();
    this.iniciar();
  }

  configurarEventos() {
    document.querySelectorAll('.alerta-aba').forEach((aba) => {
      aba.addEventListener('click', () => {
        document.querySelectorAll('.alerta-aba').forEach((outra) => outra.classList.remove('ativa'));
        aba.classList.add('ativa');
        this.filtro = aba.dataset.filtro || 'pendentes';
        this.desenhar();
      });
    });

    this.campoBusca.addEventListener('input', () => this.desenhar());

    document.getElementById('botao-atualizar-alertas').addEventListener('click', () => {
      this.carregar();
    });

    this.botaoMarcarTodas.addEventListener('click', () => {
      this.marcarTodas();
    });
  }

  pegarIniciais(nome) {
    const texto = (nome || '').trim();
    if (texto === '') return '--';
    const partes = texto.split(' ');
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  mostrarToast(texto, tipo) {
    this.toast.textContent = texto;
    this.toast.className = tipo === 'erro' ? 'toast toast-erro' : 'toast';
    this.toast.hidden = false;
    if (this.timerToast) clearTimeout(this.timerToast);
    this.timerToast = setTimeout(() => {
      this.toast.hidden = true;
    }, 3200);
  }

  atualizarKpis() {
    const pendentes = this.avisos.filter((a) => !a.lida);
    const criticos = pendentes.filter((a) => a.severidade === 'critico');
    const atencao = pendentes.filter((a) => a.severidade !== 'critico');
    const lidos = this.avisos.filter((a) => a.lida);

    this.kpiPendentes.textContent = pendentes.length;
    this.kpiCriticos.textContent = criticos.length;
    this.kpiAtencao.textContent = atencao.length;
    this.kpiLidos.textContent = lidos.length;
    this.botaoMarcarTodas.disabled = pendentes.length === 0;
  }

  filtrarLista() {
    const termo = this.campoBusca.value.trim().toLowerCase();
    return this.avisos.filter((aviso) => {
      if (this.filtro === 'pendentes' && aviso.lida) return false;
      if (this.filtro === 'critico' && (aviso.lida || aviso.severidade !== 'critico')) return false;
      if (this.filtro === 'atencao' && (aviso.lida || aviso.severidade === 'critico')) return false;
      if (!termo) return true;
      const texto = [aviso.mensagem, aviso.tipo, aviso.tabela, aviso.severidade]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return texto.includes(termo);
    });
  }

  desenhar() {
    const itens = this.filtrarLista();
    this.contagem.textContent =
      itens.length === 1 ? '1 alerta exibido' : itens.length + ' alertas exibidos';
    this.lista.replaceChildren();

    if (itens.length === 0) {
      const vazio = document.createElement('p');
      vazio.className = 'texto-vazio';
      vazio.textContent =
        this.filtro === 'pendentes'
          ? 'Nenhuma pendência operacional aberta no momento.'
          : 'Nenhum alerta encontrado para esse filtro.';
      this.lista.appendChild(vazio);
      return;
    }

    itens.forEach((aviso) => {
      const critico = aviso.severidade === 'critico';
      const cartao = document.createElement('article');
      cartao.className =
        'alerta-item ' +
        (aviso.lida ? '' : critico ? 'alerta-problema' : 'alerta-atencao');

      const topo = document.createElement('div');
      topo.className = 'unidade-topo';

      const selo = document.createElement('span');
      selo.className =
        'status-tag ' +
        (aviso.lida ? 'status-concluido' : critico ? 'status-problema' : 'status-atencao');
      const ponto = document.createElement('span');
      ponto.className = 'status-ponto';
      selo.append(
        ponto,
        document.createTextNode(aviso.lida ? 'Lido' : critico ? 'Crítico' : 'Atenção')
      );

      const meta = document.createElement('span');
      meta.className = 'unidade-numeros';
      const partesMeta = [];
      if (aviso.criada_em) partesMeta.push(String(aviso.criada_em).slice(0, 16));
      if (aviso.enviada_telegram) partesMeta.push('Telegram');
      meta.textContent = partesMeta.join(' · ');

      topo.append(selo, meta);

      const msg = document.createElement('p');
      msg.className = 'alerta-titulo';
      msg.textContent = aviso.mensagem || '';

      const acoes = document.createElement('div');
      acoes.className = 'acoes-linha ocor-acoes';

      const destino = this.rotasPorTabela[aviso.tabela];
      if (destino) {
        const link = document.createElement('a');
        link.href = destino.rota;
        link.className = 'btn-secundario btn-pequeno';
        link.textContent = destino.label;
        acoes.appendChild(link);
      }

      if (!aviso.lida) {
        const botaoLida = document.createElement('button');
        botaoLida.type = 'button';
        botaoLida.className = 'btn-fantasma btn-pequeno';
        botaoLida.textContent = 'Marcar como lida';
        botaoLida.addEventListener('click', () => this.marcarUma(aviso.id));
        acoes.appendChild(botaoLida);
      }

      cartao.append(topo, msg, acoes);
      this.lista.appendChild(cartao);
    });
  }

  async carregar() {
    const resposta = await chamarApi('/api/notificacoes?todas=1');
    if (!resposta.ok) {
      const erro = document.createElement('p');
      erro.className = 'texto-vazio';
      erro.textContent = resposta.dados.erro || 'Não foi possível carregar os alertas.';
      this.lista.replaceChildren(erro);
      return;
    }

    this.avisos = Array.isArray(resposta.dados.notificacoes) ? resposta.dados.notificacoes : [];
    this.atualizarKpis();
    this.desenhar();
  }

  async marcarUma(id) {
    const resposta = await chamarApi('/api/notificacoes/' + id + '/lida', { metodo: 'PUT' });
    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Não foi possível atualizar o aviso.', 'erro');
      return;
    }
    this.mostrarToast('Aviso marcado como lido.');
    this.carregar();
  }

  async marcarTodas() {
    const resposta = await chamarApi('/api/notificacoes/lidas', { metodo: 'PUT' });
    if (!resposta.ok) {
      this.mostrarToast(resposta.dados.erro || 'Não foi possível marcar os avisos.', 'erro');
      return;
    }
    this.mostrarToast('Todos os avisos foram marcados como lidos.');
    this.carregar();
  }

  async iniciar() {
    const sessao = await this.ctx.sessao();
    if (!sessao.ok) {
      window.location.href = 'login';
      return;
    }

    const usuario = sessao.dados.usuario;
    this.perfilNome.textContent = usuario.nome;
    this.perfilTipo.textContent = usuario.perfil;
    this.usuarioIniciais.textContent = this.pegarIniciais(usuario.nome);
    if (usuario.perfil === 'admin' && this.blocoMenuAdmin) this.blocoMenuAdmin.hidden = false;
    if (sessao.dados.nomeEmpresa) {
      this.nomeEmpresaMenu.textContent = sessao.dados.nomeEmpresa;
    }

    this.carregar();
  }
}
