-- Compra sem cadastro: pedidos de retirada na loja só com nome e WhatsApp.

alter table public.orders alter column user_id drop not null;
alter table public.orders
  add column if not exists guest_name text,
  add column if not exists guest_phone text;
alter table public.orders drop constraint if exists orders_customer_check;
alter table public.orders
  add constraint orders_customer_check
  check (user_id is not null or (guest_name is not null and guest_phone is not null and delivery = 'pickup'));
create index if not exists orders_guest_phone_time_idx on public.orders (guest_phone, created_at) where user_id is null;

-- A função passa a aceitar pedidos sem conta (p_user_id nulo + nome e WhatsApp).
drop function if exists public.create_store_order(bigint, text, jsonb, text);

create function public.create_store_order(
  p_user_id bigint,
  p_delivery text,
  p_items jsonb,
  p_coupon_code text default null,
  p_guest_name text default null,
  p_guest_phone text default null
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  new_order_id bigint;
  item jsonb;
  product_row public.products%rowtype;
  coupon_row public.coupons%rowtype;
  quantity integer;
  order_total numeric(10, 2) := 0;
  discount_amount numeric(10, 2) := 0;
  normalized_coupon_code text := nullif(upper(trim(p_coupon_code)), '');
  v_guest_name text := nullif(trim(p_guest_name), '');
  v_guest_phone text := nullif(regexp_replace(coalesce(p_guest_phone, ''), '\D', '', 'g'), '');
begin
  if p_delivery not in ('pickup', 'shipping') then
    raise exception 'Forma de recebimento inválida';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Seu carrinho está vazio.';
  end if;

  if p_user_id is null then
    if v_guest_name is null or length(v_guest_name) < 3 or length(v_guest_name) > 80 then
      raise exception 'Informe seu nome.';
    end if;
    if v_guest_phone is null or length(v_guest_phone) not between 10 and 13 then
      raise exception 'Informe um WhatsApp válido com DDD.';
    end if;
    if p_delivery <> 'pickup' then
      raise exception 'Para envio, entre ou crie sua conta para informarmos o endereço.';
    end if;
    -- Proteção contra reservas falsas de estoque.
    if (select count(*) from public.orders where orders.user_id is null and orders.guest_phone = v_guest_phone and created_at > now() - interval '1 day') >= 3 then
      raise exception 'Você já fez 3 pedidos sem cadastro hoje. Fale com a gente pelo WhatsApp.';
    end if;
    if (select count(*) from public.orders where orders.user_id is null and orders.created_at > now() - interval '1 hour') >= 15 then
      raise exception 'Muitos pedidos sem cadastro agora. Tente em alguns minutos ou fale com a gente pelo WhatsApp.';
    end if;
  end if;

  if normalized_coupon_code is not null then
    select * into coupon_row
    from public.coupons
    where code = normalized_coupon_code
    for update;

    if not found or not coupon_row.active then
      raise exception 'Cupom inválido ou desativado.';
    end if;
    if coupon_row.starts_at > now() or (coupon_row.expires_at is not null and coupon_row.expires_at <= now()) then
      raise exception 'Este cupom expirou ou ainda não está disponível.';
    end if;
    if coupon_row.single_use and p_user_id is null then
      raise exception 'Este cupom é de uso único por conta. Entre ou crie sua conta para usá-lo.';
    end if;
    if coupon_row.single_use and exists (
      select 1 from public.coupon_redemptions
      where coupon_code = normalized_coupon_code and user_id = p_user_id
    ) then
      raise exception 'Este cupom já foi utilizado nesta conta.';
    end if;
  end if;

  for item in select * from jsonb_array_elements(p_items) loop
    quantity := (item->>'quantity')::integer;
    select * into product_row
    from public.products
    where id = item->>'id' and active = true
    for update;
    if not found or quantity < 1 or quantity > product_row.stock then
      raise exception 'Produto sem estoque ou quantidade inválida';
    end if;
    order_total := order_total + product_row.price * quantity;
  end loop;

  if normalized_coupon_code is not null then
    discount_amount := round(order_total * coupon_row.percent_off, 2);
  end if;

  insert into public.orders (user_id, delivery, total, coupon_code, discount_amount, guest_name, guest_phone)
  values (
    p_user_id, p_delivery, order_total - discount_amount, normalized_coupon_code, discount_amount,
    case when p_user_id is null then v_guest_name end,
    case when p_user_id is null then v_guest_phone end
  )
  returning id into new_order_id;

  for item in select * from jsonb_array_elements(p_items) loop
    quantity := (item->>'quantity')::integer;
    select * into product_row from public.products where id = item->>'id' for update;
    insert into public.order_items (order_id, product_id, product_name, quantity, unit_price)
      values (new_order_id, product_row.id, product_row.name, quantity, product_row.price);
    update public.products set stock = stock - quantity where id = product_row.id;
  end loop;

  if normalized_coupon_code is not null and coupon_row.single_use then
    insert into public.coupon_redemptions (coupon_code, user_id, order_id)
    values (normalized_coupon_code, p_user_id, new_order_id);
  end if;

  return new_order_id;
end;
$$;

-- Só a API da loja (chave de serviço) pode criar pedidos; ninguém chama a função direto.
revoke execute on function public.create_store_order(bigint, text, jsonb, text, text, text) from public, anon, authenticated;
grant execute on function public.create_store_order(bigint, text, jsonb, text, text, text) to service_role;
