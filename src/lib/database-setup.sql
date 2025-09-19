-- Extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enum para roles de usuário
CREATE TYPE user_role AS ENUM ('admin', 'merchant', 'operator');

-- Enum para tipos de transação no ledger
CREATE TYPE transaction_type AS ENUM ('sale', 'withdrawal', 'fee', 'chargeback', 'adjustment');

-- Enum para status de transações
CREATE TYPE transaction_status AS ENUM ('pending', 'paid', 'failed', 'cancelled');

-- Enum para status de vendas manuais
CREATE TYPE manual_sale_status AS ENUM ('pending', 'approved', 'rejected');

-- Tabela de perfis de usuário
CREATE TABLE user_profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  email TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'merchant',
  merchant_id UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela do ledger (append-only, imutável)
CREATE TABLE ledger (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  merchant_id UUID NOT NULL,
  transaction_type transaction_type NOT NULL,
  amount BIGINT NOT NULL, -- em centavos
  currency TEXT NOT NULL DEFAULT 'BRL',
  description TEXT NOT NULL,
  reference_id UUID,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) NOT NULL
);

-- Tabela de transações
CREATE TABLE transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  merchant_id UUID NOT NULL,
  amount BIGINT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'BRL',
  status transaction_status NOT NULL DEFAULT 'pending',
  payment_method TEXT NOT NULL,
  psp_transaction_id TEXT,
  webhook_verified BOOLEAN DEFAULT FALSE,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de vendas manuais
CREATE TABLE manual_sales (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  merchant_id UUID NOT NULL,
  amount BIGINT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'BRL',
  description TEXT NOT NULL,
  status manual_sale_status NOT NULL DEFAULT 'pending',
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  approved_by UUID[],
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de aprovações
CREATE TABLE approvals (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  manual_sale_id UUID REFERENCES manual_sales(id) NOT NULL,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('approve', 'reject')),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de log de webhooks
CREATE TABLE webhook_logs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  psp_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  transaction_id TEXT,
  payload JSONB NOT NULL,
  processed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX idx_ledger_merchant_id ON ledger(merchant_id);
CREATE INDEX idx_ledger_created_at ON ledger(created_at);
CREATE INDEX idx_transactions_merchant_id ON transactions(merchant_id);
CREATE INDEX idx_transactions_psp_id ON transactions(psp_transaction_id);
CREATE INDEX idx_manual_sales_status ON manual_sales(status);

-- Função para calcular saldo (derivado do ledger)
CREATE OR REPLACE FUNCTION calculate_balance(p_merchant_id UUID)
RETURNS BIGINT AS $$
DECLARE
  balance BIGINT := 0;
BEGIN
  SELECT COALESCE(SUM(
    CASE 
      WHEN transaction_type IN ('sale') THEN amount
      WHEN transaction_type IN ('withdrawal', 'fee', 'chargeback') THEN -amount
      WHEN transaction_type = 'adjustment' THEN amount -- pode ser positivo ou negativo
      ELSE 0
    END
  ), 0) INTO balance
  FROM ledger 
  WHERE merchant_id = p_merchant_id;
  
  RETURN balance;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- View para saldos atuais
CREATE VIEW merchant_balances AS
SELECT 
  merchant_id,
  calculate_balance(merchant_id) as balance_cents,
  calculate_balance(merchant_id)::DECIMAL / 100 as balance_reais,
  COUNT(*) as total_transactions,
  MAX(created_at) as last_transaction
FROM ledger 
GROUP BY merchant_id;

-- Trigger para atualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_user_profiles_updated_at 
  BEFORE UPDATE ON user_profiles 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transactions_updated_at 
  BEFORE UPDATE ON transactions 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_manual_sales_updated_at 
  BEFORE UPDATE ON manual_sales 
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS (Row Level Security) Policies
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE manual_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;

-- Políticas para user_profiles
CREATE POLICY "Users can view own profile" ON user_profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Admins can view all profiles" ON user_profiles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Políticas para ledger (somente leitura para usuários normais)
CREATE POLICY "Users can view own merchant ledger" ON ledger
  FOR SELECT USING (
    merchant_id IN (
      SELECT merchant_id FROM user_profiles 
      WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can view all ledger entries" ON ledger
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Políticas para transactions
CREATE POLICY "Users can view own transactions" ON transactions
  FOR SELECT USING (
    merchant_id IN (
      SELECT merchant_id FROM user_profiles 
      WHERE id = auth.uid()
    )
  );

-- Políticas para manual_sales
CREATE POLICY "Users can view own manual sales" ON manual_sales
  FOR SELECT USING (
    merchant_id IN (
      SELECT merchant_id FROM user_profiles 
      WHERE id = auth.uid()
    ) OR 
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role IN ('admin', 'operator')
    )
  );

CREATE POLICY "Operators can create manual sales" ON manual_sales
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role IN ('admin', 'operator')
    )
  );

-- Função para inserir no ledger (única forma de alterar saldos)
CREATE OR REPLACE FUNCTION insert_ledger_entry(
  p_merchant_id UUID,
  p_transaction_type transaction_type,
  p_amount BIGINT,
  p_currency TEXT,
  p_description TEXT,
  p_reference_id UUID DEFAULT NULL,
  p_metadata JSONB DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  entry_id UUID;
BEGIN
  -- Validações de segurança
  IF p_amount = 0 THEN
    RAISE EXCEPTION 'Amount cannot be zero';
  END IF;
  
  IF p_description IS NULL OR LENGTH(TRIM(p_description)) = 0 THEN
    RAISE EXCEPTION 'Description is required';
  END IF;
  
  -- Inserir entrada no ledger
  INSERT INTO ledger (
    merchant_id, transaction_type, amount, currency, 
    description, reference_id, metadata, created_by
  ) VALUES (
    p_merchant_id, p_transaction_type, p_amount, p_currency,
    p_description, p_reference_id, p_metadata, auth.uid()
  ) RETURNING id INTO entry_id;
  
  RETURN entry_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;