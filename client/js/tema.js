// Salva a escolha entre tema claro/escuro no navegador e liga o interruptor "Modo escuro" do menu da conta.
class Tema {
  constructor() {
    this.chave = 'dispatch-tema';
    this.aplicar(this.temaAtual());
    document.addEventListener('DOMContentLoaded', this.criarBotao.bind(this));
  }

  // O botão "Modo escuro" já está no menu da conta (app.html); aqui só ligamos o clique e o estado.
  criarBotao() {
    const botao = document.getElementById('botao-tema');
    if (!botao) return;

    const atualizar = () => {
      const escuro = document.documentElement.getAttribute('data-tema') === 'escuro';
      botao.setAttribute('aria-checked', escuro ? 'true' : 'false');
      botao.title = escuro ? 'Mudar para o tema claro' : 'Mudar para o tema escuro';
    };

    botao.addEventListener('click', () => {
      // Marca a troca por um instante para o CSS (movimento.css) suavizar as cores.
      const raiz = document.documentElement;
      raiz.classList.add('tema-trocando');
      setTimeout(() => raiz.classList.remove('tema-trocando'), 350);
      const novoTema =
        document.documentElement.getAttribute('data-tema') === 'escuro' ? 'claro' : 'escuro';
      this.aplicar(novoTema);
      try {
        localStorage.setItem(this.chave, novoTema);
      } catch (erro) {
        // Ignora erro caso o navegador bloqueie o localStorage (ex.: aba anônima restrita).
      }
      atualizar();
    });

    atualizar();
  }

  lerSalvo() {
    try {
      return localStorage.getItem(this.chave);
    } catch (erro) {
      return null;
    }
  }

  temaAtual() {
    const salvo = this.lerSalvo();
    if (salvo === 'claro' || salvo === 'escuro') return salvo;
    return 'escuro';
  }

  aplicar(tema) {
    // O CSS troca as cores da página olhando este atributo data-tema no <html>.
    document.documentElement.setAttribute('data-tema', tema);
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = tema === 'escuro' ? '#111315' : '#f4f5f6';
  }
}

new Tema();
