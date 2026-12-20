import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthUser, validateEmail, validateIndianPhone } from '../services/auth/authService';
import {
  setAuthToken,
  apiLogin,
  apiRegister,
  apiSendOtp,
  apiVerifyOtp,
  apiGetMe,
} from '../services/api/apiClient';

interface AuthContextType {
  user: AuthUser | null;
  authToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  registerWithEmail: (name: string, email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  sendPhoneOTP: (phone: string) => Promise<{ success: boolean; formattedPhone: string; error?: string; devOtp?: string }>;
  verifyPhoneOTP: (phone: string, otp: string) => Promise<{ success: boolean; error?: string }>;
  loginAsGuest: () => void;
  logout: () => void;
  toggleBiometric: (enabled: boolean) => void;
  resetPasswordRequest: (email: string) => Promise<{ success: boolean; message: string }>;
}

const STORAGE_AUTH_KEY = 'suraksha_auth_user_v2';
const STORAGE_TOKEN_KEY = 'suraksha_auth_token_v2';

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authToken, setTokenState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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
          setTokenState(rawToken);
          setAuthToken(rawToken, parsed.id);

          // If non-guest JWT exists, verify token validity when server is reachable
          if (rawToken && parsed.authMethod !== 'GUEST') {
            try {
              const me = await apiGetMe();
              if (me?.user) {
                setUser(me.user);
                await AsyncStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(me.user));
              }
            } catch (err: any) {
              if (err?.message?.toLowerCase().includes('session') || err?.message?.toLowerCase().includes('401')) {
                setUser(null);
                setTokenState(null);
                setAuthToken(null, 'guest_user');
                await AsyncStorage.multiRemove([STORAGE_AUTH_KEY, STORAGE_TOKEN_KEY]);
              }
            }
          }
        }
      } catch {
        setUser(null);
        setTokenState(null);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const saveSession = async (newUser: AuthUser | null, token: string | null = null) => {
    setUser(newUser);
    setTokenState(token);
    setAuthToken(token, newUser ? newUser.id : 'guest_user');
    try {
      if (newUser) {
        await AsyncStorage.setItem(STORAGE_AUTH_KEY, JSON.stringify(newUser));
        if (token) {
          await AsyncStorage.setItem(STORAGE_TOKEN_KEY, token);
        } else {
          await AsyncStorage.removeItem(STORAGE_TOKEN_KEY);
        }
      } else {
        await AsyncStorage.multiRemove([STORAGE_AUTH_KEY, STORAGE_TOKEN_KEY]);
      }
    } catch { }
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
      const data = await apiLogin(email.trim().toLowerCase(), pass);
      if (data?.user && data?.token) {
        await saveSession(data.user, data.token);
        return { success: true };
      }
      return { success: false, error: 'Unexpected response from authentication server.' };
    } catch (e: any) {
      if (e?.message === 'BACKEND_NOT_CONFIGURED') {
        return {
          success: false,
          error: 'Cloud authentication is not configured in this APK build (missing EXPO_PUBLIC_API_URL). Continue in Guest Mode for full offline protection & scanning.',
        };
      }
      if (e?.message === 'BACKEND_UNREACHABLE') {
        return {
          success: false,
          error: 'Cannot reach the authentication server. Check your internet connection and retry, or continue in Guest Mode.',
        };
      }
      return { success: false, error: e?.message || 'Invalid email or password.' };
    }
  };

  const registerWithEmail = async (name: string, email: string, pass: string) => {
    if (!name.trim()) return { success: false, error: 'Please enter your full name' };
    const emailCheck = validateEmail(email);
    if (!emailCheck.isValid) return { success: false, error: emailCheck.error };
    if (!pass || pass.length < 8) return { success: false, error: 'Password must be at least 8 characters long' };

    try {
      const data = await apiRegister(name.trim(), email.trim().toLowerCase(), pass);
      if (data?.user && data?.token) {
        await saveSession(data.user, data.token);
        return { success: true };
      }
      return { success: false, error: 'Registration failed.' };
    } catch (e: any) {
      if (e?.message === 'BACKEND_NOT_CONFIGURED') {
        return {
          success: false,
          error: 'Cloud registration is not configured in this APK build (missing EXPO_PUBLIC_API_URL). Continue in Guest Mode for offline scanning.',
        };
      }
      if (e?.message === 'BACKEND_UNREACHABLE') {
        return {
          success: false,
          error: 'Cannot reach the authentication server. Check your internet connection and retry, or continue in Guest Mode.',
        };
      }
      return { success: false, error: e?.message || 'Registration failed.' };
    }
  };

  const sendPhoneOTP = async (phone: string) => {
    const phoneCheck = validateIndianPhone(phone);
    if (!phoneCheck.isValid) {
      return { success: false, formattedPhone: phone, error: phoneCheck.error };
    }

    try {
      const data = await apiSendOtp(phone);
      return {
        success: true,
        formattedPhone: data.formattedPhone || phoneCheck.formatted,
        devOtp: data.devOtp,
      };
    } catch (e: any) {
      if (e?.message === 'BACKEND_NOT_CONFIGURED') {
        return {
          success: false,
          formattedPhone: phone,
          error: 'OTP authentication is not configured in this APK build (missing EXPO_PUBLIC_API_URL). Use Guest Mode for offline scanning.',
        };
      }
      if (e?.message === 'BACKEND_UNREACHABLE') {
        return {
          success: false,
          formattedPhone: phone,
          error: 'Cannot reach the authentication server. OTP verification requires internet connectivity.',
        };
      }
      return { success: false, formattedPhone: phone, error: e?.message || 'Could not send OTP.' };
    }
  };

  const verifyPhoneOTP = async (phone: string, otp: string) => {
    if (otp.length !== 6 || !/^\d+$/.test(otp)) {
      return { success: false, error: 'Please enter the valid 6-digit OTP' };
    }

    try {
      const data = await apiVerifyOtp(phone, otp);
      if (data?.user && data?.token) {
        await saveSession(data.user, data.token);
        return { success: true };
      }
      return { success: false, error: 'OTP verification failed.' };
    } catch (e: any) {
      if (e?.message === 'BACKEND_NOT_CONFIGURED') {
        return {
          success: false,
          error: 'OTP verification is not configured in this APK build (missing EXPO_PUBLIC_API_URL).',
        };
      }
      if (e?.message === 'BACKEND_UNREACHABLE') {
        return { success: false, error: 'Cannot reach the authentication server.' };
      }
      return { success: false, error: e?.message || 'Incorrect or expired OTP.' };
    }
  };

  const loginAsGuest = () => {
    const guestUser: AuthUser = {
      id: `guest_${Date.now()}`,
      name: 'Guest User',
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
      saveSession(updated, authToken);
    }
  };

  const resetPasswordRequest = async (email: string) => {
    const emailCheck = validateEmail(email);
    if (!emailCheck.isValid) {
      return { success: false, message: emailCheck.error || 'Invalid email' };
    }
    return {
      success: false,
      message: 'Self-service email password reset requires an SMTP email service. Please contact your administrator or register a new account.',
    };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authToken,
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
