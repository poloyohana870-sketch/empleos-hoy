import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '../api';
import { Company, User } from '../types';

interface AuthContextValue {
  user: User | null;
  company: Company | null;
  loading: boolean;
  authModalOpen: boolean;
  authModalMode: 'login' | 'register';
  authModalRole: 'candidate' | 'company';
  openAuthModal: (mode?: 'login' | 'register', role?: 'candidate' | 'company') => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: Record<string, any>) => Promise<User>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [authModalRole, setAuthModalRole] = useState<'candidate' | 'company'>('candidate');

  const refreshMe = async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setCompany(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ user: User; company: Company | null }>('/api/auth/me');
      setUser(data.user);
      setCompany(data.company);
    } catch {
      setToken(null);
      setUser(null);
      setCompany(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshMe();
  }, []);

  const openAuthModal = (
    mode: 'login' | 'register' = 'login',
    role: 'candidate' | 'company' = 'candidate'
  ) => {
    setAuthModalMode(mode);
    setAuthModalRole(role);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => setAuthModalOpen(false);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ token: string; user: User; company: Company | null }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    setToken(data.token);
    setUser(data.user);
    setCompany(data.company);
    setAuthModalOpen(false);
    return data.user;
  };

  const register = async (payload: Record<string, any>) => {
    const data = await apiRequest<{ token: string; user: User; company: Company | null }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    setToken(data.token);
    setUser(data.user);
    setCompany(data.company);
    setAuthModalOpen(false);
    return data.user;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setCompany(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        loading,
        authModalOpen,
        authModalMode,
        authModalRole,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
