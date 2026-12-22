# Grenin Geek Store

## Executar localmente

1. Instale as dependências:

	```bash
	npm install
	```

2. Inicie a loja e a API:

	```bash
	npm start
	```

3. Acesse `http://localhost:3000`.

O banco usado em produção é o PostgreSQL do Supabase. Na primeira execução, o servidor cria as tabelas de clientes, produtos, pedidos, itens dos pedidos e sessões. O catálogo inicial também é inserido automaticamente.

## Persistência em produção

Para a conta funcionar em qualquer dispositivo, use o PostgreSQL e as Edge Functions do Supabase. O GitHub Pages hospeda o frontend e a Edge Function hospeda a API.

Antes de publicar, defina `PORT` conforme o serviço:

```bash
PORT=3000 npm start
```

O cadastro e login usam senha protegida com `scrypt`; o navegador guarda somente um token de sessão. Produtos e estoque são lidos do endpoint `/api/products`, enquanto pedidos usam `/api/orders`.

### Publicar no Supabase

No painel do Supabase:

1. Abra **SQL Editor**, crie uma query e execute `supabase/migrations/001_store.sql`.
2. Execute também `supabase/migrations/002_add_preorder.sql` para habilitar a marca de pré-venda.
3. Execute `supabase/migrations/003_fix_preorder_checkout.sql` e depois `supabase/migrations/004_limit_preorder_stock.sql` para garantir que a pré-venda respeite o estoque cadastrado.
4. Execute `supabase/migrations/005_add_card_condition.sql` para salvar a conservação das cartas.
5. Execute `supabase/migrations/006_add_susto10_coupon.sql` para criar as tabelas de cupons e resgates.
6. Execute `supabase/migrations/007_manage_coupons.sql` para deixar o SUSTO10 sem validade, carregar os cupons existentes e atualizar o checkout.
7. Execute `supabase/migrations/008_login_attempts_and_text_fixes.sql` para ativar o bloqueio de tentativas de login (5 senhas erradas = 15 minutos de espera) e corrigir textos dos produtos.
8. Execute `supabase/migrations/009_guest_checkout.sql` para liberar a compra sem cadastro (retirada na loja com nome e WhatsApp).
9. Execute `supabase/migrations/010_password_reset.sql` para ativar a recuperação de senha (senha temporária e troca obrigatória).
10. Execute `supabase/migrations/011_order_status_alerts_images.sql` para ativar o status dos pedidos, o "Me avise quando chegar" e a pasta de fotos `product-images` no Storage.
11. Execute `supabase/migrations/012_loyalty_content_reports.sql` para ativar o cupom de primeira compra, o programa de pontos, depoimentos, eventos, "Procuro uma carta" e o contador de visitas.
12. Abra **Edge Functions** e publique a função `api` com o conteúdo atualizado de `supabase/functions/api/index.ts`.
13. Nas configurações da função, desative **JWT verification** / **Verify JWT**, pois o login da loja usa CPF e senha próprios.
14. Troque `SEU_PROJECT_REF` no `index.html` pelo identificador do seu projeto.
15. Faça commit e aguarde o GitHub Pages atualizar.

O arquivo `supabase/config.toml` também registra `verify_jwt = false` para deploy feito pela CLI.

Configure o segredo `STORE_SERVICE_ROLE_KEY` na Edge Function com a chave de serviço do projeto. Nunca coloque essa chave no frontend ou no GitHub.

Opcional, mas recomendado: configure também o segredo `ALLOWED_ORIGINS` com o endereço do site (por exemplo `https://greningeek.com.br,https://www.greningeek.com.br`). Assim a API só aceita chamadas vindas da loja. Vários endereços podem ser separados por vírgula. Sem esse segredo, a API continua aceitando qualquer origem.

Novas contas precisam de senha com pelo menos 8 caracteres. Contas antigas com senha menor continuam entrando normalmente.

## Compra sem cadastro

Clientes sem conta podem finalizar pedidos de **retirada na loja** informando só nome e WhatsApp. Para envio, o site pede que a pessoa entre ou crie a conta, porque o endereço é necessário. Cupons de uso único por conta (como o SUSTO10) também exigem login. Para evitar reservas falsas de estoque, cada WhatsApp pode fazer até 3 pedidos sem cadastro por dia, e a loja aceita no máximo 15 pedidos sem cadastro por hora. Os pedidos ficam na tabela `orders` com `guest_name` e `guest_phone` preenchidos.

## Pedidos, avisos e fotos no painel

- **Pedidos**: primeira aba do painel. Pedidos novos ficam em destaque e o número aparece na aba (atualiza a cada minuto). Mude o status (Recebido → Separando → Pronto para retirar / Enviado → Entregue) e o cliente vê na conta dele. **Cancelado** devolve os produtos ao estoque, libera cupom de uso único e não pode ser desfeito.
- **Avisos**: clientes que clicaram em "Avise-me quando chegar" num produto esgotado. Quando o produto volta ao estoque, ele sobe para o topo com o selo "Chegou!"; clique em **Avisar no WhatsApp** e a mensagem já vai pronta com o link do produto.
- **Fotos**: no cadastro ou em "Editar dados do produto", clique em **📷 Enviar foto**. O site reduz a foto no próprio celular/computador e guarda no Storage do Supabase; depois é só clicar em Salvar.

## Vendas e relacionamento

- **Cupom de primeira compra**: `PRIMEIRACOMPRA` dá 5% e só vale no primeiro pedido de uma conta (se esse pedido for cancelado, o cupom volta a valer). Para desligar, desative o cupom na aba **Cupons e estoque**.
- **Programa de pontos**: cada R$ 1 em pedidos com status **Entregue** vira 1 ponto. Com 200 pontos o cliente troca, na própria conta, por um cupom pessoal de 10% (desconto máximo de R$ 10), válido por 90 dias. Por isso, marque os pedidos como **Entregue** no painel.
- **Você também pode gostar**: o carrinho sugere produtos em estoque (sleeves para quem compra TCG, itens da mesma categoria) e as páginas de produto mostram até 4 recomendações.
- **Procuro uma carta**: botão na página inicial. Os pedidos aparecem na aba **Avisos** do painel, com botão de WhatsApp e status (Em aberto, Encontrada, Arquivada).
- **Depoimentos**: aba **Site** do painel. Cadastre avaliações reais com a permissão do cliente; clientes com pedido entregue também podem enviar pela conta e o depoimento só aparece depois que você aprovar. A seção some da página inicial quando não há depoimentos.
- **Eventos e torneios**: aba **Site** do painel. Os próximos eventos aparecem na página inicial com botão "Quero participar" (WhatsApp) e dados de evento para o Google. Eventos passados somem sozinhos.
- **Relatório**: aba **Relatório** do painel, por mês: faturamento, pedidos, ticket médio, descontos, produtos mais vendidos, clientes que mais compraram e visitas por origem.
- **Contador de visitas**: conta uma vez por visita (sessão do navegador) e guarda só a data, a origem (Google, Instagram, Facebook, WhatsApp, direto ou outros) e o tipo de página. Nenhum dado pessoal ou IP é salvo. Para medir divulgação, use links com `?utm_source=instagram`, por exemplo.

## Recuperar senha

1. O cliente clica em **Esqueci minha senha** na tela de login, digita o CPF e manda a mensagem pronta pelo WhatsApp da loja.
2. No painel administrativo, aba **Clientes**, busque o CPF, confira com o cliente o nome e o endereço e clique em **Gerar senha temporária**.
3. Clique em **Copiar mensagem para o WhatsApp** e envie para o cliente. A senha temporária vale por 24 horas e a senha antiga para de funcionar na hora.
4. Ao entrar com a senha temporária, o cliente é obrigado a criar uma senha nova antes de comprar. As outras sessões abertas da conta são encerradas.

Qualquer cliente também pode trocar a senha em **Minha conta → Alterar senha**. A senha de uma conta de administrador não pode ser trocada pelo painel; para isso, use o SQL Editor do Supabase.

## Painel administrativo

Nenhuma conta vira administradora automaticamente. Para dar acesso ao painel, crie a conta normalmente pela loja e depois execute no **SQL Editor** do Supabase (troque pelo CPF da conta, só números):

```sql
update public.users set role = 'admin' where cpf = '00000000000';
```

Depois disso, basta entrar pela área da conta; o painel **Produtos e estoque** aparecerá dentro dela. No servidor local (`npm start`), também é possível definir a variável de ambiente `ADMIN_CPF` para promover a conta ao iniciar.

No painel é possível alterar preço e estoque, adicionar produtos, desativar produtos e editar seus dados. A aba **Cupons e estoque** permite criar cupons reutilizáveis ou de uso único, com validade opcional, consultar resgates, ativar/desativar ou remover cupons e acompanhar o valor atual do inventário. Cupons já resgatados não podem ser apagados para preservar o histórico; eles podem ser desativados.

### Configuração do Supabase

O banco Supabase começa vazio. Execute a migration SQL antes de publicar a função.

Para ter um administrador, crie a conta pela loja publicada e promova-a com o comando SQL da seção acima.
## SEO: páginas de produto e categoria

O script `scripts/gerar-paginas-seo.mjs` lê o catálogo da API e cria:

- `produto/<id>.html`: uma página por produto, com preço, estoque, botão de compra e dados estruturados (Schema.org `Product`), para aparecer nas buscas do Google e mostrar uma prévia bonita quando o link é compartilhado no WhatsApp;
- `categoria/<categoria>.html`: uma página por categoria que tem produtos;
- `sitemap.xml` e os links de categoria no rodapé do `index.html`.

A automação `.github/workflows/seo-pages.yml` roda o script a cada push na `main`, todo dia às 06:17 (horário de Brasília) e quando acionada à mão em **Actions → Atualizar páginas de produtos (SEO) → Run workflow**. Depois de cadastrar ou alterar um produto no painel, rode a automação à mão para a página aparecer na hora.

Para rodar localmente: `node scripts/gerar-paginas-seo.mjs` (ou `PRODUCTS_JSON=arquivo.json node scripts/gerar-paginas-seo.mjs` para testar com um arquivo). Se o site mudar de endereço, defina `SITE_URL` e troque também o endereço no `index.html` e no `robots.txt`.

### Depois de publicar

1. Cadastre o site no [Google Search Console](https://search.google.com/search-console), confirme a propriedade e envie o endereço do `sitemap.xml`.
2. Crie ou atualize o **Perfil da Empresa no Google** (Google Maps) com o mesmo nome, endereço, telefone e horário do site, e coloque o link do site no perfil.
3. Coloque o link do site na bio do Instagram.
