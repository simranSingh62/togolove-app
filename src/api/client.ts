import { router } from "expo-router";
import { clearToken, getToken } from "../auth/session";
import { ENV } from "../config/env";
import { getLocale } from "../i18n";
import { getMock } from "../mocks";

const BASE_PATH = "/api/v1";

export type ApiError = {
  message: string;
  code: string;
  errors?: Record<string, string[]>;
  status?: number;
};

export function asApiError(e: unknown): ApiError {
  if (e && typeof e === "object" && "code" in e) return e as ApiError;
  return {
    message:
      getLocale() === "en"
        ? "An error occurred. Please try again."
        : "Une erreur est survenue. Réessayez.",
    code: "unknown",
  };
}

export async function apiRequest<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const token = await getToken();

  if (ENV.USE_MOCKS) {
    return getMock(method, path, body, token) as T;
  }

  let response: Response;
  try {
    response = await fetch(`${ENV.API_BASE_URL}${BASE_PATH}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        // Contract rule 8: the API answers in the language the user chose
        "Accept-Language": getLocale(),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw {
      message:
        getLocale() === "en"
          ? "No internet connection. Check your network and try again."
          : "Pas de connexion internet. Vérifiez votre réseau et réessayez.",
      code: "network_error",
    } as ApiError;
  }

  const json = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = { ...json, status: response.status } as ApiError;
    // Contract rule 1: on 401 clear the token and go to Login
    // (not on the login endpoint itself: there 401 = wrong credentials)
    if (response.status === 401 && path !== "/auth/login") {
      await clearToken();
      router.replace("/login");
    }
    throw error;
  }

  return json as T;
}
