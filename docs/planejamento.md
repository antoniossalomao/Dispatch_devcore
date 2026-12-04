# Planejamento - Dispatch

Grupo DevCore: Bruno, Antonio, João, Henrique, Kelvin, Matheus e Vinicius.

Esse documento junta tudo que a gente decidiu até agora: o problema, o que o sistema vai fazer, as telas, as regras, o banco, como o código vai ser organizado e como vamos dividir o trabalho.

O tema do trabalho é o texto que o professor passou, "Pessoas, Alojamento e Frota: Gestão operacional e eficiência de ativos", com um problema proposto pela Eficaz Marketing (Marília/SP). A Eficaz só propôs o problema. O cenário e o que vai além do que foi pedido fomos nós que decidimos.

A ideia é fazer um sistema simples, mas bem feito. Se tiver uma forma complicada e uma simples de resolver alguma coisa, a gente vai pela simples.


## 1. O problema

Empresas que têm equipes trabalhando em campo, alojamentos e carros da empresa geralmente não sabem direito quem está onde e quem está usando o quê. O controle é feito em planilha ou "de cabeça" (o famoso "alguém sabe onde está quem"), sem histórico e sem registro de quem mudou o quê.

Isso causa vários problemas:

- **Segurança e responsabilidade:** não dá pra provar quem estava com um carro ou em qual alojamento uma pessoa estava.
- **Custo:** carro parado sem uso, viagem desnecessária, retrabalho.
- **Dependência de uma pessoa:** se quem "controla no braço" sai, ninguém sabe mais nada.
- **Conflitos:** briga por leito e por carro.
- **Falta de números:** o gestor não tem relatório confiável pra tomar decisão.

Na pesquisa a gente achou dois exemplos que mostram que isso custa dinheiro de verdade:

- **Multa NIC (Não Indicação do Condutor):** quando um carro da empresa leva multa, a empresa tem de 15 a 30 dias pra dizer quem estava dirigindo. Se não disser, leva outra multa de 2 vezes o valor da original.
- **NR-24:** é a norma que diz como tem que ser o alojamento de trabalhadores. No máximo 8 pessoas por quarto, 3 m² por cama (4,5 m² por beliche), e ela pode ser fiscalizada a qualquer momento.


## 2. Cenário que a gente escolheu

Uma construtora inventada, a **Construtora Aguapeí**, com obras no interior de SP. Os funcionários ficam em repúblicas pagas pela empresa e usam carros e vans que são divididos entre as obras.

Pra testar e apresentar, o banco tem 15 colaboradores, 3 alojamentos (23 leitos), 6 veículos e 6 meses de histórico inventado, criados por um script (`seed.js`). Sem histórico os relatórios ficariam vazios.

Quem usa o sistema tem um de dois perfis:

- **admin:** vê e faz tudo, incluindo a auditoria e as configurações;
- **operador:** faz os cadastros e registros do dia a dia.


## 3. O que o sistema faz

1. **Cadastros:** colaboradores (com CNH), alojamentos (com quartos, leitos e um responsável) e veículos (com validade do licenciamento e do seguro).
2. **Alojamento:** registra quem está em qual leito e de quando até quando, sem deixar passar da capacidade. Também registra ocorrências (chuveiro quebrado, briga, reclamação...).
3. **Frota:** registra a saída e a volta do veículo (motorista, passageiros, destino e km) e as manutenções. O sistema não deixa sair com CNH vencida, com licenciamento vencido ou com o carro na oficina.
4. **"Quem estava dirigindo?":** escolhe o carro e o dia/hora e o sistema mostra o motorista. Resolve o problema da multa NIC.
5. **Relatórios:** ocupação dos alojamentos, uso de cada veículo, movimentação (quem trocou de alojamento, viagens por destino) e gargalos (horários em que todos os carros estão na rua, alojamentos sempre cheios).
6. **Auditoria:** toda alteração fica registrada (quem fez, quando, como era antes e como ficou).
7. **IA (Groq):** responder perguntas sobre os dados, escrever um resumo dos relatórios, ajudar a usar o sistema e escrever as notificações.
8. **Notificações:** avisos no sistema (CNH vencendo, carro que não voltou...) e os mais importantes também por Telegram.

Os itens 7 e 8 são extras que o grupo quis colocar. O sistema funciona normalmente mesmo sem eles ligados.

### O que o professor pediu x onde o sistema atende

A gente pegou cada ponto do texto do professor e ligou com uma parte do sistema. Essa tabela vai ser o slide principal da apresentação.

| O que o texto pede | Onde o sistema atende |
|---|---|
| Sistema web | Front em HTML/CSS/JS e back em Node.js |
| Gerenciar colaboradores, alojamento e frota, relacionando cada um | Cadastros + estadia (pessoa no leito) + uso do veículo (pessoa no carro) |
| Relatórios dessas relações | Tela de relatórios |
| Logs para auditoria | Log de toda alteração, com proteção contra edição por fora |
| "Alguém sabe onde está quem" | Histórico da pessoa: onde dormiu e o que dirigiu em qualquer data |
| Alojamento: capacidade | Controle por leito + limite da NR-24 |
| Alojamento: responsáveis | Campo responsável no alojamento |
| Alojamento: histórico de ocupação | Estadias com entrada e saída (nada é apagado) |
| Alojamento: regras e ocorrências | Registro de ocorrências |
| Frota: motorista, passageiros, disponibilidade | Registro de saída/volta; não deixa usar o mesmo carro 2x ao mesmo tempo |
| Frota: documentação | Validade do licenciamento e do seguro |
| Frota: manutenção e status | Registro de manutenção; status disponível / em uso / manutenção |
| Frota: quilometragem | Km de saída e volta; aviso se aparecer km sem registro |
| Relatório de ocupação por alojamento | % de ocupação dos leitos |
| Relatório de uso por veículo | Uso, tempo parado e km de cada carro |
| Padrões de movimentação e gargalos | Relatórios de movimentação e de gargalos |

### Ordem de prioridade

1. **Primeiro, o que o professor pediu:** cadastros, estadias, uso de veículo, ocorrências, manutenções, relatórios, auditoria e login. Isso tem que estar pronto antes de qualquer outra coisa.
2. **Junto, os extras fáceis:** regras de CNH e NR-24, aviso de km sem registro, "quem estava dirigindo" e a proteção do log. Cada um é uma função pequena.
3. **Por último, os extras maiores:** IA, notificações e Telegram.

Não vamos fazer: GPS, controle de combustível e custos, checklist de vistoria e reserva de veículo com antecedência.


## 4. Telas

- Figma: https://www.figma.com/design/4ma1oH2S8GnmS6A7NNQTqk/Telas---Dispatch
- As capturas atualizadas do sistema funcionando estão na galeria em [docs/prints/index.html](prints/index.html).

| Tela | Arquivo | O que tem |
|---|---|---|
| Apresentação | `client/index.html` (`/`) | Página institucional da DevCore com prévias das telas e planos conceituais |
| Login e Cadastro | `client/login.html`, `client/cadastro.html` | Tela dividida com e-mail/senha ou Google; cadastro com nome, CPF/CNPJ, e-mail, telefone e senha via código de convite |
| Resumo | `client/telas/resumo.html` | Números gerais, últimas movimentações e ocupação por unidade |
| Colaboradores | `client/telas/colaboradores.html` | Lista com busca, filtros de CNH, cadastro/edição e gaveta de histórico |
| Alojamentos | `client/telas/alojamentos.html` | Ocupação, mapa de leitos pra alocar/liberar, aba de ocorrências e cadastro com responsável |
| Frota | `client/telas/frota.html` | Lista de veículos com status, saída/volta, manutenções e cadastro com licenciamento e seguro |
| Movimentações | `client/telas/movimentacoes.html` | Histórico unificado de alojamentos e frota com exportação para CSV |
| Relatórios | `client/telas/relatorios.html` | Ocupação, uso da frota, movimentação, gargalos, quem estava dirigindo e perguntas pra IA |
| Configurações e Auditoria | `client/telas/configuracoes.html` | Regras da empresa, alertas/Telegram, usuários, backup do banco, verificação da cadeia SHA-256 e minha conta (`auditoria.html` redireciona pra cá) |

Visual: superfícies operacionais em grafite e cinza, texto claro, ações principais discretas e cores semânticas para status. Os tokens da marca e a apresentação DevCore permanecem em `paleta.css`; a interface usa os tokens neutros `--op-*`. A documentação atual está em `docs/identidade-visual.md` e `docs/ui-ux.md`.

O sistema inicia no tema escuro, preserva a escolha em `dispatch-tema` e permite alternar para o claro. O perfil, a troca de tema e a saída ficam no topo, ao lado do sino. Configurações fica no rodapé do menu e contém a Auditoria. No celular, o menu é recolhível. As cores das telas usam variáveis compartilhadas para manter os dois temas consistentes.


## 5. Regras

Essas são as validações que o back-end faz antes de salvar. O front pode avisar antes também, mas quem decide é o back. Todas já funcionam no protótipo, então dá pra conferir lá como tem que ficar.

**Alojamento**

- A1. Um leito não pode ter duas pessoas no mesmo período.
- A2. Uma pessoa não pode estar em dois leitos ao mesmo tempo.
- A3. A saída tem que ser depois da entrada (o próprio banco já bloqueia).
- A4. No máximo 8 leitos por quarto (NR-24).
- A5. A área do quarto tem que caber os leitos: 3 m² por cama, 4,5 m² por beliche (NR-24).
- A6. O responsável pelo alojamento tem que ser um colaborador ativo.
- A7. A data de resolução da ocorrência tem que ser depois da abertura (o banco já bloqueia).

**Frota**

- F1. O mesmo carro não pode ter dois usos no mesmo horário.
- F2. Uma pessoa não pode estar em dois carros ao mesmo tempo.
- F3. O motorista precisa ter CNH cadastrada.
- F4. A CNH tem que estar válida no dia da saída.
- F5. A categoria da CNH tem que servir pro veículo. As categorias de carro somam, como no CTB: quem tem C dirige B, quem tem D dirige B e C, e quem tem E dirige B, C e D. Quem só tem B não dirige caminhão (C) nem van de passageiro (D). Moto (A) é à parte.
- F6. O motorista não pode estar na lista de passageiros.
- F7. Não pode ter mais passageiros que lugares (tirando o motorista).
- F8. A volta tem que ser depois da saída (o banco já bloqueia).
- F9. O km da volta não pode ser menor que o da saída (o banco já bloqueia).
- F10. O km da saída tem que bater com o km da última volta do mesmo carro. Se for maior, alguém usou o carro sem registrar. Isso não bloqueia, só gera um aviso.
- F11. Uso com mais de 2.000 km pede pra confirmar (pode ser erro de digitação).
- F12. Licenciamento vencido não deixa o carro sair. Seguro vencido só gera aviso.
- F13. Carro com manutenção em aberto não pode sair.

**Auditoria**

- U1. Toda criação ou alteração gera uma linha no log com quem fez, quando, como estava antes e como ficou.
- U2. Nada é apagado de verdade, só marcado como inativo.
- U3. Cada linha do log guarda um código (hash) calculado a partir da linha anterior. Se alguém mexer no banco por fora do sistema, os códigos param de bater e a tela de auditoria mostra onde foi.

**Quem estava dirigindo:** procura o uso daquele carro em que a data/hora escolhida fica entre a saída e a volta. Se não achar nada, mas o km tiver aumentado nesse período, avisa que o carro foi usado sem registro.


## 6. Tecnologias

- **Front (`client/`):** HTML, CSS e JavaScript puro, uma página pra cada tela. Cada arquivo em `client/js/` usa uma classe (`class`) para organizar os eventos e os dados, sem scripts ou estilos inline (respeitando CSP estrita).
- **Back (`server/`):** Node.js com Express 5, organizado em POO (`Servidor`, rotas, middlewares, controladores, modelos e serviços).
- **Banco:** SQLite nativo (`node:sqlite`, ver seção 7).
- **Login e segurança:** senha salva com `bcryptjs` (nunca a senha pura), sessão salva no SQLite (`SqliteSessionStore` + `express-session` com cookie `HttpOnly` e `SameSite=Lax`), cabeçalhos com `helmet`, trava de origem contra CSRF, limite de tentativas (`express-rate-limit`) e código de convite (`CADASTRO_CODIGO`) para auto-cadastro.
- **IA:** Groq, que tem chave grátis.
- **Telegram:** Telegram Bot API, que é gratuita: o admin cria um bot no @BotFather e põe o token no `.env`.

O front nunca fala direto com a Groq nem com o Telegram, quem faz isso é o back. Assim as chaves ficam só no back, no arquivo `.env`, que não vai pro git.

```mermaid
flowchart LR
    B["Navegador<br/>(client)"] --> S["Servidor<br/>(Node.js + Express)"]
    S --> DB[("SQLite")]
    S --> G["Groq (IA)"]
    S --> W["Telegram"]
```


## 7. Banco de dados

Usamos **SQLite** pelo módulo nativo `node:sqlite`, com consultas SQL. O banco é só um arquivo, então ninguém precisa instalar nada.

As tabelas estão em [server/src/db/schema.sql](../server/src/db/schema.sql), e o banco é criado com `npm run criar-banco` (dentro da pasta `server`). Cada um do grupo tem o próprio banco no seu computador. Pra todo mundo ter os mesmos dados de teste tem o comando `npm run seed`.

Por padrão, o banco fica em `server/data/dispatch.db`. Se a pasta do projeto estiver sincronizada pelo OneDrive ou publicada na Azure, use `DB_CAMINHO` no `.env` para guardar o banco em um caminho dedicado (ex.: `/home/data/dispatch.db`).

Algumas decisões:

- Estadia, uso de veículo e manutenção têm um início e um fim. Fim vazio quer dizer que ainda está acontecendo (a pessoa ainda está no leito, o carro ainda não voltou).
- A ocupação é contada por **leito**, não por quarto.
- Nada é apagado, só marcado como inativo (`ativo = 0`).
- O status do veículo não é salvo numa coluna: ele é calculado. Se tem manutenção aberta está "em manutenção", se tem uso sem volta está "em uso", senão está "disponível". Assim ele nunca fica errado.

```mermaid
erDiagram
    USUARIO ||--o{ LOG_AUDITORIA : registra
    USUARIO ||--o{ SESSAO : mantem
    PESSOA ||--o{ ESTADIA : ocupa
    PESSOA ||--o{ USO_VEICULO : dirige
    PESSOA ||--o{ USO_PASSAGEIRO : viaja
    PESSOA ||--o{ ALOJAMENTO : responsavel
    ALOJAMENTO ||--o{ QUARTO : tem
    ALOJAMENTO ||--o{ OCORRENCIA : tem
    QUARTO ||--o{ LEITO : tem
    LEITO ||--o{ ESTADIA : recebe
    VEICULO ||--o{ USO_VEICULO : tem
    VEICULO ||--o{ MANUTENCAO : tem
    USO_VEICULO ||--o{ USO_PASSAGEIRO : leva
```

As 14 tabelas são: `usuario`, `sessao`, `pessoa`, `alojamento`, `quarto`, `leito`, `estadia`, `ocorrencia`, `veiculo`, `uso_veiculo`, `uso_passageiro`, `manutencao`, `log_auditoria` e `notificacao`.

Pra saber se um leito (ou carro) já está ocupado num período, a consulta é essa (é só trocar a tabela e a coluna pros outros casos):

```sql
SELECT 1 FROM estadia
WHERE leito_id = ?
  AND ? < COALESCE(fim, '9999-12-31')   -- o novo começa antes do existente terminar
  AND inicio < COALESCE(?, '9999-12-31') -- e o existente começa antes do novo terminar
LIMIT 1;
```

### Relatórios

- **Ocupação do alojamento:** leitos ocupados ÷ leitos totais, por dia.
- **Uso da frota:** horas que o carro ficou fora ÷ horas disponíveis. O resto é o tempo parado.
- **Km por veículo:** soma de (km da volta − km da saída).
- **Movimentação:** quem trocou de alojamento, entradas e saídas por semana, viagens por destino.
- **Gargalos:** um mapa de calor com dia da semana × hora mostrando quantos carros estavam na rua, alojamentos acima de 90% de ocupação, carros muito tempo na oficina e ocorrências abertas há muito tempo.

Os números são sempre calculados com SQL. A IA só escreve o texto em cima deles.


## 8. IA (Groq)

A chave é grátis (https://console.groq.com/keys) e fica no `.env` do server.

A IA vai ser usada em 4 lugares:

- **Perguntas:** a pessoa digita algo tipo "quantas pessoas estão no alojamento Centro?". A gente vai ter umas 8 consultas SQL prontas (ocupação de um alojamento, quem estava dirigindo, CNHs vencendo, km por veículo...), e a IA só escolhe qual consulta usar e com quais valores. Ela nunca escreve SQL sozinha, então não tem risco de apagar ou estragar nada.
- **Resumo dos relatórios:** o server calcula os números e pede pra IA escrever um parágrafo explicando.
- **Ajuda:** um chat que responde dúvidas de como usar o sistema, com base num manualzinho que a gente vai escrever.
- **Notificações:** a IA escreve a mensagem do aviso de um jeito mais claro.

Cuidados: o plano grátis tem limite de uso por minuto, então se der erro mostra uma mensagem tipo "tente de novo em alguns segundos". E se não tiver chave configurada, os botões de IA ficam desligados e o resto funciona normal.


## 9. Notificações e Telegram

Os avisos são verificados quando o server liga e toda vez que alguém abre a tela de Resumo:

- CNH, licenciamento ou seguro vencendo nos próximos 30 dias;
- km sem registro (regra F10);
- carro que saiu e não voltou depois de X horas;
- alojamento lotado;
- ocorrência aberta há mais de 7 dias;
- carro na oficina há mais de 7 dias;
- log de auditoria adulterado.

Todos aparecem no sininho. Os mais graves (km sem registro, carro que não voltou, CNH vencida com o carro na rua e log adulterado) também vão por Telegram pro admin.

Pro Telegram vamos usar a **Bot API**, que é gratuita: cria-se um bot no @BotFather e coloca `TELEGRAM_BOT_TOKEN` (e `TELEGRAM_CHAT_ID`, o chat padrão dos alertas) no `.env`. Cada usuário também pode ter o próprio ID de chat no cadastro. Enquanto ninguém configurar isso, a mensagem só aparece no terminal do server. Assim todo mundo consegue testar sem precisar de conta.


## 10. Organização do repositório

```text
dispatch/
├── .github/workflows/      # build, testes e deploy automático na Azure Web App
├── client/                 # front-end (HTML, CSS e classes JS por tela)
│   ├── index.html          # apresentação pública DevCore / Dispatch (página inicial)
│   ├── login.html          # login (e-mail e senha ou Google)
│   ├── cadastro.html       # criação de conta via código de convite
│   ├── app.html            # página única das telas internas (menu e topo fixos)
│   ├── telas/              # HTML de cada tela interna (resumo, colaboradores, frota...)
│   ├── auditoria.html      # redireciona para /configuracoes#auditoria
│   ├── css/                # paleta.css, base.css, tema.css, densidade.css, app.css + css por tela
│   └── js/                 # api.js, tema.js, ui.js, usabilidade.js, extras.js + uma classe por tela
│       ├── app/            # App (troca de telas), Roteador e PaletaDeComandos (Ctrl+K)
│       └── vendor/         # Lenis (rolagem suave da apresentação)
│
├── server/                 # back-end (Node.js)
│   ├── src/
│   │   ├── server.js       # classe Servidor: segurança (Helmet/CORS/CSRF/rate limit), API e arquivos estáticos
│   │   ├── routes/         # uma rota por assunto: auth, pessoas, alojamentos, frota, relatorios,
│   │   │                   # auditoria, notificacoes, ia, resumo, configuracoes
│   │   ├── middlewares/    # autenticacao.js (classe ControleAcesso: login e perfil admin)
│   │   ├── controllers/    # ações da API (Controlador*)
│   │   ├── models/         # Cnh, Quarto e Veiculo
│   │   ├── services/       # configurações, relatórios, auditoria, sessões no SQLite, notificações, IA e Telegram
│   │   ├── regras/         # datas.js (Datas) e validacao.js (Validador)
│   │   └── db/             # schema.sql, ConexaoBanco, CriadorBanco, CargaExemplos (seed)
│   ├── test/               # testes automatizados (api, api-cliente, modelos, ia, seed)
│   ├── .env.example
│   └── package.json
│
├── docs/                   # planejamento.md, estrutura-codigo.md, identidade-visual.md, ui-ux.md, qa/, prints/
└── README.md
```

As responsabilidades das classes e o caminho de uma requisição estão em [estrutura-codigo.md](estrutura-codigo.md).

Pra rodar o projeto precisa do **Node.js 22.13 ou mais novo**:

```bash
cd server
npm install
npm run criar-banco
npm run seed   # opcional: dados de exemplo
npm start
```

O próprio server entrega as páginas do `client`, então front e back abrem no mesmo endereço (`http://localhost:3001`). Fora de produção, o servidor também libera as portas locais `5500` e `5501` caso abra algum HTML pelo Live Server do VS Code.


## 11. Divisão do trabalho

Cada um pega uma parte e faz o front e o back dela, pra ninguém ficar esperando o outro.

| Parte | O que faz |
|---|---|
| Base do server | Express, conexão com o banco, `seed.js`, login e a função do log de auditoria |
| Base do front | `base.css`, menu lateral, `api.js` e ligar a tela de login no server |
| Colaboradores | Tela, cadastro, histórico da pessoa e regras de CNH |
| Alojamentos | Tela, cadastro, mapa de leitos, estadias, ocorrências e regras A1 a A7 |
| Frota | Tela, cadastro, saída e volta, manutenções e regras F1 a F13 |
| Relatórios e auditoria | Relatórios, gráficos, "quem estava dirigindo" e tela do log |
| IA e notificações | IA, sininho e Telegram. Até a base ficar pronta, ajuda no seed e em Alojamentos/Frota |

Alojamentos e Frota são as partes maiores. Se alguém tiver menos tempo, vale colocar duas pessoas nelas.

**Git:**

- Ninguém faz commit direto na `main`. Cada um trabalha na sua branch (ex.: `frota-saida-volta`) e abre um pull request.
- Outra pessoa do grupo dá uma olhada antes de juntar na `main`.
- Commits pequenos e em português (ex.: `valida cnh vencida na saida`).
- Se mudar o `schema.sql`, avisa no grupo, porque todo mundo vai ter que apagar o banco e rodar o `criar-banco` de novo.

**Testes:** antes de abrir o pull request, testar na mão os casos da regra que você fez (um que passa e um que bloqueia) e comparar com o protótipo.


## 12. Cronograma

O projeto começou em 21/08 e fechou em 04/12, em 5 fases:

| Fase | Período | O que foi feito |
|---|---|---|
| 1. Debate e definição do problema | 21/08 a 28/08 | Escolha do tema, entendimento do problema e definição do escopo |
| 2. Estruturação e prototipação | 28/08 a 11/09 | Repositório e pastas, diagramas do funcionamento, protótipo no Figma, logo e documentação inicial |
| 3. Base do sistema | 14/09 a 30/10 | Base do server e do front, banco SQLite, login, cadastro de colaboradores com regras de CNH, auditoria e configurações |
| 4. Módulos principais e integrações | 31/10 a 13/11 | Alojamentos, frota, movimentações, relatórios, IA (Groq), Telegram e notificações, padronização visual e do código em classes |
| 5. Publicação, testes e finalização | 14/11 a 04/12 | Publicação na Azure com HTTPS e segurança reforçada, login com Google, banco de demonstração, teste exploratório e correção dos bugs, documentação final e apresentação |

Tudo que o professor pediu ficou pronto até o fim da fase 4. A fase 5 foi pra deixar o sistema publicado, testado e com acabamento.


## 13. Roteiro da apresentação

1. Quem somos e quem propôs o problema (Eficaz Marketing).
2. O problema, com os exemplos da multa NIC e da NR-24.
3. O cenário: Construtora Aguapeí.
4. O que o sistema faz.
5. **O que o professor pediu x onde o sistema atende** (tabela da seção 3). É o slide mais importante.
6. As telas do Figma, seguindo o uso real: login, resumo, cadastrar colaborador, colocar num leito, abrir ocorrência, registrar saída de carro, manutenção, relatórios e auditoria.
7. Os extras do grupo: IA e Telegram.
8. Como vai ser feito: tecnologias, banco e organização das pastas.
9. Cronograma e divisão do grupo.

Três coisas pra mostrar funcionando no protótipo:

- tentar tirar uma van com um motorista que só tem CNH B, e o sistema bloquear;
- registrar uma saída com km maior que a última volta, e aparecer o aviso de uso sem registro;
- mexer no banco por fora e a auditoria mostrar a linha adulterada.


## 14. LGPD

Os dados são inventados, mas a gente levou em conta:

- os funcionários precisam saber que esses dados são registrados;
- nem todo usuário vê tudo (admin x operador);
- saber onde uma pessoa dormiu é informação sensível, então só quem precisa deve ver;
- pra IA e pro Telegram vai só o mínimo necessário (a IA recebe números, não nomes).


## 15. Decisões e pendências

- [x] Banco adotado: SQLite nativo (`node:sqlite`) com caminho configurável em `DB_CAMINHO`.
- [x] Publicação na internet: deploy automático na Azure Web App via `.github/workflows/main_dispach.yml`.
- [x] Login com Google e cadastro com código de convite.
- [x] Teste exploratório de todas as telas e correção dos bugs encontrados (roteiro em `docs/qa/dispatch-teste-exploratorio.md`).
- [ ] Prazo final e entrega formal para a disciplina.
- [ ] No relatório de uso da frota, confirmar se fica em 24 h por dia ou só horário comercial.
- [ ] Atualizar o Figma caso queiram espelhar todas as telas extras já prontas no sistema (seção 4).


## 16. Fontes

- [NR-24 (Guia Trabalhista)](https://www.guiatrabalhista.com.br/legislacao/nr/nr24.htm)
- [NR-24: capacidade e metragem](https://www.asapcontabilidade.com.br/nr-24-alojamentos-capacidade-maxima-metragem-regras-especificas-condicoes-de-uso-areas-minimas/)
- [Camas e beliches na NR-24](https://conexaotrabalho.portaldaindustria.com.br/publicacoes/detalhe/seguranca-e-saude-do-trabalho/normas-regulamentadoras-nr/novas-exigencias-para-camas-e-beliches-na-nr-24/)
- [Multa NIC (Detran-GO)](https://goias.gov.br/detran/1465/)
- [Multa NIC: valor e como evitar](https://www.frota162.com.br/blog/multa-nic-o-que-e/)
- [Categorias da CNH (Exame)](https://exame.com/brasil/guia-do-cidadao/categoria-a-b-c-d-e-quais-veiculos-cada-carteira-de-habilitacao-pode-dirigir/)
- [LGPD nas relações de trabalho](https://www.barbieriadvogados.com/barbieri-advogados-lgpd-nas-relacoes-de-trabalho/)
- [Planilha de controle diário de veículos (Cobli)](https://www.cobli.co/conteudo/planilha-controle-diario-de-veiculos/)
- [Taxa de utilização da frota (Cobli)](https://www.cobli.co/blog/taxa-utilizacao-frota/)
- [SQLite no Node.js](https://nodejs.org/api/sqlite.html)
- [Groq](https://console.groq.com/docs)
- [Telegram Bot API](https://core.telegram.org/bots/api)
