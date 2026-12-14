import { FileSystemUploadType, uploadAsync } from "expo-file-system/legacy";
import { router } from "expo-router";
import { Platform } from "react-native";
import { clearToken, getToken } from "../auth/session";
import { ENV } from "../config/env";
import { getLocale } from "../i18n";
import { apiRequest } from "./client";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type UploadPhotoResponse = {
  data: {
    slot: number;
    url: string;
    photos_count?: number;
  };
};

function parseUploadError(
  status: number,
  json: Record<string, unknown>,
): string {
  const errors = json?.errors as Record<string, string[]> | undefined;
  const firstValidation = errors
    ? Object.values(errors).flat().find(Boolean)
    : undefined;
  if (firstValidation) return firstValidation;
  if (typeof json?.message === "string" && json.message) return json.message;
  return `Upload failed (${status})`;
}

// Shared multipart uploader for /application/photos and /me/photos
async function postPhotoMultipart(
  endpoint: string,
  slot: number,
  uri: string,
): Promise<UploadPhotoResponse> {
  if (ENV.USE_MOCKS) {
    await wait(600);
    return { data: { slot, url: uri } };
  }

  const token = await getToken();
  const url = `${ENV.API_BASE_URL}/api/v1${endpoint}`;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": getLocale(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (Platform.OS !== "web") {
    const normalizedUri =
      uri.startsWith("file://") || uri.startsWith("content://")
        ? uri
        : `file://${uri}`;
    const result = await uploadAsync(url, normalizedUri, {
      httpMethod: "POST",
      uploadType: FileSystemUploadType.MULTIPART,
      fieldName: "photo",
      mimeType: "image/jpeg",
      parameters: { slot: String(slot) },
      headers,
    });

    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(result.body) as Record<string, unknown>;
    } catch {
      json = {};
    }

    if (result.status < 200 || result.status >= 300) {
      if (result.status === 401) {
        await clearToken();
        router.replace("/login");
      }
      throw new Error(parseUploadError(result.status, json));
    }

    return json as UploadPhotoResponse;
  }

  const formData = new FormData();
  formData.append("slot", String(slot));
  const blob = await fetch(uri).then((r) => r.blob());
  formData.append("photo", blob, `photo-${slot}.jpg`);

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: formData,
  });

  const json = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!response.ok) {
    if (response.status === 401) {
      await clearToken();
      router.replace("/login");
    }
    throw new Error(parseUploadError(response.status, json));
  }

  return json as UploadPhotoResponse;
}

// Contract §7: POST /application/photos (multipart: slot, photo)
export async function uploadPhoto(slot: number, uri: string): Promise<UploadPhotoResponse> {
  return postPhotoMultipart("/application/photos", slot, uri);
}

// POST /me/photos (member self-update for any status)
export async function uploadMemberPhoto(slot: number, uri: string): Promise<UploadPhotoResponse> {
  return postPhotoMultipart("/me/photos", slot, uri);
}

// Contract §7: DELETE /application/photos/{slot}
export async function deletePhoto(slot: number) {
  if (ENV.USE_MOCKS) {
    await wait(300);
    return { data: { slot } };
  }

  return apiRequest<{ data: { photos_count: number } }>(
    "DELETE",
    `/application/photos/${slot}`,
  );
}
