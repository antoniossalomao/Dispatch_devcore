// Convite de usuário: a pessoa vê a empresa, confere o nome e cria a própria senha.
(async function () {
  const $ = (id) => document.getElementById(id);
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const resumo = $('convite-resumo');
  const erro = $('mensagem-erro');
  const form = $('form-convite');
  const mostrarErro = (texto) => {
    erro.textContent = texto;
    erro.hidden = false;
  };

  if (!token) {
    resumo.hidden = true;
    return mostrarErro('Link de convite inválido.');
  }
  try {
    const resposta = await chamarApi('/api/auth/convite/' + encodeURIComponent(token));
    if (!resposta.ok) throw new Error(resposta.dados.erro || 'Este convite expirou ou já foi usado.');
    const d = resposta.dados;
    resumo.textContent = d.empresa + ' convidou ' + d.email + ' como ' + (d.perfil === 'admin' ? 'administrador' : 'operador') + '.';
    $('nome').value = d.nome || '';
    form.hidden = false;
  } catch (e) {
    resumo.hidden = true;
    return mostrarErro(e.message || 'Não consegui falar com o servidor.');
  }

  $('mostrar-senha').addEventListener('change', (ev) => {
    const tipo = ev.target.checked ? 'text' : 'password';
    $('senha').type = tipo;
    $('confirmar-senha').type = tipo;
  });
  $('telefone').addEventListener('input', (ev) => {
    const d = ev.target.value.replace(/\D/g, '').slice(0, 11);
    ev.target.value =
      d.length <= 2 ? (d ? '(' + d : '') : d.length <= 6 ? '(' + d.slice(0, 2) + ') ' + d.slice(2)
      : d.length <= 10 ? '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6)
      : '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    erro.hidden = true;
    if ($('nome').value.trim() === '') return mostrarErro('Preencha o seu nome.');
    if ($('senha').value.length < 8) return mostrarErro('A senha precisa ter pelo menos 8 caracteres.');
    if ($('senha').value !== $('confirmar-senha').value) return mostrarErro('As senhas digitadas não conferem.');
    const botao = $('botao-criar');
    botao.disabled = true;
    try {
      const resposta = await chamarApi('/api/auth/convite/' + encodeURIComponent(token), {
        metodo: 'POST',
        corpo: { nome: $('nome').value.trim(), telefone: $('telefone').value, senha: $('senha').value }
      });
      if (!resposta.ok) {
        mostrarErro(resposta.dados.erro || 'Não foi possível criar a conta.');
        botao.disabled = false;
        return;
      }
      window.location.href = ((resposta.dados && resposta.dados.destino) || '/resumo').replace(/^\//, '');
    } catch (e) {
      mostrarErro('Não consegui falar com o servidor.');
      botao.disabled = false;
    }
  });
})();
