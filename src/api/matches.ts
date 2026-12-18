import { FileSystemUploadType, uploadAsync } from "expo-file-system/legacy";
import { router } from "expo-router";
import { Platform } from "react-native";
import { clearToken, getToken } from "../auth/session";
import { ENV } from "../config/env";
import { getLocale } from "../i18n";
import { sendMatchMessageMock } from "../mocks/matches";
import type { MatchChatMessage } from "../types/matches";
import { apiRequest } from "./client";

export type ChatMediaAttachment = {
  uri: string;
  kind: "image" | "video";
  mimeType: string;
  fileName?: string;
};

export async function blockMatchPartner(matchId: number, reason?: string) {
  return apiRequest<{ data: { blocked: boolean; match_id: number } }>(
    "POST",
    `/me/matches/${matchId}/block`,
    reason?.trim() ? { reason: reason.trim() } : {},
  );
}

export async function sendMatchChatMessage(params: {
  matchId: number;
  body: string;
  media?: ChatMediaAttachment | null;
}): Promise<MatchChatMessage> {
  const { matchId, body, media } = params;
  const trimmed = body.trim();

  if (!media) {
    const res = await apiRequest<{ data: MatchChatMessage }>(
      "POST",
      `/me/matches/${matchId}/messages`,
      { body: trimmed },
    );
    return res.data;
  }

  if (ENV.USE_MOCKS) {
    return sendMatchMessageMock(matchId, trimmed, media).data;
  }

  const token = await getToken();
  const url = `${ENV.API_BASE_URL}/api/v1/me/matches/${matchId}/messages`;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": getLocale(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  if (Platform.OS !== "web") {
    const normalizedUri =
      media.uri.startsWith("file://") || media.uri.startsWith("content://")
        ? media.uri
        : `file://${media.uri}`;

    const result = await uploadAsync(url, normalizedUri, {
      httpMethod: "POST",
      uploadType: FileSystemUploadType.MULTIPART,
      fieldName: "media",
      mimeType: media.mimeType,
      ...(trimmed ? { parameters: { body: trimmed } } : {}),
      headers,
    });

    const json = JSON.parse(result.body || "{}") as {
      data?: MatchChatMessage;
      message?: string;
      errors?: Record<string, string[]>;
    };

    if (result.status < 200 || result.status >= 300 || !json.data) {
      if (result.status === 401) {
        await clearToken();
        router.replace("/login");
      }
      const firstErr = json.errors
        ? Object.values(json.errors).flat().find(Boolean)
        : undefined;
      throw new Error(firstErr || json.message || `Upload failed (${result.status})`);
    }

    return json.data;
  }

  const formData = new FormData();
  if (trimmed) formData.append("body", trimmed);
  const blob = await fetch(media.uri).then((r) => r.blob());
  const fallbackExt = media.kind === "video" ? "mp4" : "jpg";
  formData.append("media", blob, media.fileName || `chat-media.${fallbackExt}`);

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: formData,
  });

  const json = (await response.json().catch(() => ({}))) as {
    data?: MatchChatMessage;
    message?: string;
    errors?: Record<string, string[]>;
  };

  if (!response.ok || !json.data) {
    if (response.status === 401) {
      await clearToken();
      router.replace("/login");
    }
    const firstErr = json.errors
      ? Object.values(json.errors).flat().find(Boolean)
      : undefined;
    throw new Error(firstErr || json.message || `Upload failed (${response.status})`);
  }

  return json.data;
}
