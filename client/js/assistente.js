// Tela dedicada do Assistente IA: consultas sobre indicadores do período, resumo automático e suporte operacional.
export default class TelaAssistente {
  constructor(ctx) {
    this.ctx = ctx;
    this.nomeEmpresaMenu = document.getElementById('nome-empresa-menu');
    this.usuarioIniciais = document.getElementById('usuario-iniciais');
    this.perfilNome = document.getElementById('perfil-nome');
    this.perfilTipo = document.getElementById('perfil-tipo');
    this.blocoMenuAdmin = document.getElementById('bloco-menu-admin');
    this.campoDe = document.getElementById('ia-de');
    this.campoAte = document.getElementById('ia-ate');
    this.campoPergunta = document.getElementById('ia-pergunta');
    this.caixaResultado = document.getElementById('ia-resultado');
    this.campoSuporte = document.getElementById('ia-suporte-pergunta');
    this.caixaSuporte = document.getElementById('ia-suporte-resultado');
    this.toast = document.getElementById('toast-ia');
    this.timerToast = null;

    this.configurarEventos();
    this.iniciar();
  }

  configurarEventos() {
    document.getElementById('form-ia').addEventListener('submit', (evento) => {
      evento.preventDefault();
      this.consultarDados('/api/ia/perguntar', { pergunta: this.campoPergunta.value.trim() });
    });

    document.getElementById('botao-resumo-ia').addEventListener('click', () => {
      this.consultarDados('/api/ia/resumo', {});
    });

    document.querySelectorAll('.ia-sugestao').forEach((botao) => {
      botao.addEventListener('click', () => {
        this.campoPergunta.value = botao.dataset.pergunta || '';
        this.consultarDados('/api/ia/perguntar', { pergunta: this.campoPergunta.value.trim() });
      });
    });

    document.getElementById('form-suporte-ia').addEventListener('submit', (evento) => {
      evento.preventDefault();
      this.consultarSuporte();
    });
  }

  pegarIniciais(nome) {
    const texto = (nome || '').trim();
    if (texto === '') return '--';
    const partes = texto.split(' ');
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  paraInputData(data) {
    return (
      data.getFullYear() +
      '-' +
      (data.getMonth() + 1 < 10 ? '0' : '') +
      (data.getMonth() + 1) +
      '-' +
      (data.getDate() < 10 ? '0' : '') +
      data.getDate()
    );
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

  async consultarDados(url, corpo) {
    if (!this.campoDe.value || !this.campoAte.value || this.campoDe.value > this.campoAte.value) {
      this.mostrarToast(
        'Informe um período válido (a data inicial não pode ser depois da final).',
        'erro'
      );
      return;
    }

    this.caixaResultado.hidden = false;
    this.caixaResultado.className = 'resultado-caixa';
    this.caixaResultado.textContent = 'Analisando os dados do período...';
    corpo.de = this.campoDe.value;
    corpo.ate = this.campoAte.value;

    const resposta = await chamarApi(url, {
      metodo: 'POST',
      corpo: corpo
    });

    if (!resposta.ok) {
      this.caixaResultado.className = 'resultado-caixa resultado-erro';
      this.caixaResultado.textContent = resposta.dados.erro || 'Não foi possível consultar a IA.';
      return;
    }

    this.caixaResultado.className = 'resultado-caixa resultado-ok';
    this.caixaResultado.textContent = resposta.dados.resposta;
  }

  async consultarSuporte() {
    const texto = this.campoSuporte.value.trim();
    if (!texto) return;

    this.caixaSuporte.hidden = false;
    this.caixaSuporte.className = 'resultado-caixa';
    this.caixaSuporte.textContent = 'Pensando...';

    const resposta = await chamarApi('/api/ia/suporte', {
      metodo: 'POST',
      corpo: { mensagem: texto }
    });

    if (!resposta.ok) {
      this.caixaSuporte.className = 'resultado-caixa resultado-erro';
      this.caixaSuporte.textContent = resposta.dados.erro || 'Não consegui responder agora.';
      return;
    }

    this.caixaSuporte.className = 'resultado-caixa resultado-ok';
    this.caixaSuporte.textContent = resposta.dados.resposta;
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

    const hoje = new Date();
    const inicio = new Date(hoje.getTime() - 30 * 86400000);
    this.campoAte.value = this.paraInputData(hoje);
    this.campoDe.value = this.paraInputData(inicio);
  }
}
