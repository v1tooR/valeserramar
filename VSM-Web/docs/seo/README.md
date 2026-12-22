# Portal regional

Base da branch web em d106589. A versão do pacote Expo continua 0.2.38. Para distinguir entregas web use o hash do commit. O relatório OPERACAO.md registra o ensaio de 22/12/2026. As amostras, CSVs e os testes citados nele acompanham o ZIP VSM-SEO-Regional de implantação.

Na pasta VSM-Web, use Node 24 com acesso à API pública. Execute em sequência.

```sh
npm ci
npm ci --prefix seo
npm test -- --runInBand
npx tsc --noEmit
node build.mjs
node server.mjs
```

Em outro terminal na mesma pasta, com o servidor na porta 4173, execute `node seo/check.mjs http://127.0.0.1:4173`. O build precisa das dependências adicionais de seo. Não versione o arquivo local de medição.

O arquivo cron-regional documenta a agenda da VPS da Hostinger. O comando git push não instala cron. Não aplique o patch regional sobre estes arquivos. Na VPS que recebeu o piloto, use o instalador do pacote de implantação após revisar a prévia. Se a VPS já recebeu a expansão, não reinstale. Não faça pull sobre arquivos alterados na VPS sem antes reconciliar as mudanças.
