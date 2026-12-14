const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "";
const siteUrl = process.env.EXPO_PUBLIC_SITE_URL ?? "http://192.168.18.58:3000";

export const ENV = {
  API_BASE_URL: apiUrl,
  SITE_URL: siteUrl,
  // Mock mode: ON when explicitly enabled, or while no API URL is set yet.
  // When the backend gives the staging URL, set EXPO_PUBLIC_API_URL and
  // EXPO_PUBLIC_USE_MOCKS=false.
  USE_MOCKS: process.env.EXPO_PUBLIC_USE_MOCKS === "true" || apiUrl === "",
};
