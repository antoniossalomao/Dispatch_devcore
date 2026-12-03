// Filtro de período como botão no cabeçalho da grade: abre um painel com De/Até e aplica ao mudar a data.
(function () {
  function formatar(valor) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1].slice(2) : '';
  }

  function rotular() {
    document.querySelectorAll('[data-filtro-periodo]').forEach((caixa) => {
      const datas = caixa.querySelectorAll('input[type="date"]');
      const de = formatar(datas[0] && datas[0].value);
      const ate = formatar(datas[1] && datas[1].value);
      caixa.querySelector('.filtro-periodo-texto').textContent = de && ate ? de + ' – ' + ate : 'Período';
    });
  }

  function fechar(exceto) {
    document.querySelectorAll('[data-filtro-periodo]').forEach((caixa) => {
      if (caixa === exceto) return;
      caixa.querySelector('.filtro-periodo-painel').hidden = true;
      caixa.querySelector('.filtro-periodo-botao').setAttribute('aria-expanded', 'false');
    });
  }

  document.addEventListener('click', (ev) => {
    const botao = ev.target.closest && ev.target.closest('.filtro-periodo-botao');
    const caixa = botao && botao.closest('[data-filtro-periodo]');
    fechar(caixa || (ev.target.closest && ev.target.closest('[data-filtro-periodo]')));
    if (!caixa) return;
    const painel = caixa.querySelector('.filtro-periodo-painel');
    painel.hidden = !painel.hidden;
    botao.setAttribute('aria-expanded', String(!painel.hidden));
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') fechar(null);
  });
  document.addEventListener('change', (ev) => {
    if (ev.target.closest && ev.target.closest('[data-filtro-periodo]')) rotular();
  });

  window.filtroPeriodo = { rotular };
})();
