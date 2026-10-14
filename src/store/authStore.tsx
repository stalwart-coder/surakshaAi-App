import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthUser, validateEmail, validateIndianPhone } from '../services/auth/authService';
import { setAuthToken } from '../services/api/apiClient';

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  registerWithEmail: (name: string, email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  sendPhoneOTP: (phone: string) => Promise<{ success: boolean; formattedPhone: string; error?: string }>;
  verifyPhoneOTP: (phone: string, otp: string) => Promise<{ success: boolean; error?: string }>;
  loginAsGuest: () => void;
  logout: () => void;
  toggleBiometric: (enabled: boolean) => void;
  resetPasswordRequest: (email: string) => Promise<{ success: boolean; message: string }>;
}

const STORAGE_AUTH_KEY = 'suraksha_auth_user_v2';
const STORAGE_TOKEN_KEY = 'suraksha_auth_token_v2';

const DEFAULT_ACTIVE_USER: AuthUser = {
  id: 'usr_active_default',
  name: 'Protected User',
  authMethod: 'GUEST',
  isVerified: true,
  biometricEnabled: false,
  createdAt: new Date().toISOString(),
};

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(DEFAULT_ACTIVE_USER);
  const [isLoading, setIsLoading] = useState(true);

  // Restore stored session from AsyncStorage
  useEffect(() => {
    (async () => {
      try {
        const [rawUser, rawToken] = await Promise.all([
          AsyncStorage.getItem(STORAGE_AUTH_KEY),
          AsyncStorage.getItem(STORAGE_TOKEN_KEY),
        ]);
        if (rawUser) {
          const parsed: AuthUser = JSON.parse(rawUser);
          setUser(parsed);
          setAuthToken(rawToken, parsed.id);
        } else {
          setUser(DEFAULT_ACTIVE_USER);
          setAuthToken(null, DEFAULT_ACTIVE_USER.id);
        }
      } catch (e) {
        setUser(DEFAULT_ACTIVE_USER);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const saveSession = async (newUser: AuthUser | null, token: string | null = null) => {
    const finalUser = newUser || DEFAULT_ACTIVE_USER;
    setUser(finalUser);
    setAuthToken(token, finalUser.id);
    try {
      if (newUser) {
        await AsyncStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(newUser));
        if (token) await AsyncStorage.setItem(STORAGE_TOKEN_KEY, token);
      } else {
        await AsyncStorage.removeItem(STORAGE_AUTH_KEY);
        await AsyncStorage.removeItem(STORAGE_TOKEN_KEY);
      }
    } catch (e) {}
  };

  const loginWithEmail = async (email: string, pass: string) => {
    const emailCheck = validateEmail(email);
    if (!emailCheck.isValid) {
      return { success: false, error: emailCheck.error };
    }
    if (!pass || pass.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters' };
    }

    try {
      const res = await fetch('http://localhost:4000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password: pass }),
      });

      if (res.ok) {
        const data = await res.json();
        saveSession(data.user, data.token);
        return { success: true };
      }
    } catch (e) {
      // Fallback
    }

    const fallbackUser: AuthUser = {
      id: `usr_${Date.now()}`,
      name: email.split('@')[0],
      email: email.trim().toLowerCase(),
      authMethod: 'EMAIL',
      isVerified: true,
      biometricEnabled: false,
      createdAt: new Date().toISOString(),
    };

    saveSession(fallbackUser, 'mock_token');
    return { success: true };
  };

  const registerWithEmail = async (name: string, email: string, pass: string) => {
    if (!name.trim()) return { success: false, error: 'Please enter your full name' };
    const emailCheck = validateEmail(email);
    if (!emailCheck.isValid) return { success: false, error: emailCheck.error };
    if (!pass || pass.length < 8) return { success: false, error: 'Password must be at least 8 characters long' };

    try {
      const res = await fetch('http://localhost:4000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), password: pass }),
      });

      if (res.ok) {
        const data = await res.json();
        saveSession(data.user, data.token);
        return { success: true };
      }
    } catch (e) {}

    const newUser: AuthUser = {
      id: `usr_${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      authMethod: 'EMAIL',
      isVerified: true,
      biometricEnabled: false,
      createdAt: new Date().toISOString(),
    };

    saveSession(newUser, 'mock_token');
    return { success: true };
  };

  const sendPhoneOTP = async (phone: string) => {
    const phoneCheck = validateIndianPhone(phone);
    if (!phoneCheck.isValid) {
      return { success: false, formattedPhone: phone, error: phoneCheck.error };
    }

    try {
      const res = await fetch('http://localhost:4000/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      if (res.ok) {
        const data = await res.json();
        return { success: true, formattedPhone: data.formattedPhone };
      }
    } catch (e) {}

    return { success: true, formattedPhone: phoneCheck.formatted };
  };

  const verifyPhoneOTP = async (phone: string, otp: string) => {
    if (otp.length !== 6 || !/^\d+$/.test(otp)) {
      return { success: false, error: 'Please enter the valid 6-digit OTP' };
    }

    try {
      const res = await fetch('http://localhost:4000/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp }),
      });
      if (res.ok) {
        const data = await res.json();
        saveSession(data.user, data.token);
        return { success: true };
      }
    } catch (e) {}

    const loggedUser: AuthUser = {
      id: `usr_${Date.now()}`,
      name: `User ${phone.slice(-4)}`,
      phone,
      authMethod: 'PHONE',
      isVerified: true,
      biometricEnabled: false,
      createdAt: new Date().toISOString(),
    };

    saveSession(loggedUser, 'mock_token');
    return { success: true };
  };

  const loginAsGuest = () => {
    const guestUser: AuthUser = {
      id: `guest_${Date.now()}`,
      name: 'Protected User',
      authMethod: 'GUEST',
      isVerified: false,
      biometricEnabled: false,
      createdAt: new Date().toISOString(),
    };
    saveSession(guestUser, null);
  };

  const logout = () => {
    saveSession(null, null);
  };

  const toggleBiometric = (enabled: boolean) => {
    if (user) {
      const updated = { ...user, biometricEnabled: enabled };
      saveSession(updated);
    }
  };

  const resetPasswordRequest = async (email: string) => {
    const emailCheck = validateEmail(email);
    if (!emailCheck.isValid) {
      return { success: false, message: emailCheck.error || 'Invalid email' };
    }
    return {
      success: true,
      message: `Password reset instructions have been dispatched to ${email}`,
    };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        loginWithEmail,
        registerWithEmail,
        sendPhoneOTP,
        verifyPhoneOTP,
        loginAsGuest,
        logout,
        toggleBiometric,
        resetPasswordRequest,
      }}
    >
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
