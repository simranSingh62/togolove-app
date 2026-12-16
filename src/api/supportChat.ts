import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { getToken } from "../auth/session";
import { apiRequest } from "./client";

const GUEST_KEY = "togolove_support_guest_token";
let webGuestToken: string | null = null;

export type SupportChatMessage = {
  id: number;
  sender: "me" | "support";
  sender_name: string;
  body: string;
  created_at: string;
};

export type SupportChatThread = {
  thread_id: number | null;
  status: string;
  unread_count: number;
  user_name?: string | null;
  guest_token?: string | null;
  guest_name?: string | null;
  guest_email?: string | null;
  messages: SupportChatMessage[];
};

export async function getGuestSupportToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return window.localStorage.getItem(GUEST_KEY) ?? webGuestToken;
    } catch {
      return webGuestToken;
    }
  }
  return SecureStore.getItemAsync(GUEST_KEY);
}

async function saveGuestSupportToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    webGuestToken = token;
    try {
      window.localStorage.setItem(GUEST_KEY, token);
    } catch {
      // ignore storage quota errors
    }
    return;
  }
  await SecureStore.setItemAsync(GUEST_KEY, token);
}

export async function fetchSupportChat(peek = false): Promise<{
  isGuest: boolean;
  hasGuestToken: boolean;
  thread: SupportChatThread;
}> {
  const token = await getToken();
  if (token) {
    const qs = peek ? "?peek=1" : "";
    const res = await apiRequest<{ data: SupportChatThread }>("GET", `/support/chat${qs}`);
    return { isGuest: false, hasGuestToken: false, thread: res.data };
  }

  const guestToken = await getGuestSupportToken();
  if (!guestToken) {
    return {
      isGuest: true,
      hasGuestToken: false,
      thread: { thread_id: null, status: "open", unread_count: 0, messages: [] },
    };
  }

  const qs = `guest_token=${encodeURIComponent(guestToken)}${peek ? "&peek=1" : ""}`;
  const res = await apiRequest<{ data: SupportChatThread }>("GET", `/support/chat/guest?${qs}`);
  return { isGuest: true, hasGuestToken: true, thread: res.data };
}

export async function postSupportChatMessage(params: {
  body: string;
  name?: string;
  email?: string;
}): Promise<{ isGuest: boolean; message: SupportChatMessage; guestToken?: string }> {
  const token = await getToken();
  if (token) {
    const res = await apiRequest<{
      data: { thread_id: number; status: string; message: SupportChatMessage };
    }>("POST", "/support/chat", { body: params.body });
    return { isGuest: false, message: res.data.message };
  }

  const guestToken = await getGuestSupportToken();
  const res = await apiRequest<{
    data: {
      thread_id: number;
      guest_token: string;
      message: SupportChatMessage;
    };
  }>("POST", "/support/chat/guest", {
    guest_token: guestToken || undefined,
    name: params.name,
    email: params.email,
    body: params.body,
  });

  if (res.data.guest_token) {
    await saveGuestSupportToken(res.data.guest_token);
  }

  return {
    isGuest: true,
    message: res.data.message,
    guestToken: res.data.guest_token,
  };
}
