import { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import type { AxiosError } from 'axios';
import apiClient from '@/lib/apiClient';
import { useToast } from '@/hooks/use-toast';

export type UserType = 'patient' | 'doctor';

export interface User {
  id: string;
  email: string;
  name: string;
  type: UserType;
  token?: string;
  // Optional doctor profile fields
  specialization?: string;
  phone?: string;
  licenseNumber?: string;
  experience?: string;
  city?: string;
  availabilityStatus?: string;
  availableFrom?: string;
  availableTo?: string;
  doctor_info?: {
    specialization?: string;
    license_number?: string;
    experience?: number | string;
    city?: string;
    is_available?: boolean;
    available_from?: string;
    available_to?: string;
    phone?: string;
  };
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string, type: UserType) => Promise<{ success: boolean; message?: string }>;
  // Old register signature preserved for compatibility:
  // register: (email: string, password: string, name: string, type: UserType) => Promise<boolean>;
  register: (
    email: string,
    password: string,
    name: string,
    type: UserType,
    phone?: string,
    gender?: string,
    consultationRole?: string
  ) => Promise<boolean>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try {
        const u = JSON.parse(savedUser);
        if (u && !u.id) {
          const resolvedId = u.userId || u.user_id || u._id || u.id;
          if (resolvedId) {
            u.id = String(resolvedId);
          }
        }
        return u;
      } catch {
        return null;
      }
    }
    return null;
  });
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const parseJwt = (token: string) => {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));

      return jsonPayload ? JSON.parse(jsonPayload) : null;
    } catch (e) {
      console.error("JWT parse failed", e);
      return null;
    }
  };

  const extractErrorMessage = (error: unknown, defaultMessage = "An error occurred. Please try again.") => {
    const responseError = error as AxiosError;
    if (responseError.response) {
      const responseData = responseError.response.data as {
        message?: string;
        error?: string;
        errors?: string[];
      } | null;

      if (responseData) {
        if (typeof responseData.message === 'string') {
          return responseData.message;
        }
        if (typeof responseData.error === 'string') {
          return responseData.error;
        }
        if (Array.isArray(responseData.errors) && responseData.errors.length > 0) {
          return responseData.errors.join(', ');
        }
      }

      return defaultMessage;
    }

    if (responseError.request) {
      return "No response from the authentication service. Please try again.";
    }

    return responseError.message || defaultMessage;
  };

  const login = async (email: string, password: string, type: UserType): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      const cleanEmail = email.trim();
      const cleanPassword = password.trim();
      const response = await apiClient.request({
        method: 'POST',
        url: '/auth/login',
        data: { email: cleanEmail, password: cleanPassword, role: type },
      });

      if (response.data && (response.data.success || response.data.token || response.data.access_token)) {
        const token = response.data.token || response.data.access_token;
        const decoded = token ? parseJwt(token) : null;
        const rawRole = response.data.role || decoded?.role;
        const role = rawRole?.toString().toLowerCase() || '';
        const normalizedRole = role === 'patient' || role === 'doctor' ? role as UserType : undefined;

        if (normalizedRole && normalizedRole !== type) {
          setIsLoading(false);
          return {
            success: false,
            message: `You are not a ${type}. Your role is ${normalizedRole.toUpperCase()}`,
          };
        }

        if (!token) {
          setIsLoading(false);
          return {
            success: false,
            message: "Authentication failed. No token was returned from the server.",
          };
        }

        const userType = normalizedRole ?? type;
        const resolvedId = decoded?.userId || decoded?.user_id || response.data.id || response.data._id || response.data.user_id;
        const loggedInUser: User = {
          id: resolvedId ? String(resolvedId) : '',
          email: decoded?.email || response.data.email || email,
          name: decoded?.name || response.data.name || 'User',
          type: userType,
          token,
          ...response.data,
        };

        setUser(loggedInUser);
        localStorage.setItem('user', JSON.stringify(loggedInUser));
        localStorage.setItem('token', token);
        localStorage.setItem('access_token', token);
        setIsLoading(false);
        return { success: true };
      }

      const fallbackMessage = response.data?.message || response.data?.error || "Login failed. Please verify your credentials.";
      setIsLoading(false);
      return { success: false, message: String(fallbackMessage) };
    } catch (error: unknown) {
      const message = extractErrorMessage(error, "Login failed. Please check your credentials and try again.");
      setIsLoading(false);
      return { success: false, message };
    }
  };

  const register = async (
    email: string,
    password: string,
    name: string,
    type: UserType,
    phone?: string,
    gender?: string,
    consultationRole?: string
  ): Promise<boolean> => {
    setIsLoading(true);
    try {
      const cleanEmail = email.trim();
      const cleanPassword = password.trim();
      const payload: Record<string, unknown> = {
        name: name.trim(),
        email: cleanEmail,
        password: cleanPassword,
        type,
      };
      if (phone?.trim()) {
        payload.phone = phone.trim();
      }
      if (gender?.trim()) {
        payload.gender = gender.trim().toUpperCase();
      }
      if (consultationRole?.trim()) {
        payload.consultation_role = consultationRole.trim().toLowerCase();
      }


      const response = await apiClient.request({
        method: 'POST',
        url: '/patients/register',
        data: payload,
      });
      // Registration should succeed on HTTP 200 OK, even if response body does not include success flags.
      // Old success checks kept for reference:
      // if (response.data && response.data.success) {}
      // if (response.data && response.data.token) {}
      const isSuccessful = response.status >= 200 && response.status < 300;
      if (isSuccessful) {
        const token = response.data?.token || response.data?.access_token;
        if (token) {
          const decoded = parseJwt(token);
          const role = (response.data?.role || decoded?.role || type).toString().toLowerCase();
          const userType = role === 'patient' ? 'patient' : role === 'doctor' ? 'doctor' : type;
          const resolvedId = decoded?.userId || decoded?.user_id || response.data?.id || response.data?._id || response.data?.user_id;
          const registeredUser: User = {
            id: resolvedId ? String(resolvedId) : '',
            email: decoded?.email || response.data?.email || email,
            name: decoded?.name || response.data?.name || name,
            type: userType,
            token: token,
          };
          setUser(registeredUser);
          localStorage.setItem('user', JSON.stringify(registeredUser));
          localStorage.setItem('token', token);
          localStorage.setItem('access_token', token);
        }
        setIsLoading(false);
        return true;
      }
    } catch (error: unknown) {
      console.error("Registration failed:", error);
      let message = "Registration failed. Please try again.";
      const responseError = error as AxiosError;
      if (responseError.response) {
        const responseData = responseError.response.data as {
          message?: string;
          error?: string;
          errors?: string[];
        } | null;
        console.error("Registration response error data:", responseData);
        console.error("Registration response error status:", responseError.response.status);
        console.error("Registration response error headers:", responseError.response.headers);

        if (responseData) {
          if (typeof responseData.message === 'string') {
            message = responseData.message;
          } else if (typeof responseData.error === 'string') {
            message = responseData.error;
          } else if (Array.isArray(responseData.errors) && responseData.errors.length > 0) {
            message = responseData.errors.join(', ');
          }
        }
      } else if (responseError.request) {
        console.error("No response received from Registration API. Request:", responseError.request);
        message = "No response from the registration service. Please try again.";
      } else {
        console.error("Registration generic error message:", responseError.message);
        message = responseError.message || message;
      }

      toast({
        title: "Registration Error",
        description: String(message),
        variant: "destructive",
        duration: 5000,
      });
    }
    setIsLoading(false);
    return false;
  };

  const logout = async () => {
    try {
      // Backend logout should use the direct auth endpoint, not proxied /api path.
      // Old route preserved for reference:
      // await apiClient.post('/api/auth/logout');
      await apiClient.request({
        method: 'POST',
        url: '/auth/logout',
      });
    } catch (e) {
      console.error("Logout API failed", e);
    }
    setUser(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('access_token');
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};