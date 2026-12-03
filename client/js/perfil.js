// Menu da conta no topo: abre ao clicar no nome, fecha com Esc, clique fora ou ao escolher um item.
class MenuPerfil {
  constructor() {
    this.gatilho = document.getElementById('botao-perfil');
    this.menu = document.getElementById('menu-perfil');
    if (!this.gatilho || !this.menu) return;

    this.gatilho.addEventListener('click', () => (this.menu.hidden ? this.abrir() : this.fechar()));
    document.addEventListener('click', (evento) => {
      if (!this.menu.hidden && !evento.target.closest('.topo-perfil')) this.fechar();
    });
    this.menu.addEventListener('click', (evento) => {
      if (evento.target.closest('a')) this.fechar();
    });
    document.addEventListener('keydown', (evento) => this.aoTeclar(evento));
    this.espelharDados();
  }

  itens() {
    return Array.from(this.menu.querySelectorAll('.menu-perfil-item')).filter((item) => !item.hidden);
  }

  abrir() {
    this.menu.hidden = false;
    this.gatilho.setAttribute('aria-expanded', 'true');
  }

  fechar(devolverFoco) {
    this.menu.hidden = true;
    this.gatilho.setAttribute('aria-expanded', 'false');
    if (devolverFoco) this.gatilho.focus();
  }

  aoTeclar(evento) {
    if (this.menu.hidden) return;
    if (evento.key === 'Escape') {
      evento.preventDefault();
      this.fechar(true);
      return;
    }
    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') return;
    const itens = this.itens();
    if (!itens.length) return;
    evento.preventDefault();
    const atual = itens.indexOf(document.activeElement);
    const passo = evento.key === 'ArrowDown' ? 1 : -1;
    itens[(atual + passo + itens.length) % itens.length].focus();
  }

  // As telas preenchem nome, perfil e iniciais no gatilho; o cabeçalho do menu repete esses dados.
  espelharDados() {
    const pares = [
      ['usuario-iniciais', 'menu-perfil-iniciais'],
      ['perfil-nome', 'menu-perfil-nome'],
      ['perfil-tipo', 'menu-perfil-tipo']
    ];
    const admin = document.getElementById('menu-perfil-admin');
    const copiar = () => {
      pares.forEach(([origem, destino]) => {
        const de = document.getElementById(origem);
        const para = document.getElementById(destino);
        if (de && para) para.textContent = de.textContent;
      });
      const tipo = document.getElementById('perfil-tipo');
      if (admin && tipo) {
        const t = tipo.textContent.trim();
        admin.hidden = t !== 'admin' && t !== 'dev';
        // Para a equipe DevCore o item leva ao painel da plataforma; para o admin da empresa, à gestão de usuários.
        admin.setAttribute('href', t === 'dev' ? 'plataforma#geral' : 'configuracoes#usuarios');
      }
      // Equipe DevCore: "Minha conta" abre a conta dela dentro da Plataforma e "Configurações" (da empresa) não se aplica.
      const ehDev = tipo && tipo.textContent.trim() === 'dev';
      const conta = document.getElementById('menu-perfil-conta');
      const config = document.getElementById('menu-perfil-config');
      if (conta) conta.setAttribute('href', ehDev ? 'plataforma#conta' : 'configuracoes#conta');
      if (config) config.hidden = ehDev;
    };
    const observador = new MutationObserver(copiar);
    pares.forEach(([origem]) => {
      const elemento = document.getElementById(origem);
      if (elemento) observador.observe(elemento, { childList: true, characterData: true, subtree: true });
    });
    copiar();
  }
}

new MenuPerfil();
