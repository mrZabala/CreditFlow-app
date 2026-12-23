import type { ReactNode } from 'react';
import { hasPermission, type SecurityPolicy } from '@/config/permissions';
import { useAuth } from '@/features/auth/AuthContext';

export interface CanProps {
  permission: SecurityPolicy;
  fallback?: ReactNode;
  children: ReactNode;
}

export function Can({ permission, fallback = null, children }: CanProps) {
  const { user } = useAuth();
  if (!hasPermission(user, permission)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
