import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import { loginUser as loginRequest } from '../services/authService';

export interface User {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  role: string;
  company?: string;
  driverProfile?: {
    isAvailable?: boolean;
    rating?: number;
    reviewsCount?: number;
    [key: string]: any;
  };
  [key: string]: any;
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  loginWithOtp: (token: string, userData: User) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (updatedUser: User) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Rehydrate session from SecureStore on first load.
  useEffect(() => {
    async function rehydrate() {
      try {
        const storedUser = await SecureStore.getItemAsync('cargozents_user');
        const token = await SecureStore.getItemAsync('cargozents_token');
        if (storedUser && token) {
          setUser(JSON.parse(storedUser));
        }
      } catch (e) {
        console.error('Failed to rehydrate auth state', e);
      } finally {
        setLoading(false);
      }
    }
    rehydrate();
  }, []);

  const login = async (email?: string, password?: string): Promise<User> => {
    const { data } = await loginRequest({ email, password });
    await SecureStore.setItemAsync('cargozents_token', data.token);
    await SecureStore.setItemAsync('cargozents_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const loginWithOtp = async (token: string, userData: User): Promise<void> => {
    await SecureStore.setItemAsync('cargozents_token', token);
    await SecureStore.setItemAsync('cargozents_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = async (): Promise<void> => {
    await SecureStore.deleteItemAsync('cargozents_token');
    await SecureStore.deleteItemAsync('cargozents_user');
    setUser(null);
    router.replace('/(auth)/login');
  };

  const updateUser = async (updatedUser: User): Promise<void> => {
    await SecureStore.setItemAsync('cargozents_user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithOtp, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
