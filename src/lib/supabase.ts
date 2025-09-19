import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Tipos para o banco de dados
export interface User {
  id: string
  email: string
  role: 'admin' | 'merchant' | 'operator'
  merchant_id?: string
  created_at: string
  updated_at: string
}

export interface LedgerEntry {
  id: string
  merchant_id: string
  transaction_type: 'sale' | 'withdrawal' | 'fee' | 'chargeback' | 'adjustment'
  amount: number // em centavos
  currency: string
  description: string
  reference_id?: string
  metadata?: Record<string, any>
  created_at: string
  created_by: string
}

export interface Transaction {
  id: string
  merchant_id: string
  amount: number
  currency: string
  status: 'pending' | 'paid' | 'failed' | 'cancelled'
  payment_method: string
  psp_transaction_id?: string
  webhook_verified: boolean
  created_at: string
  updated_at: string
}

export interface ManualSale {
  id: string
  merchant_id: string
  amount: number
  currency: string
  description: string
  status: 'pending' | 'approved' | 'rejected'
  created_by: string
  approved_by?: string[]
  created_at: string
  updated_at: string
}

export interface Approval {
  id: string
  manual_sale_id: string
  user_id: string
  action: 'approve' | 'reject'
  comment?: string
  created_at: string
}