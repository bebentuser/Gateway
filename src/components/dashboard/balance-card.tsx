"use client";

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth/auth-provider';
import { DollarSign, TrendingUp, TrendingDown } from 'lucide-react';

interface BalanceData {
  balance_cents: number;
  balance_reais: number;
  total_transactions: number;
  last_transaction: string;
}

export function BalanceCard() {
  const [balance, setBalance] = useState<BalanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const { userProfile } = useAuth();

  useEffect(() => {
    if (userProfile?.merchant_id) {
      fetchBalance();
    }
  }, [userProfile]);

  const fetchBalance = async () => {
    if (!userProfile?.merchant_id) return;

    try {
      const { data, error } = await supabase
        .from('merchant_balances')
        .select('*')
        .eq('merchant_id', userProfile.merchant_id)
        .single();

      if (error) {
        console.error('Error fetching balance:', error);
      } else {
        setBalance(data);
      }
    } catch (error) {
      console.error('Error fetching balance:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (cents: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(cents / 100);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Saldo Atual</CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">Carregando...</div>
        </CardContent>
      </Card>
    );
  }

  if (!balance) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Saldo Atual</CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">R$ 0,00</div>
          <p className="text-xs text-muted-foreground">
            Nenhuma transação encontrada
          </p>
        </CardContent>
      </Card>
    );
  }

  const isPositive = balance.balance_cents >= 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Saldo Atual</CardTitle>
        <div className="flex items-center space-x-2">
          {isPositive ? (
            <TrendingUp className="h-4 w-4 text-green-600" />
          ) : (
            <TrendingDown className="h-4 w-4 text-red-600" />
          )}
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </div>
      </CardHeader>
      <CardContent>
        <div className={`text-2xl font-bold ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
          {formatCurrency(balance.balance_cents)}
        </div>
        <div className="flex items-center justify-between mt-2">
          <p className="text-xs text-muted-foreground">
            {balance.total_transactions} transações
          </p>
          <Badge variant={isPositive ? 'default' : 'destructive'}>
            {isPositive ? 'Positivo' : 'Negativo'}
          </Badge>
        </div>
        {balance.last_transaction && (
          <p className="text-xs text-muted-foreground mt-1">
            Última transação: {formatDate(balance.last_transaction)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}