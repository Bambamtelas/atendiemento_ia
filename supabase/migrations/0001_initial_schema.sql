-- ============================================================================
-- SaaS Atendimento Automático Humanizado com IA pelo WhatsApp
-- Initial Schema + RLS + Triggers + Seed Platform Settings
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. TENANTS
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT NOT NULL,
  category TEXT,
  description TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  instagram TEXT,
  website TEXT,
  payment_methods TEXT,
  commercial_info TEXT,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,

  -- Commercial & Trial Control
  trial_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  trial_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '12 hours'),
  trial_extended_at TIMESTAMPTZ,
  account_status TEXT NOT NULL DEFAULT 'trial' CHECK (account_status IN ('trial', 'active', 'expired', 'blocked', 'suspended', 'deleted')),
  activation_status TEXT NOT NULL DEFAULT 'pending' CHECK (activation_status IN ('pending', 'active', 'suspended', 'revoked')),
  activated_at TIMESTAMPTZ,
  activation_type TEXT CHECK (activation_type IN ('mercadopago', 'manual')),
  payment_status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK (payment_status IN ('awaiting_payment', 'approved', 'pending', 'rejected', 'cancelled', 'expired')),
  payment_id TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- 2. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  whatsapp TEXT,
  role TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'master_admin')),
  accepted_terms_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. TENANT SETTINGS
CREATE TABLE IF NOT EXISTS public.tenant_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  is_24_hours BOOLEAN NOT NULL DEFAULT FALSE,
  timezone TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
  auto_reply_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. BUSINESS HOURS
CREATE TABLE IF NOT EXISTS public.business_hours (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday .. 6=Saturday
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  periods JSONB NOT NULL DEFAULT '[{"open":"09:00","close":"18:00"}]'::jsonb,
  special_date DATE,
  is_holiday BOOLEAN NOT NULL DEFAULT FALSE,
  label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. AI AGENTS
CREATE TABLE IF NOT EXISTS public.ai_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  agent_name TEXT NOT NULL DEFAULT 'Atendente Virtual',
  personality TEXT NOT NULL DEFAULT 'Educada, acolhedora e prestativa',
  tone TEXT NOT NULL DEFAULT 'Natural e humanizado',
  formality TEXT NOT NULL DEFAULT 'Equilibrada',
  objective TEXT NOT NULL DEFAULT 'Atender clientes, tirar dúvidas e encaminhar solicitações',
  info_to_collect TEXT,
  rules TEXT,
  restrictions TEXT,
  handoff_situations TEXT DEFAULT 'Quando o cliente pedir para falar com um humano, houver reclamação ou exigir autorização.',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. AI PROMPTS
CREATE TABLE IF NOT EXISTS public.ai_prompts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.ai_agents(id) ON DELETE CASCADE,
  custom_prompt TEXT NOT NULL DEFAULT '',
  version INT NOT NULL DEFAULT 1,
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. WHATSAPP INSTANCES
CREATE TABLE IF NOT EXISTS public.whatsapp_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  instance_name TEXT NOT NULL UNIQUE,
  instance_token TEXT,
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK (status IN ('disconnected', 'connecting', 'connected', 'error')),
  qr_code TEXT,
  phone_number TEXT,
  last_connected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. WHATSAPP WEBHOOKS
CREATE TABLE IF NOT EXISTS public.whatsapp_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  external_message_id TEXT,
  payload JSONB NOT NULL,
  processed BOOLEAN NOT NULL DEFAULT FALSE,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_webhooks_dedup
  ON public.whatsapp_webhooks (tenant_id, external_message_id)
  WHERE external_message_id IS NOT NULL;

-- 9. CONTACTS
CREATE TABLE IF NOT EXISTS public.contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  name TEXT,
  notes TEXT,
  last_interaction_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, phone)
);

-- 10. CONVERSATIONS
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'ai_active' CHECK (status IN ('ai_active', 'waiting_human', 'human_active', 'closed')),
  ai_paused BOOLEAN NOT NULL DEFAULT FALSE,
  internal_notes TEXT,
  last_message_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. MESSAGES
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('client', 'ai', 'human', 'system')),
  content TEXT NOT NULL,
  external_id TEXT,
  response_time_ms INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON public.messages (conversation_id, created_at);

-- 12. SERVICES
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10, 2),
  duration_minutes INT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10, 2),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. KNOWLEDGE BASE
CREATE TABLE IF NOT EXISTS public.knowledge_base (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'faq' CHECK (category IN ('faq', 'policy', 'commercial', 'document', 'other')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. HUMAN HANDOFFS
CREATE TABLE IF NOT EXISTS public.human_handoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'resolved')),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. SUBSCRIPTIONS
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_name TEXT NOT NULL DEFAULT 'Ativação Única',
  billing_model TEXT NOT NULL DEFAULT 'one_time',
  amount NUMERIC(10, 2) NOT NULL DEFAULT 69.90,
  status TEXT NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'expired', 'cancelled')),
  activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. PAYMENTS
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  external_payment_id TEXT UNIQUE,
  preference_id TEXT,
  provider TEXT NOT NULL DEFAULT 'mercadopago',
  amount NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'BRL',
  status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK (status IN ('awaiting_payment', 'approved', 'pending', 'rejected', 'cancelled', 'expired')),
  raw_status TEXT,
  paid_at TIMESTAMPTZ,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. TRIAL PERIODS
CREATE TABLE IF NOT EXISTS public.trial_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  extended_by UUID REFERENCES public.profiles(id),
  extension_hours INT DEFAULT 0,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. ADMIN AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id),
  target_tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  reason TEXT,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. PLATFORM SETTINGS (Master Admin only)
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. PLATFORM INTEGRATIONS (Encrypted credentials - Master Admin only)
CREATE TABLE IF NOT EXISTS public.platform_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL UNIQUE CHECK (provider IN ('mercadopago', 'evolution_api', 'ai_provider')),
  environment TEXT NOT NULL DEFAULT 'sandbox',
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  encrypted_secrets TEXT,
  last_tested_at TIMESTAMPTZ,
  last_test_status TEXT,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. USAGE LOGS
CREATE TABLE IF NOT EXISTS public.usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  tokens_used INT DEFAULT 0,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- SEED DEFAULT PLATFORM SETTINGS
-- ============================================================================
INSERT INTO public.platform_settings (key, value) VALUES
  ('pricing', '{"activation_price": 69.90, "billing_model": "one_time", "offer_title": "Ativação do Sistema", "offer_description": "Acesso definitivo ao atendimento automático humanizado com IA no WhatsApp.", "payment_message": "Realize o pagamento único para liberar todas as funcionalidades do seu painel e do seu agente de IA.", "benefits": ["Atendimento automático 24h no WhatsApp", "Agente de IA humanizado e personalizado", "Conexão exclusiva do seu WhatsApp", "Central de conversas com transferência para humano", "Base de conhecimento e catálogo de serviços"]}'::jsonb),
  ('trial', '{"default_hours": 12, "allow_new_trials": true, "expiration_message": "Seu período de 12 horas grátis terminou. Para continuar utilizando o atendimento automático com IA, realize a ativação do seu acesso."}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.platform_integrations (provider, environment, is_enabled, config) VALUES
  ('mercadopago', 'sandbox', false, '{"public_key": "", "webhook_url": ""}'::jsonb),
  ('evolution_api', 'production', false, '{"base_url": ""}'::jsonb),
  ('ai_provider', 'production', false, '{"provider": "openai", "default_model": "gpt-4o-mini", "max_tokens": 600, "temperature": 0.7}'::jsonb)
ON CONFLICT (provider) DO NOTHING;

-- ============================================================================
-- HELPER FUNCTIONS & ROW LEVEL SECURITY (RLS)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_master_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'master_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
$$;

ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_base ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.human_handoffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trial_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: users read/update own profile; master_admin reads all
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_master_admin());
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Tenants: users read/update own tenant (commercial fields protected via API/triggers); master_admin all
CREATE POLICY "tenants_select_own_or_admin" ON public.tenants
  FOR SELECT USING (id = public.current_tenant_id() OR public.is_master_admin());
CREATE POLICY "tenants_update_own" ON public.tenants
  FOR UPDATE USING (id = public.current_tenant_id() OR public.is_master_admin());

-- Generic tenant isolation policies for tenant-scoped tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'tenant_settings', 'business_hours', 'ai_agents', 'ai_prompts',
    'whatsapp_instances', 'contacts', 'conversations', 'messages',
    'services', 'products', 'knowledge_base', 'human_handoffs',
    'subscriptions', 'payments', 'trial_periods', 'usage_logs'
  ]
  LOOP
    EXECUTE format('
      CREATE POLICY "%I_tenant_isolation_select" ON public.%I
        FOR SELECT USING (tenant_id = public.current_tenant_id() OR public.is_master_admin());
      CREATE POLICY "%I_tenant_isolation_insert" ON public.%I
        FOR INSERT WITH CHECK (tenant_id = public.current_tenant_id() OR public.is_master_admin());
      CREATE POLICY "%I_tenant_isolation_update" ON public.%I
        FOR UPDATE USING (tenant_id = public.current_tenant_id() OR public.is_master_admin());
      CREATE POLICY "%I_tenant_isolation_delete" ON public.%I
        FOR DELETE USING (tenant_id = public.current_tenant_id() OR public.is_master_admin());
    ', tbl, tbl, tbl, tbl, tbl, tbl, tbl, tbl);
  END LOOP;
END $$;

-- Master-only tables
CREATE POLICY "admin_audit_logs_master_only" ON public.admin_audit_logs
  FOR ALL USING (public.is_master_admin());

CREATE POLICY "platform_settings_read_all_write_master" ON public.platform_settings
  FOR SELECT USING (auth.role() = 'authenticated' OR public.is_master_admin());
CREATE POLICY "platform_settings_write_master" ON public.platform_settings
  FOR ALL USING (public.is_master_admin());

CREATE POLICY "platform_integrations_master_only" ON public.platform_integrations
  FOR ALL USING (public.is_master_admin());

CREATE POLICY "whatsapp_webhooks_master_only" ON public.whatsapp_webhooks
  FOR ALL USING (public.is_master_admin());
