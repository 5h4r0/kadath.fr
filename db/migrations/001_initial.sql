-- Schéma de kadath.fr. Repris de Supabase, limité aux tables que le code utilise.
-- Les droits ne sont plus en base (RLS) : voir src/server/access.ts.

CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Comptes du back-office. Créés par un script, jamais depuis le site.
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  role          text NOT NULL CHECK (role IN ('admin', 'editor')),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

-- Seule l'empreinte du jeton est gardée : une fuite de la base n'ouvre aucune session.
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

CREATE TABLE rate_limits (
  key      text PRIMARY KEY,
  count    integer NOT NULL,
  reset_at timestamptz NOT NULL
);

CREATE TABLE settings (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cms_pages (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             text NOT NULL,
  title            text NOT NULL,
  resume           text,
  template         text NOT NULL DEFAULT 'default'
                     CHECK (template IN ('default', 'landing', 'contact', 'blog')),
  lang             text NOT NULL DEFAULT 'fr' CHECK (lang IN ('fr', 'en')),
  sections         jsonb NOT NULL DEFAULT '[]',
  meta_description text,
  robots           text NOT NULL DEFAULT 'index,follow'
                     CHECK (robots IN ('index,follow', 'noindex,nofollow', 'noindex,follow')),
  menu_order       integer NOT NULL DEFAULT 0,
  published        boolean NOT NULL DEFAULT false,
  published_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);
-- Une page supprimée libère son adresse.
CREATE UNIQUE INDEX cms_pages_slug_key ON cms_pages (slug) WHERE deleted_at IS NULL;

CREATE TABLE page_sections (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id     uuid NOT NULL REFERENCES cms_pages(id) ON DELETE CASCADE,
  type        text NOT NULL,
  order_index integer NOT NULL DEFAULT 0,
  content     jsonb NOT NULL DEFAULT '{}',
  is_visible  boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz
);
CREATE INDEX page_sections_page_order_idx ON page_sections (page_id, order_index);

CREATE TABLE footer_legal_links (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cms_page_id uuid NOT NULL REFERENCES cms_pages(id) ON DELETE CASCADE,
  zone        text NOT NULL CHECK (zone IN ('legal', 'nav')),
  order_index integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cms_page_id, zone)
);

CREATE TABLE clients (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name  text,
  last_name   text,
  email       text NOT NULL,
  phone       text,
  siret       text,
  address     text,
  activity    text,
  description text,
  notes       text,
  source      text CHECK (source IN ('referral', 'portfolio', 'linkedin', 'other')),
  status      text NOT NULL DEFAULT 'prospect'
                CHECK (status IN ('prospect', 'active', 'inactive', 'archived')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz
);

CREATE TABLE projects (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   uuid NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  title       text NOT NULL,
  description text,
  status      text NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft', 'active', 'on_hold', 'completed', 'cancelled')),
  start_date  date,
  end_date    date,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz
);
CREATE INDEX projects_client_id_idx ON projects (client_id);

CREATE TABLE invoices (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  number     text NOT NULL UNIQUE,
  status     text NOT NULL DEFAULT 'draft'
               CHECK (status IN ('draft', 'sent', 'partial', 'paid', 'overdue', 'cancelled')),
  amount_ht  numeric(10,2) NOT NULL,
  tva_rate   numeric(5,2) NOT NULL DEFAULT 20.00,
  issued_at  date NOT NULL,
  due_at     date,
  notes      text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX invoices_project_id_idx ON invoices (project_id);

CREATE TABLE contact_messages (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL DEFAULT '',
  name       text NOT NULL,
  email      text NOT NULL,
  subject    text NOT NULL,
  message    text NOT NULL,
  sent_at    timestamptz NOT NULL DEFAULT now(),
  read_at    timestamptz
);

CREATE TRIGGER users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER settings_updated_at BEFORE UPDATE ON settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER cms_pages_updated_at BEFORE UPDATE ON cms_pages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER page_sections_updated_at BEFORE UPDATE ON page_sections
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER clients_updated_at BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER projects_updated_at BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER invoices_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
