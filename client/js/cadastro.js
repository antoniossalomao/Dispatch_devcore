// Cadastro de empresa: confere os campos, envia e mostra "confira seu e-mail". A conta só nasce quando o e-mail é confirmado.
class TelaCadastro {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.form = $('form-cadastro');
    this.aviso = $('cadastro-desativado');
    this.enviado = $('cadastro-enviado');
    this.campos = {
      razaoSocial: $('razao-social'),
      cnpj: $('cnpj'),
      telefoneEmpresa: $('telefone-empresa'),
      nome: $('nome'),
      email: $('email'),
      telefone: $('telefone'),
      senha: $('senha'),
      confirmar: $('confirmar-senha')
    };
    this.checkMostrar = $('mostrar-senha');
    this.msgErro = $('mensagem-erro');
    this.botao = $('botao-cadastrar');
    this.configurarEventos();
    this.verificarDisponibilidade();
  }

  async verificarDisponibilidade() {
    try {
      const resposta = await chamarApi('/api/auth/cadastro-status');
      if (resposta.ok && resposta.dados && resposta.dados.ativo) {
        this.form.hidden = false;
        return;
      }
      this.avisar('O cadastro de empresas não está disponível no momento.');
    } catch (erro) {
      this.avisar('Não foi possível verificar a disponibilidade do cadastro no servidor.');
    }
  }

  avisar(texto) {
    this.form.hidden = true;
    this.aviso.textContent = texto;
    this.aviso.hidden = false;
  }

  configurarEventos() {
    const c = this.campos;
    this.checkMostrar.addEventListener('change', () => {
      const tipo = this.checkMostrar.checked ? 'text' : 'password';
      c.senha.type = tipo;
      c.confirmar.type = tipo;
    });
    c.cnpj.addEventListener('input', () => (c.cnpj.value = this.mascararCnpj(c.cnpj.value)));
    c.telefone.addEventListener('input', () => (c.telefone.value = this.mascararTelefone(c.telefone.value)));
    c.telefoneEmpresa.addEventListener('input', () => (c.telefoneEmpresa.value = this.mascararTelefone(c.telefoneEmpresa.value)));
    this.form.addEventListener('submit', this.cadastrar.bind(this));
  }

  digitos(texto) {
    return String(texto || '').replace(/\D/g, '');
  }

  mascararCnpj(texto) {
    return this.digitos(texto)
      .slice(0, 14)
      .replace(/(\d{2})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1/$2')
      .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
  }

  mascararTelefone(texto) {
    const d = this.digitos(texto).slice(0, 11);
    if (d.length <= 2) return d.length ? '(' + d : '';
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }

  async cadastrar(evento) {
    evento.preventDefault();
    this.esconderErro();
    const c = this.campos;
    const obrigatorios = [c.razaoSocial, c.cnpj, c.telefoneEmpresa, c.nome, c.email, c.senha, c.confirmar];
    const vazio = obrigatorios.find((campo) => campo.value.trim() === '');
    if (vazio) {
      const rotulo = document.querySelector('label[for="' + vazio.id + '"]');
      return this.mostrarErro('Preencha o campo ' + (rotulo ? rotulo.textContent.trim() : '') + '.', vazio);
    }
    if (this.digitos(c.cnpj.value).length !== 14) return this.mostrarErro('Informe o CNPJ com 14 números.', c.cnpj);
    const telEmpresa = this.digitos(c.telefoneEmpresa.value).length;
    if (telEmpresa !== 10 && telEmpresa !== 11) return this.mostrarErro('Informe o telefone da empresa com DDD.', c.telefoneEmpresa);
    const tel = this.digitos(c.telefone.value).length;
    if (tel && tel !== 10 && tel !== 11) return this.mostrarErro('Informe o seu telefone com DDD.', c.telefone);
    const email = c.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return this.mostrarErro('Informe um e-mail válido.', c.email);
    if (c.senha.value.length < 8) return this.mostrarErro('A senha precisa ter pelo menos 8 caracteres.', c.senha);
    if (c.senha.value !== c.confirmar.value) return this.mostrarErro('As senhas digitadas não conferem.', c.confirmar);

    this.botao.disabled = true;
    this.botao.textContent = 'Enviando…';
    try {
      const resposta = await chamarApi('/api/auth/cadastro', {
        metodo: 'POST',
        corpo: {
          razaoSocial: c.razaoSocial.value.trim(),
          cnpj: c.cnpj.value,
          telefoneEmpresa: c.telefoneEmpresa.value,
          nome: c.nome.value.trim(),
          email: email,
          telefone: c.telefone.value,
          senha: c.senha.value
        }
      });
      if (!resposta.ok) {
        this.mostrarErro(resposta.dados.erro || 'Erro ao cadastrar a empresa.');
        this.botao.disabled = false;
        this.botao.textContent = 'Cadastrar empresa';
        return;
      }
      if (resposta.dados.destino) {
        window.location.href = resposta.dados.destino.replace(/^\//, '');
        return;
      }
      this.form.hidden = true;
      document.getElementById('cadastro-enviado-texto').textContent =
        (resposta.dados.mensagem || 'Enviamos um link de confirmação.') + ' Abra o e-mail e clique no link para entrar.';
      if (resposta.dados.linkConfirmacao) {
        document.getElementById('link-confirmacao').href = resposta.dados.linkConfirmacao;
        document.getElementById('cadastro-enviado-link').hidden = false;
      }
      this.enviado.hidden = false;
    } catch (erro) {
      this.mostrarErro('Não consegui falar com o servidor. Confira se ele está ligado.');
      this.botao.disabled = false;
      this.botao.textContent = 'Cadastrar empresa';
    }
  }

  mostrarErro(texto, campo) {
    this.msgErro.textContent = texto;
    this.msgErro.hidden = false;
    if (campo) {
      campo.setAttribute('aria-invalid', 'true');
      campo.focus();
    } else {
      this.msgErro.focus();
    }
  }

  esconderErro() {
    this.msgErro.textContent = '';
    this.msgErro.hidden = true;
    Object.values(this.campos).forEach((campo) => campo.removeAttribute('aria-invalid'));
  }
}

new TelaCadastro();
