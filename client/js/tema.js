// Salva a escolha entre tema claro/escuro e a cor de destaque no navegador e liga o interruptor "Modo escuro" do menu da conta.
class Tema {
  // Cores de destaque oferecidas em Configurações > Personalização. O azul é o padrão; 'grafite' é o cinza antigo.
  static PADRAO = 'azul';
  static DESTAQUES = [
    { id: 'azul', nome: 'Azul', cor: '#2f6fde' },
    { id: 'roxo', nome: 'Roxo', cor: '#7c5cdb' },
    { id: 'turquesa', nome: 'Turquesa', cor: '#0f766e' },
    { id: 'verde', nome: 'Verde', cor: '#15803d' },
    { id: 'dourado', nome: 'Dourado', cor: '#b8892b' },
    { id: 'terra', nome: 'Terra', cor: '#8a6a4a' },
    { id: 'rosa', nome: 'Rosa', cor: '#be185d' },
    { id: 'grafite', nome: 'Grafite', cor: '#626b76' }
  ];

  // Zoom da interface (em %): 90 é o padrão do sistema. Escolhas em Configurações > Personalização.
  static ZOOM_PADRAO = 90;
  static ZOOMS = [80, 90, 100, 110, 125];

  constructor() {
    this.chave = 'dispatch-tema';
    this.chaveDestaque = 'dispatch-destaque';
    this.chaveZoom = 'dispatch-zoom';
    this.aplicarZoom(this.zoomAtual());
    this.aplicar(this.temaAtual());
    this.aplicarDestaque(this.destaqueAtual());
    document.addEventListener('DOMContentLoaded', this.criarBotao.bind(this));
  }

  // ---- zoom da interface ----

  zoomAtual() {
    let salvo = null;
    try {
      salvo = parseInt(localStorage.getItem(this.chaveZoom), 10);
    } catch (erro) {
      return Tema.ZOOM_PADRAO;
    }
    return Tema.ZOOMS.includes(salvo) ? salvo : Tema.ZOOM_PADRAO;
  }

  // CSS zoom no <html>; --zoom deixa o CSS compensar medidas em vh (100vh / --zoom) para a tela continuar preenchida.
  aplicarZoom(porcento) {
    const raiz = document.documentElement;
    raiz.style.zoom = String(porcento / 100);
    raiz.style.setProperty('--zoom', String(porcento / 100));
    raiz.setAttribute('data-zoom', String(porcento));
  }

  definirZoom(porcento) {
    this.aplicarZoom(porcento);
    try {
      if (porcento === Tema.ZOOM_PADRAO) localStorage.removeItem(this.chaveZoom);
      else localStorage.setItem(this.chaveZoom, String(porcento));
    } catch (erro) {
      // Sem localStorage o zoom vale só até recarregar a página.
    }
    document.dispatchEvent(new CustomEvent('dispatch:aparencia'));
  }

  // ---- cor de destaque ----

  // Devolve o id de uma cor da lista (azul se nada foi escolhido) ou um hex '#rrggbb' personalizado.
  destaqueAtual() {
    let salvo = null;
    try {
      salvo = localStorage.getItem(this.chaveDestaque);
    } catch (erro) {
      return Tema.PADRAO;
    }
    if (Tema.DESTAQUES.some((d) => d.id === salvo)) return salvo;
    if (/^#[0-9a-f]{6}$/i.test(salvo || '')) return salvo.toLowerCase();
    return Tema.PADRAO;
  }

  corDoDestaque(valor) {
    const achado = Tema.DESTAQUES.find((d) => d.id === valor);
    if (achado) return achado.cor;
    return /^#[0-9a-f]{6}$/i.test(valor || '') ? valor : null;
  }

  // Texto branco ou escuro, o que tiver mais contraste em cima da cor (luminância relativa WCAG).
  corDoTexto(hex) {
    const canal = (i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    const lum = 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
    return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.0555 ? '#ffffff' : '#0b0f19';
  }

  // Troca as variáveis de cor direto no <html> (cor inválida tira tudo e volta ao visual neutro).
  aplicarDestaque(valor) {
    const raiz = document.documentElement;
    const cor = this.corDoDestaque(valor);
    const vars = ['--destaque', '--destaque-hover', '--destaque-texto', '--verde', '--verde-hover', '--foco', '--claro-anel'];
    if (!cor) {
      raiz.removeAttribute('data-destaque');
      vars.forEach((v) => raiz.style.removeProperty(v));
      return;
    }
    raiz.setAttribute('data-destaque', valor);
    const hover = 'color-mix(in srgb, ' + cor + ' 82%, #000)';
    const anel = 'color-mix(in srgb, ' + cor + ' 32%, transparent)';
    raiz.style.setProperty('--destaque', cor);
    raiz.style.setProperty('--destaque-hover', hover);
    raiz.style.setProperty('--destaque-texto', this.corDoTexto(cor));
    raiz.style.setProperty('--verde', cor);
    raiz.style.setProperty('--verde-hover', hover);
    raiz.style.setProperty('--foco', cor);
    raiz.style.setProperty('--claro-anel', anel);
  }

  definirDestaque(valor) {
    this.aplicarDestaque(valor);
    try {
      if (valor === Tema.PADRAO) localStorage.removeItem(this.chaveDestaque);
      else localStorage.setItem(this.chaveDestaque, valor);
    } catch (erro) {
      // Sem localStorage a cor vale só até recarregar a página.
    }
    document.dispatchEvent(new CustomEvent('dispatch:aparencia'));
  }

  // ---- tema claro/escuro ----

  // origem = {x, y} do clique: o tema novo abre em círculo a partir dali (View Transitions, animado no compositor).
  definirTema(novoTema, origem) {
    const raiz = document.documentElement;
    const trocar = () => {
      this.aplicar(novoTema);
      try {
        localStorage.setItem(this.chave, novoTema);
      } catch (erro) {
        // Ignora erro caso o navegador bloqueie o localStorage (ex.: aba anônima restrita).
      }
      document.dispatchEvent(new CustomEvent('dispatch:aparencia'));
    };
    const reduzir = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof document.startViewTransition !== 'function' || reduzir || raiz.classList.contains('tema-vt')) {
      trocar();
      return;
    }
    const x = origem && Number.isFinite(origem.x) ? origem.x : window.innerWidth / 2;
    const y = origem && Number.isFinite(origem.y) ? origem.y : window.innerHeight / 2;
    const raio = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    raiz.classList.add('tema-vt');
    const transicao = document.startViewTransition(trocar);
    transicao.ready
      .then(() => {
        raiz.animate(
          { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + raio + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 800, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      })
      .catch(() => {});
    transicao.finished.catch(() => {}).finally(() => raiz.classList.remove('tema-vt'));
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

    botao.addEventListener('click', (evento) => {
      const novoTema =
        document.documentElement.getAttribute('data-tema') === 'escuro' ? 'claro' : 'escuro';
      // clique de mouse: círculo nasce no ponteiro; teclado (clientX = 0): nasce no centro do botão
      const caixa = botao.getBoundingClientRect();
      const doMouse = evento.detail > 0 && (evento.clientX || evento.clientY);
      this.definirTema(novoTema, {
        x: doMouse ? evento.clientX : caixa.left + caixa.width / 2,
        y: doMouse ? evento.clientY : caixa.top + caixa.height / 2
      });
    });

    // Atualiza o interruptor também quando o tema muda pela tela de Personalização.
    document.addEventListener('dispatch:aparencia', atualizar);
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

// A tela de Configurações usa esta instância (window.dispatchTema) para trocar tema e cor de destaque.
window.dispatchTema = new Tema();
