# Vale, Serra e Mar | Web 0.2.38

## Interface automática

Em Perfil → Configurações → Modo de exibição, escolha Automático, Computador ou Celular. O navegador guarda a preferência localmente. O modo automático usa a interface do app em telas menores que 1024 px e em telas baixas de toque na horizontal. Em telas maiores, abre a interface de computador. A cidade selecionada e a aceitação dos termos são compartilhadas entre os modos. Para rever a seleção de regiões, toque na cidade no cabeçalho.

Guia regional responsivo para celular e computador. O projeto usa Expo e React Native Web. O servidor Node.js entrega a interface e encaminha as chamadas de /vsm-api para https://api.valeserraemar.com.br.

## Abrir a versão recebida no ZIP

1. Extraia a pasta VSM-Web e instale Node.js 24.5 ou superior da série 24.
2. Abra o terminal nessa pasta e execute `npm start`.
3. Acesse http://127.0.0.1:4173 no navegador. Encerre com Ctrl+C.

A versão compilada está em `dist/client`. Abra pelo servidor para que as imagens e a API funcionem. A consulta ao catálogo exige internet. As ações de cadastro, reserva e pagamento usam serviços reais.

## Desenvolvimento ou instalação pelo Git

Execute na raiz do projeto com Node.js 24 atualizado.

```sh
npm ci --legacy-peer-deps
npm run typecheck
npm test
npm run build
npm start
```

Após editar o código, execute novamente `npm run build`. O arquivo `build.mjs` gera a versão web em `dist/client`. O Git ignora essa pasta e as dependências instaladas.

## Enviar para um repositório GitHub vazio

Abra o terminal na pasta extraída. Substitua USUARIO e REPOSITORIO pelo destino escolhido. Use um repositório separado do aplicativo móvel.

```sh
git init -b main
git add .
git status
git commit -m "Versão web responsiva do Vale, Serra e Mar"
git remote add origin https://github.com/USUARIO/REPOSITORIO.git
git push -u origin main
```

## Hospedagem

Use hospedagem com Node.js e HTTPS. Configure a instalação com `npm ci --legacy-peer-deps`, a compilação com `npm run build` e o início com `npm start`. Na VPS, mantenha o padrão 127.0.0.1 e direcione o proxy HTTPS para a porta 4173. Para provedores que exigem escuta externa no contêiner, defina HOST=0.0.0.0 e use a variável PORT fornecida pelo provedor.

O GitHub Pages sozinho não executa o servidor Node.js. O backend principal e o PostgreSQL permanecem na infraestrutura existente. O pacote não inclui cópia do banco nem credenciais.

## Validação

Navegação e layout conferidos no Chrome com larguras simuladas, incluindo 320, 375 e 430 px e rotação para 650 × 320. Antes do lançamento, valide em aparelhos físicos o teclado, os gestos, o login e as operações autenticadas. Reservas e pagamentos reais não foram realizados.
