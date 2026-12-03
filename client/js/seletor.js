// Seletor personalizado: troca a lista nativa dos <select> por uma lista do próprio sistema (mesmo visual nos dois temas,
// opção marcada com check, teclado completo). O <select> original continua no DOM e é ele que guarda o valor, dispara
// "input"/"change" e participa dos formulários; o seletor só espelha o que ele tem. Use data-nativo no select para pular.
class Seletor {
  constructor(select) {
    this.select = select;
    select._seletor = this;
    this.aberto = false;
    this.indice = -1;
    this.busca = '';

    this.caixa = document.createElement('div');
    this.caixa.className = 'sel ' + [...select.classList].filter((c) => c !== 'config-select').join(' ');
    this.botao = document.createElement('button');
    this.botao.type = 'button';
    this.botao.className = 'sel-botao config-select';
    this.botao.setAttribute('aria-haspopup', 'listbox');
    this.botao.setAttribute('aria-expanded', 'false');
    this.texto = document.createElement('span');
    this.texto.className = 'sel-texto';
    this.botao.appendChild(this.texto);
    select.parentNode.insertBefore(this.caixa, select);
    this.caixa.appendChild(this.botao);
    this.caixa.appendChild(select);
    select.classList.add('sel-nativo');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    // o rótulo (<label for=...>) e aria-label passam para o botão
    if (select.getAttribute('aria-label')) this.botao.setAttribute('aria-label', select.getAttribute('aria-label'));
    if (select.id) {
      const rotulo = document.querySelector('label[for="' + select.id + '"]');
      if (rotulo) {
        rotulo.addEventListener('click', (e) => {
          e.preventDefault();
          this.botao.focus();
        });
      }
    }

    this.botao.addEventListener('click', () => (this.aberto ? this.fechar() : this.abrir()));
    this.botao.addEventListener('keydown', (e) => this.teclado(e));
    select.addEventListener('change', () => this.sincronizar());
    select._sincronizar = () => this.sincronizar();
    new MutationObserver(() => this.sincronizar()).observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    this.sincronizar();
  }

  sincronizar() {
    const opcao = this.select.options[this.select.selectedIndex];
    this.texto.textContent = opcao ? opcao.textContent : '';
    // O nome acessível precisa conter o texto visível (WCAG 2.5.3): "Rótulo: opção".
    const rotulo = this.select.getAttribute('aria-label');
    if (rotulo) this.botao.setAttribute('aria-label', rotulo + ': ' + this.texto.textContent);
    this.texto.classList.toggle('sel-vazio', !opcao || opcao.value === '');
    this.botao.disabled = this.select.disabled;
    if (this.aberto) this.montarLista();
  }

  abrir() {
    if (this.select.disabled || this.aberto) return;
    Seletor.fecharTodos();
    this.aberto = true;
    this.botao.setAttribute('aria-expanded', 'true');
    this.caixa.classList.add('sel-aberto');
    this.lista = document.createElement('div');
    this.lista.className = 'sel-lista';
    this.lista.setAttribute('role', 'listbox');
    document.body.appendChild(this.lista);
    this.montarLista();
    this.indice = Math.max(0, this.select.selectedIndex);
    this.marcarAtivo(true);
    this.posicionar();
    Seletor.atual = this;
  }

  montarLista() {
    if (!this.lista) return;
    this.lista.replaceChildren();
    Array.from(this.select.options).forEach((opcao, i) => {
      const item = document.createElement('div');
      item.className = 'sel-opcao' + (i === this.select.selectedIndex ? ' sel-marcada' : '') + (opcao.disabled ? ' sel-desativada' : '');
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', i === this.select.selectedIndex ? 'true' : 'false');
      item.dataset.i = String(i);
      const t = document.createElement('span');
      t.textContent = opcao.textContent;
      item.appendChild(t);
      item.insertAdjacentHTML('beforeend', '<svg class="sel-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>');
      item.addEventListener('mousemove', () => {
        this.indice = i;
        this.marcarAtivo(false);
      });
      item.addEventListener('mousedown', (e) => e.preventDefault());
      item.addEventListener('click', () => {
        if (!opcao.disabled) this.escolher(i);
      });
      this.lista.appendChild(item);
    });
  }

  posicionar() {
    const r = this.botao.getBoundingClientRect();
    const lista = this.lista;
    const zoom = parseFloat(document.documentElement.style.zoom) || 1;
    lista.style.minWidth = r.width / zoom + 'px';
    const alturaLista = Math.min(lista.scrollHeight, 320);
    const abaixo = window.innerHeight - r.bottom;
    const emCima = abaixo < alturaLista + 16 && r.top > abaixo;
    lista.style.maxHeight = Math.max(120, Math.min(320, (emCima ? r.top : abaixo) / zoom - 16)) + 'px';
    lista.style.left = r.left / zoom + 'px';
    lista.style.top = emCima ? 'auto' : r.bottom / zoom + 6 + 'px';
    lista.style.bottom = emCima ? (window.innerHeight - r.top) / zoom + 6 + 'px' : 'auto';
    lista.classList.toggle('sel-em-cima', emCima);
  }

  marcarAtivo(rolar) {
    if (!this.lista) return;
    this.lista.querySelectorAll('.sel-ativa').forEach((n) => n.classList.remove('sel-ativa'));
    const item = this.lista.querySelector('[data-i="' + this.indice + '"]');
    if (item) {
      item.classList.add('sel-ativa');
      if (rolar) item.scrollIntoView({ block: 'nearest' });
    }
  }

  escolher(i) {
    if (this.select.selectedIndex !== i) {
      this.select.selectedIndex = i;
      this.select.dispatchEvent(new Event('input', { bubbles: true }));
      this.select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    this.sincronizar();
    this.fechar();
    this.botao.focus();
  }

  fechar() {
    if (!this.aberto) return;
    this.aberto = false;
    this.botao.setAttribute('aria-expanded', 'false');
    this.caixa.classList.remove('sel-aberto');
    if (this.lista) this.lista.remove();
    this.lista = null;
    if (Seletor.atual === this) Seletor.atual = null;
  }

  proximo(passo) {
    const total = this.select.options.length;
    let i = this.indice;
    for (let n = 0; n < total; n++) {
      i = (i + passo + total) % total;
      if (!this.select.options[i].disabled) break;
    }
    this.indice = i;
  }

  teclado(e) {
    const abrir = ['ArrowDown', 'ArrowUp', 'Enter', ' '];
    if (!this.aberto) {
      if (abrir.includes(e.key)) {
        e.preventDefault();
        this.abrir();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation(); // não fecha a janela que está por baixo
      this.fechar();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      this.proximo(e.key === 'ArrowDown' ? 1 : -1);
      this.marcarAtivo(true);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      this.indice = e.key === 'Home' ? 0 : this.select.options.length - 1;
      this.marcarAtivo(true);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (this.indice >= 0) this.escolher(this.indice);
    } else if (e.key === 'Tab') {
      this.fechar();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // digitar uma letra pula para a opção que começa com ela
      clearTimeout(this.tempoBusca);
      this.busca += e.key.toLowerCase();
      this.tempoBusca = setTimeout(() => (this.busca = ''), 600);
      const achada = Array.from(this.select.options).findIndex((o) => !o.disabled && o.textContent.trim().toLowerCase().startsWith(this.busca));
      if (achada >= 0) {
        this.indice = achada;
        this.marcarAtivo(true);
      }
    }
  }

  static fecharTodos() {
    if (Seletor.atual) Seletor.atual.fechar();
  }

  static preparar(raiz) {
    (raiz || document).querySelectorAll('select:not([multiple]):not([data-nativo])').forEach((s) => {
      if (!s._seletor && s.parentNode) new Seletor(s);
    });
  }
}

(function () {
  // Quem muda select.value / selectedIndex por código (limpar filtros, preencher formulário) também atualiza o texto do botão.
  ['value', 'selectedIndex'].forEach((nome) => {
    const original = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, nome);
    if (!original || !original.set) return;
    Object.defineProperty(HTMLSelectElement.prototype, nome, {
      configurable: true,
      get: original.get,
      set(v) {
        original.set.call(this, v);
        if (this._sincronizar) this._sincronizar();
      }
    });
  });

  document.addEventListener('mousedown', (e) => {
    const s = Seletor.atual;
    if (s && !e.target.closest('.sel-lista') && !s.caixa.contains(e.target)) s.fechar();
  });
  window.addEventListener('resize', () => Seletor.fecharTodos());
  window.addEventListener('scroll', (e) => {
    if (Seletor.atual && !(e.target.closest && e.target.closest('.sel-lista'))) Seletor.fecharTodos();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && Seletor.atual) {
      e.stopPropagation();
      Seletor.fecharTodos();
    }
  }, true);

  let agendado = false;
  const varrer = () => {
    agendado = false;
    Seletor.preparar(document);
  };
  new MutationObserver(() => {
    if (!agendado) {
      agendado = true;
      requestAnimationFrame(varrer);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', varrer);
  else varrer();
})();
