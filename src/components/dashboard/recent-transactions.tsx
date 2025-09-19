"use client";

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth/auth-provider';
import type { LedgerEntry } from '@/lib/supabase';
import { ArrowUpRight, ArrowDownRight, Clock } from 'lucide-react';

export function RecentTransactions() {
  const [transactions, setTransactions] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const { userProfile } = useAuth();

  useEffect(() => {
    if (userProfile?.merchant_id) {
      fetchTransactions();
    }
  }, [userProfile]);

  const fetchTransactions = async () => {
    if (!userProfile?.merchant_id) return;

    try {
      const { data, error } = await supabase
        .from('ledger')
        .select('*')
        .eq('merchant_id', userProfile.merchant_id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) {
        console.error('Error fetching transactions:', error);
      } else {
        setTransactions(data || []);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(Math.abs(cents) / 100);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getTransactionTypeLabel = (type: string) => {
    switch (type) {
      case 'sale':
        return 'Venda';
      case 'withdrawal':
        return 'Saque';
      case 'fee':
        return 'Taxa';
      case 'chargeback':
        return 'Chargeback';
      case 'adjustment':
        return 'Ajuste';
      default:
        return type;
    }
  };

  const getTransactionIcon = (type: string, amount: number) => {
    const isCredit = type === 'sale' || (type === 'adjustment' && amount > 0);
    return isCredit ? (
      <ArrowUpRight className="h-4 w-4 text-green-600" />
    ) : (
      <ArrowDownRight className="h-4 w-4 text-red-600" />
    );
  };

  const getTransactionVariant = (type: string, amount: number) => {
    const isCredit = type === 'sale' || (type === 'adjustment' && amount > 0);
    return isCredit ? 'default' : 'secondary';
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Clock className="h-5 w-5" />
            <span>Transações Recentes</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">Carregando...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Clock className="h-5 w-5" />
          <span>Transações Recentes</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {transactions.length === 0 ? (
          <div className="text-center py-4 text-muted-foreground">
            
            Nenhuma transação encontrada
          </div>
        ) : (
          <div className="space-y-3">
            {transactions.map((transaction) => {
              const isCredit = transaction.transaction_type === 'sale' || 
                              (transaction.transaction_type === 'adjustment' && transaction.amount > 0);
              
              return (
                <div key={transaction.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    {getTransactionIcon(transaction.transaction_type, transaction.amount)}
                    <div>
                      <div className="font-medium">
                        {transaction.description}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {formatDate(transaction.created_at)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-medium ${isCredit ? 'text-green-600' : 'text-red-600'}`}>
                      {isCredit ? '+' : '-'}{formatCurrency(transaction.amount)}
                    </div>
                    <Badge variant={getTransactionVariant(transaction.transaction_type, transaction.amount)} className="text-xs">
                      {getTransactionTypeLabel(transaction.transaction_type)}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}