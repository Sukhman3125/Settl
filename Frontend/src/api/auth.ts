import { apiRequest } from "./client";
import type { User } from "../types/api";

export interface SignupPayload {
  username: string;
  email: string;
  password: string;
}

export interface VerifyOtpPayload {
  email: string;
  otp: string;
}

export interface LoginPayload {
  emailOrUsername: string;
  password: string;
}

export const authApi = {
  signup: (body: SignupPayload) =>
    apiRequest<null>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  verifyOtp: (body: VerifyOtpPayload) =>
    apiRequest<User>("/auth/verifyOtp", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: LoginPayload) =>
    apiRequest<User>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  googleLogin: (idToken: string) =>
    apiRequest<User>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken }),
    }),

  logout: () =>
    apiRequest<Record<string, never>>("/auth/logout", {
      method: "POST",
    }),

  getCurrentUser: () => apiRequest<User>("/auth/me", { method: "GET" }, true),
};
