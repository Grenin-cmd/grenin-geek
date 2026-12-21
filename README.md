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
9. Abra **Edge Functions** e publique a função `api` com o conteúdo atualizado de `supabase/functions/api/index.ts`.
10. Nas configurações da função, desative **JWT verification** / **Verify JWT**, pois o login da loja usa CPF e senha próprios.
11. Troque `SEU_PROJECT_REF` no `index.html` pelo identificador do seu projeto.
12. Faça commit e aguarde o GitHub Pages atualizar.

O arquivo `supabase/config.toml` também registra `verify_jwt = false` para deploy feito pela CLI.

Configure o segredo `STORE_SERVICE_ROLE_KEY` na Edge Function com a chave de serviço do projeto. Nunca coloque essa chave no frontend ou no GitHub.

Opcional, mas recomendado: configure também o segredo `ALLOWED_ORIGINS` com o endereço do site (por exemplo `https://grenin-cmd.github.io`). Assim a API só aceita chamadas vindas da loja. Vários endereços podem ser separados por vírgula. Sem esse segredo, a API continua aceitando qualquer origem.

Novas contas precisam de senha com pelo menos 8 caracteres. Contas antigas com senha menor continuam entrando normalmente.

## Compra sem cadastro

Clientes sem conta podem finalizar pedidos de **retirada na loja** informando só nome e WhatsApp. Para envio, o site pede que a pessoa entre ou crie a conta, porque o endereço é necessário. Cupons de uso único por conta (como o SUSTO10) também exigem login. Para evitar reservas falsas de estoque, cada WhatsApp pode fazer até 3 pedidos sem cadastro por dia, e a loja aceita no máximo 15 pedidos sem cadastro por hora. Os pedidos ficam na tabela `orders` com `guest_name` e `guest_phone` preenchidos.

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
