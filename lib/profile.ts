import { apiFetch } from "@/lib/api";

/**
 * Authenticated admin profile.
 * Endpoint: GET users/profile.
 */

export interface Profile {
  id: number;
  uuid: string | null;
  status: string;
  email: string;
  isVerified: boolean;
  firstName: string;
  lastName: string;
  mobile: string | null;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export const profileApi = {
  get: () => apiFetch<Profile>("users/profile"),
};
