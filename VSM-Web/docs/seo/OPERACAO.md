# Vale, Serra e Mar • diagnóstico e operação

## 1. Páginas públicas

O portal Expo com React Native Web é servido por Node no Docker atrás do Caddy na Hostinger. A versão original dependia do navegador. O piloto publicado tinha cinco páginas geradas. A expansão mantém a área interativa e gera HTML estático a partir dos dados públicos. Essa escolha evita uma segunda aplicação e permite ler as páginas sem JavaScript. O custo é regenerar o catálogo e conferir a idade da fonte. Uma alteração pode levar até o próximo ciclo bem-sucedido para aparecer.

A lista de arquivos está em arquivos.txt. generate, region, render e PublicPage montam as páginas. meta cria títulos, descrição, compartilhamento e JSON-LD. http e server cuidam de rotas e compressão. EntryGate, Portal e guia.css fazem a ligação com a experiência atual. check, monitor e vsm-metrics cobrem testes e medição.

| Prioridade | Achado e decisão | Esforço restante estimado | Impacto |
|---|---|---|---|
| Crítica | Cinco páginas cobriam uma fração do catálogo. Validar a expansão em homologação, inclusive a transição da home para a experiência mobile com JS | 1–2 dias | Descoberta de conteúdo e preservação dos fluxos |
| Alta | LCP móvel instável. Inspecionar o elemento LCP no trace, disputa entre foto, fontes e JS e adiar mapa e módulos fora da primeira tela quando presentes | 2–4 dias | Abertura em rede móvel |
| Alta | Confirmar dados frágeis, horários e caminhos antigos antes de liberar a indexação | 1–2 dias mais retorno dos responsáveis | Precisão e preservação de tráfego |
| Média | Verificar propriedades, validar marcação externa, revisar consentimento e medir conversões | 1–2 dias mais validação externa | Visibilidade dos resultados |
| Baixa | Guias editoriais e banner de instalação somente após aprovação própria | 1 dia de planejamento | Retenção |

### Inventário e redirecionamentos

metadados.csv guarda URLs, títulos, descrições, elegibilidade e data do HTML no teste. Essa data não comprova revisão de horário. A extensão das metas é uma referência editorial. Revise abreviações e truncamentos antes do lançamento.

- Preservar o host https://portal.valeserraemar.com.br e as cinco URLs do piloto. Conferir HTTP para HTTPS no Caddy e só configurar aliases www com DNS e certificado válidos. Não redirecionar api ou lp.
- /index.html vai para /. Variações de caixa, acentos e barra final de páginas válidas usam 301. /termos e /privacidade apontam para os documentos oficiais da landing page. Imagens sociais antigas têm mapeamento em seo/http.mjs.
- Busca interna e filtros de baixo valor recebem noindex. Manter acesso dos robôs para que leiam essa diretiva. UTMs usam a URL limpa como canonical. Robots não protege conteúdo privado.
- Rotas desconhecidas retornam 404. Exportar URLs históricas de logs, Search Console e links do app. Associar cada página antiga ao destino equivalente, testar 301 em um salto e usar 410 apenas nas exclusões permanentes confirmadas. Não há inventário histórico completo. Fragmentos # não chegam ao servidor. Testar abertura de fichas, anúncio e indicação no app web.
- Preservar links reais entre região, cidade, categoria, ficha e páginas de serviço. Conferir a navegação com teclado e foco, legibilidade e conteúdo equivalente depois da inicialização mobile.

## 2. Validação de dados estruturados

amostras contém exemplos gerados, incluindo o índice e nove sitemaps. Não copiar as amostras para produção. O gerador usa os dados disponíveis em cada ciclo. Confira o JSON-LD com o conteúdo visível. Não marque avaliações sem fonte exibida, preços estimados ou horários presumidos.

Antes, a cobertura do piloto era limitada. Agora foram verificados localmente o JSON, os tipos de vocabulário, links e imagens sociais de 1200 × 630. Não há laudo externo antes ou depois. Antes da troca salve resultados da home e da ficha piloto. Após a troca valide home, cidade, restaurante, evento futuro, espaços e ônibus em https://search.google.com/test/rich-results e https://validator.schema.org/. Registre URL, data, erros e avisos. A validação local não garante destaque nos resultados.

## 3. Conteúdo local

O recorte de teste inclui home, três regiões, 14 cidades, 16 categorias, 28 negócios, 78 eventos, 126 páginas de linha ou sentido, 73 listagens de espaços com paginação, 13 índices de ônibus, 13 agendas e quatro páginas institucionais. O cadastro Jji ficou fora da geração por dados insuficientes. Confirme o cadastro com o anunciante. Nenhuma alteração na API. Revisar as 24 páginas noindex no CSV, incluindo categorias com menos de dois resultados. Os números mudam conforme a base.

- Diariamente conferir agenda, fuso, status e recorrências. Guardar arquivo dos encerrados e apontar para a agenda atual.
- Semanalmente e em feriados confirmar linhas, sentidos e horários com a operadora ou prefeitura. Conferir UBS, escolas, parques e acessos com a secretaria responsável. Registrar fonte, responsável e data real de revisão. Se faltar data, solicitar o campo no cadastro.
- Mensalmente pedir aos anunciantes descrição própria com especialidade, bairro e serviços, conferir telefone, fotos autorizadas, endereço, horários e rota. Corrigir duplicatas e encaminhar endereços antigos.
- Oferecer a associações comerciais e secretarias links de cidade ou agenda quando forem úteis ao público. Conferir nome, endereço e telefone com o Perfil da Empresa no Google. Preservar o site oficial do negócio. Registrar parceiro, URL de origem e cliques. Evitar trocas obrigatórias.
- Usar a planilha separada para priorizar termos pela intenção. A pesquisa é qualitativa, sem estimativas de volume. Não publicar páginas só para variações de palavras.

## 4. Medição e lançamento

1. Antes da troca salvar os 28 dias anteriores de consultas, impressões, cliques, CTR, posição e indexação por dispositivo. Verificar domínio por TXT no Registro.br em https://search.google.com/search-console e verificar ou importar a propriedade em https://www.bing.com/webmasters/. Preservar registros DNS existentes.
2. Após os testes públicos enviar https://portal.valeserraemar.com.br/sitemap.xml nas duas ferramentas. Inspecionar amostras de cada tipo e comparar canonical selecionada, HTML renderizado e status de rastreio. 345 URLs elegíveis no ensaio não equivalem a 345 indexadas.
3. O GA4 fica desligado. Após aprovação visual e revisão de privacidade, criar VSM-Web/seo/medicao.json com o ID real no formato abaixo e aguardar a geração. Revisar coleta automática de formulários, URLs e saída, retenção e política. Validar no DebugView e na aba Rede que recusar não carrega o Google, aceitar permite eventos e revogar interrompe a medição. Testar também armazenamento bloqueado.

```json
{"ga4":"G-SEUIDREAL","consentimentoAprovado":true}
```

Verificar clique_ligar, clique_whatsapp, como_chegar, indicar_empresa, anunciar, busca_interna e filtro_cidade. São ações de interface. Não contam vendas confirmadas. O teste local usou uma requisição simulada.

4. A atualização roda nos minutos 07 e 37. A checagem diária usa o servidor interno. Verificar dist/atualizacao-seo.log, /var/log/vsm-seo.log e journalctl -t vsm-seo. Separar os 404 de teste. O resumo horário cobre erros registrados pela aplicação. Conferir também o proxy. Os avisos são locais. Definir responsável e canal externo antes de depender deles.
5. PageSpeed semanal grava dist/monitor-seo.jsonl. Se houver cota excedida, fornecer PSI_KEY via ambiente protegido do job. Mensalmente comparar janelas equivalentes na aba Mensal, segmentar por cidade, página e dispositivo e revisar exclusões, erros, links e conversões. Medir p75 de campo de LCP abaixo de 2,5 s, INP abaixo de 200 ms e CLS abaixo de 0,1. Sem amostra suficiente marcar indisponível.

## Evidência local

Três execuções Lighthouse por versão e dispositivo na home, com cache frio. Medianas de desempenho, SEO e LCP em segundos.

| Ambiente | Original | Piloto | Regional |
|---|---|---|---|
| Celular | 69 / 91 / 5,46 | 96 / 100 / 1,58 | 89 / 100 / 3,56 |
| Desktop | 100 / 91 / 0,58 | 99 / 100 / 0,88 | 99 / 100 / 0,87 |

O LCP móvel regional variou de 1,58 a 3,98 s. Repetir em homologação com pelo menos cinco execuções por perfil e investigar o atraso antes de liberar. O TBT de laboratório não substitui INP real. Ver lighthouse.csv. Build, TypeScript e 142 testes passaram. Foram conferidas 369 páginas sem órfãs, com títulos e descrições únicos. Treze amostras em 360, 390 e 1366 px não tiveram transbordamento horizontal com JS desligado. Isso não comprova igualdade visual com o app. Ver testes-http.txt e testes-telas.txt.
