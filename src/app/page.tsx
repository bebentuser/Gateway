"use client";

import React from 'react';
import { AuthProvider, useAuth } from '@/components/auth/auth-provider';
import { LoginForm } from '@/components/auth/login-form';
import { DashboardHeader } from '@/components/dashboard/dashboard-header';
import { BalanceCard } from '@/components/dashboard/balance-card';
import { RecentTransactions } from '@/components/dashboard/recent-transactions';
import { Toaster } from '@/components/ui/sonner';

function DashboardContent() {
  const { user, userProfile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Carregando...</div>
      </div>
    );
  }

  if (!user || !userProfile) {
    return <LoginForm />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DashboardHeader />
      
      <main className="container mx-auto px-6 py-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <div className="lg:col-span-1">
            <BalanceCard />
          </div>
          
          <div className="lg:col-span-2">
            <RecentTransactions />
          </div>
        </div>
        
        {userProfile.role === 'admin' && (
          <div className="mt-8">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-medium text-blue-900 mb-2">Painel Administrativo</h3>
              <p className="text-blue-700 text-sm">
                Como administrador, você tem acesso completo ao sistema. 
                Funcionalidades administrativas serão implementadas nas próximas etapas.
              </p>
            </div>
          </div>
        )}
        
        {userProfile.role === 'operator' && (
          <div className="mt-8">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h3 className="font-medium text-green-900 mb-2">Painel do Operador</h3>
              <p className="text-green-700 text-sm">
                Como operador, você pode criar vendas manuais e aprovar transações. 
                Funcionalidades específicas serão implementadas nas próximas etapas.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function Home() {
  return (
    <AuthProvider>
      <DashboardContent />
      <Toaster />
    </AuthProvider>
  );
}