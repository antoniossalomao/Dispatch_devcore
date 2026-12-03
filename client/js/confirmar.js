// Confirma o e-mail do cadastro da empresa: o token do link vira empresa + banco + administrador.
(async function () {
  const status = document.getElementById('confirmar-status');
  const erro = document.getElementById('mensagem-erro');
  const token = new URLSearchParams(window.location.search).get('token') || '';
  if (!token) {
    status.hidden = true;
    erro.textContent = 'Link de confirmação inválido.';
    erro.hidden = false;
    return;
  }
  try {
    const resposta = await chamarApi('/api/auth/confirmar-empresa', { metodo: 'POST', corpo: { token: token } });
    if (!resposta.ok) throw new Error(resposta.dados.erro || 'Não foi possível confirmar o cadastro.');
    status.textContent = 'E-mail confirmado! Entrando…';
    window.location.href = ((resposta.dados && resposta.dados.destino) || '/resumo').replace(/^\//, '');
  } catch (e) {
    status.hidden = true;
    erro.textContent = e.message || 'Não consegui falar com o servidor.';
    erro.hidden = false;
  }
})();
