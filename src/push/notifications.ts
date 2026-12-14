import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { router, useRootNavigationState } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { apiRequest } from "../api/client";
import { getToken, onBeforeTokenCleared, onTokenSaved } from "../auth/session";
import { clearDeviceId, loadDeviceId, saveDeviceId } from "./deviceStore";

// Contract §11: a push carries only `type` and an id. Never personal data.
// This decides what happens when a push arrives while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

type DeviceResponse = { data: { id: number } };

// Contract rule 4: after login and permission granted -> POST /me/devices
export async function registerForPush() {
  try {
    // Emulators and simulators cannot receive push
    if (!Device.isDevice) return;

    // Android needs a channel (and Android 13+ asks permission after that)
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "TOGOLOVE",
        importance: AndroidImportance.DEFAULT,
        lightColor: "#4A0E21",
      });
    }

    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) return;

    // The EAS project id exists only after `eas init` (next steps).
    // Until then (Expo Go, no build) we silently do nothing.
    const projectId =
      Constants.easConfig?.projectId ??
      Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) return;

    const pushToken = (await Notifications.getExpoPushTokenAsync({ projectId }))
      .data;

    const res = await apiRequest<DeviceResponse>("POST", "/me/devices", {
      platform: Platform.OS === "ios" ? "ios" : "android",
      push_token: pushToken,
      app_version: Constants.expoConfig?.version ?? "1.0.0",
      device_name: Device.modelName ?? undefined,
    });
    await saveDeviceId(res.data.id);
  } catch (e) {
    // Push must never break the app
    console.log("PUSH REGISTER ERROR", e);
  }
}

// Contract rule 4: on logout -> DELETE /me/devices/{id}
export async function unregisterPush() {
  try {
    const id = await loadDeviceId();
    if (!id) return;
    await apiRequest("DELETE", `/me/devices/${id}`);
    await clearDeviceId();
  } catch (e) {
    console.log("PUSH UNREGISTER ERROR", e);
  }
}

// Set up once, when this file is loaded
onTokenSaved(registerForPush);
onBeforeTokenCleared(unregisterPush);

// What to open when the user taps a notification (types: contract §11)
function openFromPush(data: Record<string, unknown>) {
  const type = String(data.type ?? "");
  if (type === "match_awaiting_consent" || type === "match_both_accepted") {
    const id = Number(data.match_id);
    if (id) {
      router.push({ pathname: "/matches/[id]", params: { id: String(id) } });
    } else {
      router.push("/matches");
    }
  } else if (
    type === "application_approved" ||
    type === "application_rejected" ||
    type === "payment_confirmed"
  ) {
    router.push("/status");
  }
}

// Call once in the root layout
export function usePushSetup() {
  const nav = useRootNavigationState();
  const response = Notifications.useLastNotificationResponse();

  // Already logged in when the app starts (auto-login): register this phone
  useEffect(() => {
    getToken().then((token) => {
      if (token) registerForPush();
    });
  }, []);

  // The user tapped a notification (app closed, in background, or open)
  useEffect(() => {
    if (!nav?.key || !response) return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
      return;
    }
    const data = response.notification.request.content.data as Record<
      string,
      unknown
    >;
    // small delay: let the Welcome screen finish its own redirect first
    const timer = setTimeout(() => openFromPush(data), 800);
    return () => clearTimeout(timer);
  }, [nav?.key, response]);
}
