# Squad Poker

## Testes e publicação

Execute todos os testes, o lint e a verificação de formatação **exclusivamente em ambiente local**. Não inclua essas etapas em workflows do GitHub Actions nem em scripts chamados pela publicação. Reserve o Actions para compilar e publicar o site e as prévias de pull requests internos.

Use os emuladores locais do Firebase (`demo-squad-poker`) para validar o app. As prévias compartilham o banco de produção. Não rode testes nelas nem no site publicado.

Após instalar as dependências com `npm ci`, instale o Chromium com `npx playwright install chromium` antes da primeira execução do Playwright. Encerre `npm start` e execute os comandos em sequência para evitar conflitos de portas entre os emuladores.

```bash
npm run format:check
npm run lint
npm test -- --watch=false
npm run test:regras
npm run e2e
```

Ao concluir uma alteração, informe quais verificações rodaram, os resultados e qualquer pendência.
