-- Script para popular o banco, vai rodar automaticamente na primeira subida

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('CUSTOMER', 'ADMIN');
CREATE TYPE order_status AS ENUM ('PENDING_PAYMENT', 'PAID', 'CANCELLED');
CREATE TYPE payment_status AS ENUM ('PENDING', 'APPROVED', 'EXPIRED', 'CANCELLED', 'FAILED');

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          varchar(120) NOT NULL,
  email         varchar(254) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text         NOT NULL,
  cpf           char(11)     NOT NULL UNIQUE CHECK (cpf ~ '^[0-9]{11}$'),
  phone         varchar(11)  NOT NULL CHECK (phone ~ '^[0-9]{10,11}$'),
  role          user_role    NOT NULL DEFAULT 'CUSTOMER',
  created_at    timestamptz  NOT NULL DEFAULT now(),
  updated_at    timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  id   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(60) NOT NULL UNIQUE,
  slug varchar(60) NOT NULL UNIQUE
);

CREATE TABLE products (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid         NOT NULL REFERENCES categories (id),
  name        varchar(120) NOT NULL,
  description text         NOT NULL DEFAULT '',
  price_cents integer      NOT NULL CHECK (price_cents > 0),
  active      boolean      NOT NULL DEFAULT true,
  created_at  timestamptz  NOT NULL DEFAULT now(),
  updated_at  timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ON products (category_id);

CREATE TABLE product_variants (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid        NOT NULL REFERENCES products (id),
  size       varchar(10) NOT NULL,
  color      varchar(30) NOT NULL,
  sku        varchar(40) NOT NULL UNIQUE,
  stock      integer     NOT NULL DEFAULT 0 CHECK (stock >= 0),
  UNIQUE (product_id, size, color)
);

CREATE TABLE cart_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  variant_id uuid        NOT NULL REFERENCES product_variants (id),
  quantity   integer     NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, variant_id)
);

CREATE TABLE orders (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid         NOT NULL REFERENCES users (id),
  status              order_status NOT NULL DEFAULT 'PENDING_PAYMENT',
  total_cents         integer      NOT NULL CHECK (total_cents > 0),
  shipping_zip_code   char(8)      NOT NULL CHECK (shipping_zip_code ~ '^[0-9]{8}$'),
  shipping_street     varchar(150) NOT NULL,
  shipping_number     varchar(20)  NOT NULL,
  shipping_complement varchar(80),
  shipping_district   varchar(80)  NOT NULL,
  shipping_city       varchar(80)  NOT NULL,
  shipping_state      char(2)      NOT NULL CHECK (shipping_state ~ '^[A-Z]{2}$'),
  created_at          timestamptz  NOT NULL DEFAULT now(),
  updated_at          timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ON orders (user_id, created_at DESC);

CREATE TABLE order_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         uuid    NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  variant_id       uuid    NOT NULL REFERENCES product_variants (id),
  quantity         integer NOT NULL CHECK (quantity > 0),
  unit_price_cents integer NOT NULL CHECK (unit_price_cents > 0),
  UNIQUE (order_id, variant_id)
);

CREATE TABLE payments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id          uuid           NOT NULL REFERENCES orders (id),
  status            payment_status NOT NULL DEFAULT 'PENDING',
  amount_cents      integer        NOT NULL CHECK (amount_cents > 0),
  stripe_session_id varchar(255)   UNIQUE,
  checkout_url      text,
  expires_at        timestamptz    NOT NULL,
  created_at        timestamptz    NOT NULL DEFAULT now(),
  updated_at        timestamptz    NOT NULL DEFAULT now()
);
CREATE INDEX ON payments (order_id);
-- No máximo um pagamento pendente por pedido.
CREATE UNIQUE INDEX payments_one_pending_per_order ON payments (order_id) WHERE status = 'PENDING';

-- Dados teste (mock)

INSERT INTO users (name, email, password_hash, cpf, phone, role) VALUES
  ('Admin da Loja', 'admin@loja.test',   crypt('Admin@123',   gen_salt('bf', 10)), '11144477735', '11900000001', 'ADMIN'),
  ('Cliente Teste', 'cliente@loja.test', crypt('Cliente@123', gen_salt('bf', 10)), '52998224725', '11900000002', 'CUSTOMER');

INSERT INTO categories (name, slug) VALUES
  ('Camisetas', 'camisetas'),
  ('Calças',    'calcas'),
  ('Moletons',  'moletons');

INSERT INTO products (category_id, name, description, price_cents)
SELECT c.id, p.name, p.description, p.price_cents
FROM (VALUES
  ('camisetas', 'Camiseta Básica',   'Camiseta 100% algodão',      5990),
  ('camisetas', 'Camiseta Oversized','Modelagem ampla',            8990),
  ('calcas',    'Calça Jeans Reta',  'Jeans com lavagem média',   15990),
  ('moletons',  'Moletom Canguru',   'Moletom com capuz e bolso', 19990)
) AS p (slug, name, description, price_cents)
JOIN categories c ON c.slug = p.slug;

INSERT INTO product_variants (product_id, size, color, sku, stock)
SELECT p.id, v.size, v.color, v.sku, v.stock
FROM (VALUES
  ('Camiseta Básica',    'P',  'Preto',  'CAM-BAS-PRE-P', 20),
  ('Camiseta Básica',    'M',  'Preto',  'CAM-BAS-PRE-M', 30),
  ('Camiseta Básica',    'G',  'Branco', 'CAM-BAS-BRA-G', 15),
  ('Camiseta Oversized', 'M',  'Bege',   'CAM-OVE-BEG-M', 10),
  ('Camiseta Oversized', 'G',  'Preto',  'CAM-OVE-PRE-G',  0),
  ('Calça Jeans Reta',   '40', 'Azul',   'CAL-JEA-AZU-40', 8),
  ('Calça Jeans Reta',   '42', 'Azul',   'CAL-JEA-AZU-42', 1),
  ('Moletom Canguru',    'M',  'Cinza',  'MOL-CAN-CIN-M', 12)
) AS v (product, size, color, sku, stock)
JOIN products p ON p.name = v.product;

COMMIT;
