-- ============================================================================
-- VM Solutions — Hardened Schema for Contact Leads (Supabase / PostgreSQL)
-- Zero-Trust RLS · Strict CHECK Constraints · No Public Read/Write/Delete
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.contact_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  correo TEXT NOT NULL,
  servicio TEXT NOT NULL,
  mensaje TEXT NOT NULL,
  privacidad_aceptada BOOLEAN NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  -- Strict Length & Integrity Constraints (Last Line of Defense)
  CONSTRAINT contact_leads_nombre_len
    CHECK (char_length(btrim(nombre)) BETWEEN 2 AND 80),
  CONSTRAINT contact_leads_nombre_no_crlf
    CHECK (nombre !~ '[\r\n<>]'),

  CONSTRAINT contact_leads_correo_len
    CHECK (char_length(btrim(correo)) BETWEEN 5 AND 120),
  CONSTRAINT contact_leads_correo_format
    CHECK (correo ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  CONSTRAINT contact_leads_correo_no_crlf
    CHECK (correo !~ '[\r\n<>]'),

  CONSTRAINT contact_leads_servicio_enum
    CHECK (servicio IN ('software', 'ia', 'cloud', 'demo')),

  CONSTRAINT contact_leads_mensaje_len
    CHECK (char_length(btrim(mensaje)) BETWEEN 10 AND 1500),
  CONSTRAINT contact_leads_mensaje_no_html
    CHECK (mensaje !~ '[<>]'),

  CONSTRAINT contact_leads_privacidad_true
    CHECK (privacidad_aceptada = true),

  CONSTRAINT contact_leads_ip_hash_format
    CHECK (ip_hash ~ '^[a-f0-9]{64}$')
);

-- Enable and Force Row Level Security
ALTER TABLE public.contact_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_leads FORCE ROW LEVEL SECURITY;

-- Explicitly revoke ALL privileges from public / anon / authenticated roles.
-- Blocks SELECT, INSERT, UPDATE, DELETE completely from browser/client keys.
-- Only backend serverless functions using service_role can insert rows.
REVOKE ALL ON TABLE public.contact_leads FROM PUBLIC;
REVOKE ALL ON TABLE public.contact_leads FROM anon;
REVOKE ALL ON TABLE public.contact_leads FROM authenticated;

-- Index for internal triage & chronological queries
CREATE INDEX IF NOT EXISTS idx_contact_leads_created_at
  ON public.contact_leads (created_at DESC);

COMMENT ON TABLE public.contact_leads IS
  'Leads de contacto de VM Solutions. Acceso exclusivo vía service_role desde Cloudflare Pages Functions.';
