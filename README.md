# <img src="public/marca.svg" alt="" width="36" height="36"> Squad Poker

[![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT%20%2B%20Commons%20Clause-blue)](LICENSE.md)
[![Angular](https://img.shields.io/badge/Angular-22-red)](https://angular.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38B2AC)](https://tailwindcss.com)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore-FFA611)](https://firebase.google.com)

**Planning Poker para times ágeis.** Crie uma sala, envie o convite e vote sem cadastro.

Use em <https://squad-poker.web.app>.

![Resultado de uma rodada, com a pontuação final, a distribuição dos votos e a carta de cada pessoa](public/capturas/sala-computador.webp)

## ✨ O que dá para fazer

- Criar uma sala e convidar o time por link ou por um código de 8 caracteres.
- Votar em tempo real, pedir uma pausa para o café ou acompanhar como espectador.
- No celular, abrir o painel de pessoas para ver quem já votou e recolhê-lo para voltar ao baralho.
- Revelar os votos quando o moderador decidir. Até lá, ninguém vê a carta dos outros.
- Conferir a sugestão da votação e ajustar a pontuação final sem alterar os votos.
- Consultar as rodadas concluídas (com total de pontos da sessão) e exportá-las em PDF ou imagem.
- Instalar o app no celular ou no computador e escolher entre tema claro e escuro.

O baralho segue o desenho da marca [Cartas em conversa](public/marca.svg). Escolha **1, 2, 3, 5, 8, 13 ou 21** para estimar o esforço, **?** se ainda não souber estimar ou **☕** para pedir uma pausa.

### Pedir uma pausa para o café

Toque em **☕** no baralho para pedir uma pausa sem alterar seu voto. Só quem pediu aguarda a resposta. Os demais podem votar ou aderir ao pedido. O moderador vê a quantidade de pessoas em uma única janela e tem **60 segundos** desde o primeiro pedido para decidir. Até lá, a revelação dos votos fica bloqueada.

Se o moderador recusar ou o prazo expirar, o baralho volta a ficar disponível. Ao aprovar, ele escolhe **5, 10 ou 15 minutos**. Todos na sala veem o cronômetro, inclusive quem entrar depois. A votação recomeça automaticamente ao chegar a zero ou quando o moderador confirma o encerramento antecipado. A história e os votos permanecem os mesmos.

Pedir uma pausa ou decidir exige conexão. Se a internet cair durante o intervalo, o tempo exibido é aproximado até a reconexão. Escolher ☕ no editor da pontuação final continua sendo possível e não inicia um intervalo.

O aviso de retorno toca uma vez ao fim do intervalo, inclusive se o moderador antecipar a volta. No cronômetro, cada pessoa pode testar ou desligar o som. A preferência fica salva no navegador. Se o áudio estiver bloqueado, toque em **Ativar som**. O aviso também funciona em outra aba quando o navegador permite. Se a aba for suspensa ou a tela bloqueada, o som pode não tocar.

### Esclarecer dúvidas e refinar uma história

A carta **?** fica em segredo até a revelação. A sala mostra quantas pessoas têm dúvidas. Se uma carta numérica vencer sem empate, ela continua sendo a sugestão. Quando todos escolhem **?**, o time recebe um convite para conversar.

O moderador pode seguir com o resultado, usar **Votar de novo** para repetir a votação ou escolher **Refinar e trocar** se houver uma dúvida. Nessa última opção, ele informa a próxima história e confirma a troca. O título anterior fica na seção **A refinar** do histórico e do PDF. Os votos e ajustes dessa rodada não entram no histórico nem nos totais. A numeração das rodadas segue a ordem em que foram abertas.

### Ajustar a pontuação

Depois de revelar os votos, o moderador pode tocar no lápis da carta final, escolher uma carta ou digitar um número de 0 a 100 com até duas casas decimais. Números fora do baralho geram um aviso e podem ser salvos. A alteração só entra em vigor ao selecionar **Salvar**.

A justificativa é opcional e aceita até 200 caracteres. Quem tem o link da sala pode vê-la na rodada e no detalhe do histórico. Ela também aparece na imagem e no PDF exportados. Para remover o ajuste e a justificativa, use **Restaurar sugestão** e salve. Em caso de empate ou sem sugestão numérica, a pontuação volta a ficar em branco.

## 🚀 Como rodar

Você precisa do Node.js 24 (a partir da 24.15) ou 26 em diante, e do Java 25 ou mais novo, que executa os emuladores do Firebase.

```bash
git clone https://github.com/ddcsilva/squad-poker.git
cd squad-poker
npm ci
npm start
```

O app abre em <http://localhost:4200>. Ele usa emuladores locais do Firebase, então não é preciso ter conta nem chaves. Os dados se perdem quando você encerra o comando.

Cada navegador é uma pessoa, mesmo com várias abas abertas. Para votar com mais gente sem outro computador, abra a sala também em uma janela anônima.

## 🧰 Comandos

| Comando                 | O que faz                                                                  |
| ----------------------- | -------------------------------------------------------------------------- |
| `npm start`             | Sobe os emuladores e o app, que recarrega a cada alteração                 |
| `npm test`              | Roda os testes unitários com Vitest                                        |
| `npm run test:regras`   | Testa as regras de acesso no emulador do Firestore                         |
| `npm run e2e`           | Compila como em produção e testa em navegadores com Playwright             |
| `npm run lint`          | Roda o ESLint e confere os tipos dos testes                                |
| `npm run format`        | Formata os arquivos com Prettier                                           |
| `npm run format:check`  | Confere a formatação dos arquivos sem alterá-los                           |
| `npm run build`         | Gera o build de produção em `dist/` (exige a [configuração](#-publicação)) |
| `npm run deploy:regras` | Publica `firestore.rules` no projeto `squad-poker` do Firebase             |

### Testes locais

Todos os testes, o lint e a verificação de formatação rodam exclusivamente na sua máquina. Antes de enviar uma alteração, siga a [sequência de verificações locais](AGENTS.md). Para rodar os testes unitários uma única vez, use `npm test -- --watch=false`.

Instale o Chromium com `npx playwright install chromium` antes do primeiro `npm run e2e`. Encerre `npm start` antes de executar `npm run test:regras` e `npm run e2e`, um por vez. Os três comandos usam a mesma porta do emulador do Firestore no projeto local `demo-squad-poker`.

## 🗂️ Organização

```
src/app/
├── core/            Firebase, sessão anônima, tema, PWA e foco
├── domain/sala/     regras do Planning Poker e acesso aos dados da sala
├── features/
│   ├── entrada/     criar sala e entrar em sala
│   └── sala/        votação, participantes, resultado, moderação e histórico
└── shared/          componentes visuais e utilitários sem regra de negócio
testes/
├── e2e/             fluxos completos em navegadores
└── regras/          regras de acesso do Firestore
```

As importações têm direção: `features` pode usar todas as outras pastas, `domain` usa só `core`, `core` usa só `shared`, e `shared` não usa nenhuma. Uma feature também não importa outra. O ESLint recusa o que fugir disso.

Dois arquivos ajudam a se localizar:

- `features/sala/sala-store.ts` reúne o estado e as ações de uma sala aberta.
- `domain/sala/sala-repository.ts` define como a sala é lida e gravada. Há uma versão com Firestore, usada pelo app, e uma em memória, usada pelos testes unitários.

## 🔐 Dados e acesso

Cada navegador recebe um login anônimo do Firebase. O `uid` desse login identifica a pessoa, inclusive o moderador, que é quem criou a sala.

```
salas/{codigo}
├── participantes/{uid}
├── votacoes/{ciclo}
│   ├── votos/{uid}
│   └── pausas/atual
│       └── comprovantes/{uid}
├── refinamentos/{numero}
└── rodadas/{numero}
relogios/{uid}
```

`ciclo` aumenta a cada nova votação, então um voto atrasado não conta na seguinte.

O pedido de café é anônimo para os jogadores e o moderador. O resumo compartilhado contém o total e os dados do intervalo. Um comprovante privado por login evita duplicidade entre abas. Só o titular pode ler o próprio comprovante pelo app. Administradores do banco podem acessar esses registros.

O relógio usa a hora do servidor como referência. O navegador calcula o tempo restante sem fazer leituras ou escritas por segundo. As regras do Firestore controlam os prazos mesmo se o moderador fechar a aba.

O arquivo `firestore.rules` garante que:

- só quem tem o código lê a sala, e ninguém consegue listar as salas existentes;
- cada pessoa grava apenas o próprio voto, enquanto a votação está aberta;
- o voto dos outros só pode ser lido depois da revelação;
- só o moderador revela, muda de rodada, remove outras pessoas e encerra a sala.

## 🚢 Publicação

O GitHub Actions compila e publica o app no Firebase Hosting. Um push na `main` atualiza o site. Um pull request deste repositório ganha uma prévia temporária. Pull requests de forks não geram prévias. Alterações restritas a arquivos Markdown na raiz, testes ou configurações de testes, lint e formatação não acionam a publicação.

**As prévias usam o banco de produção.** Para testar com dados descartáveis, use os emuladores locais.

O projeto do Firebase precisa de uma preparação, feita uma vez:

1. No console do Firebase, ative **Authentication > Sign-in method > Anônimo**.
2. Entre na sua conta com `npx firebase login` e publique as regras com `npm run deploy:regras`. Repita este passo sempre que alterar `firestore.rules`, porque o GitHub Actions não as publica.
3. No GitHub, cadastre os secrets `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID` e `FIREBASE_SERVICE_ACCOUNT_SQUAD_POKER`.

Para gerar o build de produção na sua máquina, copie `src/environments/environment.template.ts` para `environment.production.ts`, na mesma pasta, e preencha com os dados do seu projeto. Esse arquivo não vai para o git. O `firebase deploy` faz esse build sozinho antes de publicar.

## 📄 Licença

Este projeto está licenciado sob **MIT License + Commons Clause** - veja o arquivo [LICENSE.md](LICENSE.md) para detalhes.

**Resumo simplificado:**

- ✅ Você pode usar este código para fins não comerciais
- ✅ Você pode modificar e distribuir o código
- ✅ Você deve manter o aviso de direitos autorais
- ❌ Você não pode vender o software ou um serviço onde o valor derive substancialmente deste software
- ❌ Você não pode usar para fins comerciais sem autorização do autor

Para uso comercial ou dúvidas sobre licenciamento, entre em contato.

## 👥 Contribuição

Contribuições são bem-vindas! Para mudanças importantes:

1. Abra uma issue para discutir o que você gostaria de mudar
2. Envie um Pull Request referenciando a issue
3. Mantenha o código limpo e bem documentado
4. Respeite os termos da licença

Note que a licença Commons Clause impede o uso comercial sem autorização.

**Para questões sobre uso comercial ou licenciamento, favor entrar em contato via email.**

## 📬 Contato

[Danilo Silva](https://www.linkedin.com/in/ddcsilva/)

- 📧 Email: [danilo.silva@msn.com](mailto:danilo.silva@msn.com)
- 🌐 [GitHub](https://github.com/ddcsilva)

Link do Projeto: [https://github.com/ddcsilva/squad-poker](https://github.com/ddcsilva/squad-poker)
