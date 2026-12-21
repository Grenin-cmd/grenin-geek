-- Recuperação de senha pelo painel: o administrador gera uma senha temporária (válida por 24 horas)
-- e o cliente é obrigado a criar uma senha nova no primeiro acesso.
alter table public.users
  add column if not exists must_change_password boolean not null default false,
  add column if not exists password_reset_at timestamptz;
