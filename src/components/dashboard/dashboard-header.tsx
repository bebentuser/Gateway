"use client";

import React from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { LogOut, User, Shield, Settings } from 'lucide-react';

export function DashboardHeader() {
  const { userProfile, signOut } = useAuth();

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin':
        return 'Administrador';
      case 'merchant':
        return 'Lojista';
      case 'operator':
        return 'Operador';
      default:
        return role;
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin':
        return <Shield className="h-3 w-3" />;
      case 'operator':
        return <Settings className="h-3 w-3" />;
      default:
        return <User className="h-3 w-3" />;
    }
  };

  const getRoleVariant = (role: string) => {
    switch (role) {
      case 'admin':
        return 'destructive' as const;
      case 'operator':
        return 'secondary' as const;
      default:
        return 'default' as const;
    }
  };

  return (
    <header className="border-b bg-white">
      <div className="flex h-16 items-center justify-between px-6">
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-semibold">Gateway Financeiro</h1>
          {userProfile && (
            <Badge variant={getRoleVariant(userProfile.role)} className="flex items-center space-x-1">
              {getRoleIcon(userProfile.role)}
              <span>{getRoleLabel(userProfile.role)}</span>
            </Badge>
          )}
        </div>
        
        <div className="flex items-center space-x-4">
          {userProfile && (
            <div className="text-sm text-gray-600">
              {userProfile.email}
            </div>
          )}
          <Button variant="outline" size="sm" onClick={signOut}>
            <LogOut className="h-4 w-4 mr-2" />
            Sair
          </Button>
        </div>
      </div>
    </header>
  );
}