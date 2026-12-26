import { create } from 'zustand';
import { api, getApiErrorMessage, setUnauthorizedHandler } from '../lib/api';
import { clearStoredToken, getStoredToken, setStoredToken } from '../lib/storage';
import type { User } from '../types/api';

export type OtpPurpose = 'register' | 'login' | 'admin' | 'checkout';

export interface RegisterPayload {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  phone?: string;
  verification_ticket: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isHydrated: boolean;
  isLoading: boolean;
  hydrateSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  sendOtp: (identifier: string, purpose: OtpPurpose) => Promise<{ request_id: string; expires_at: string }>;
  resendOtp: (requestId: string) => Promise<void>;
  verifyOtp: (requestId: string, otp: string) => Promise<{ verification_ticket: string; purpose: OtpPurpose }>;
  loginWithOtpTicket: (verificationTicket: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  forgotPassword: (email: string) => Promise<string>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => {
  setUnauthorizedHandler(() => {
    set({ user: null, token: null });
  });

  return {
    user: null,
    token: null,
    isHydrated: false,
    isLoading: false,

    hydrateSession: async () => {
      try {
        const storedToken = await getStoredToken();
        if (!storedToken) {
          set({ user: null, token: null, isHydrated: true });
          return;
        }
        const res = await api.get<{ success: boolean; user: User }>('/auth/me');
        set({ token: storedToken, user: res.data.user, isHydrated: true });
      } catch {
        await clearStoredToken();
        set({ user: null, token: null, isHydrated: true });
      }
    },

    login: async (email, password) => {
      set({ isLoading: true });
      try {
        const res = await api.post<{ success: boolean; token: string; user: User }>('/auth/login', {
          email: email.trim().toLowerCase(),
          password,
        });
        await setStoredToken(res.data.token);
        set({ token: res.data.token, user: res.data.user });
        return res.data.user;
      } catch (err) {
        throw new Error(getApiErrorMessage(err, 'Unable to sign in.'));
      } finally {
        set({ isLoading: false });
      }
    },

    sendOtp: async (identifier, purpose) => {
      const res = await api.post<{
        success: boolean;
        request_id: string;
        expires_at: string;
      }>('/auth/otp/send', { identifier: identifier.trim(), purpose });
      return { request_id: res.data.request_id, expires_at: res.data.expires_at };
    },

    resendOtp: async (requestId) => {
      await api.post('/auth/otp/resend', { request_id: requestId });
    },

    verifyOtp: async (requestId, otp) => {
      const res = await api.post<{
        success: boolean;
        verification_ticket: string;
        purpose: OtpPurpose;
      }>('/auth/otp/verify', { request_id: requestId, otp: otp.trim() });
      return {
        verification_ticket: res.data.verification_ticket,
        purpose: res.data.purpose,
      };
    },

    loginWithOtpTicket: async (verificationTicket) => {
      set({ isLoading: true });
      try {
        const res = await api.post<{ success: boolean; token: string; user: User }>('/auth/otp/login', {
          verification_ticket: verificationTicket,
        });
        await setStoredToken(res.data.token);
        set({ token: res.data.token, user: res.data.user });
        return res.data.user;
      } catch (err) {
        throw new Error(getApiErrorMessage(err, 'OTP sign-in failed.'));
      } finally {
        set({ isLoading: false });
      }
    },

    register: async (payload) => {
      set({ isLoading: true });
      try {
        const res = await api.post<{ success: boolean; token: string; user: User }>('/auth/register', {
          ...payload,
          email: payload.email.trim().toLowerCase(),
          first_name: payload.first_name.trim(),
          last_name: payload.last_name.trim(),
          phone: payload.phone?.trim() || undefined,
        });
        await setStoredToken(res.data.token);
        set({ token: res.data.token, user: res.data.user });
        return res.data.user;
      } catch (err) {
        throw new Error(getApiErrorMessage(err, 'Unable to create your account.'));
      } finally {
        set({ isLoading: false });
      }
    },

    forgotPassword: async (email) => {
      const res = await api.post<{ success: boolean; message: string }>('/auth/forgot-password', {
        email: email.trim().toLowerCase(),
      });
      return res.data.message;
    },

    logout: async () => {
      await clearStoredToken();
      set({ user: null, token: null });
    },
  };
});
