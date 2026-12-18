import { statusDataFor, submitMock } from "./application";
import { configMock } from "./config";
import {
  blockMatchMock,
  exchangeMatchPhoneMock,
  getMatchMessagesMock,
  getMatchMock,
  listMatchesMock,
  respondMock,
  sendMatchMessageMock,
} from "./matches";

// Demo accounts (mock mode only): the part before "@" sets the status.
// draft@test.com, pending@test.com, approved@test.com,
// payment_pending@test.com, active@test.com, rejected@test.com,
// suspended@test.com. Anything else = draft.
// Password "wrongpass" = wrong credentials (401).
// Register with taken@test.com = email already used (422).

const KNOWN = [
  "draft",
  "pending",
  "approved",
  "payment_pending",
  "active",
  "rejected",
  "suspended",
];

type PaymentOutcome = "pending" | "paid" | "failed" | "cancelled";

const TOKEN_PREFIX = "mock-token-";

let mockEmail = "demo@togolove.com";
let mockStatus = "draft";
let mockPaymentOutcome: PaymentOutcome = "pending";
let restored = false;

// DEMO ONLY: simulates the payment provider webhook on the server.
// The real app never does this: only the backend decides.
export function setMockPaymentOutcome(outcome: PaymentOutcome) {
  mockPaymentOutcome = outcome;

  if (outcome === "paid") mockStatus = "active";

  if (outcome === "failed" || outcome === "cancelled") {
    mockStatus = "approved";
  }
}

function statusFromEmail(email: string) {
  const name = email.split("@")[0].toLowerCase();
  return KNOWN.includes(name) ? name : "draft";
}

// When the app is reopened, the mock "server" forgets everything.
// The saved token contains the e-mail, so we can rebuild the demo account.
function restoreFromToken(token?: string | null) {
  if (restored || !token || !token.startsWith(TOKEN_PREFIX)) return;

  restored = true;
  mockEmail = token.slice(TOKEN_PREFIX.length);
  mockStatus = statusFromEmail(mockEmail);
}

function authPayload() {
  return {
    token: `${TOKEN_PREFIX}${mockEmail}`,
    user: {
      id: 12,
      email: mockEmail,
      role: "member",
      status: mockStatus,
      locale: "fr",
    },
  };
}

function apiError(
  status: number,
  code: string,
  message: string,
  errors?: Record<string, string[]>,
) {
  return {
    status,
    code,
    message,
    ...(errors ? { errors } : {}),
  };
}

export function getMock(
  method: string,
  path: string,
  body?: unknown,
  token?: string | null,
) {
  restoreFromToken(token);

  const b = (body ?? {}) as Record<string, unknown>;
  const key = `${method} ${path}`;

  // GET /payments/{id}
  if (method === "GET" && path.startsWith("/payments/")) {
    return {
      data: {
        payment_id: 7,
        amount: 20000,
        currency: "XOF",
        status: mockPaymentOutcome,
        ...(mockPaymentOutcome === "paid"
          ? { paid_at: "2026-12-01T11:00:00Z" }
          : {}),
      },
    };
  }

  // Matches
  if (method === "GET" && path === "/me/matches") {
    return listMatchesMock();
  }

  const detail = /^\/me\/matches\/(\d+)$/.exec(path);

  if (method === "GET" && detail) {
    return getMatchMock(Number(detail[1]));
  }

  const respond = /^\/matches\/(\d+)\/respond$/.exec(path);

  if (method === "POST" && respond) {
    return respondMock(Number(respond[1]), String(b.decision));
  }

  const chatMatch = /^\/me\/matches\/(\d+)\/messages$/.exec(path);
  if (method === "GET" && chatMatch) {
    return getMatchMessagesMock(Number(chatMatch[1]));
  }
  if (method === "POST" && chatMatch) {
    return sendMatchMessageMock(Number(chatMatch[1]), String(b.body ?? ""));
  }

  const phoneMatch = /^\/me\/matches\/(\d+)\/exchange-phone$/.exec(path);
  if (method === "POST" && phoneMatch) {
    return exchangeMatchPhoneMock(Number(phoneMatch[1]));
  }

  const blockMatch = /^\/me\/matches\/(\d+)\/block$/.exec(path);
  if (method === "POST" && blockMatch) {
    return blockMatchMock(Number(blockMatch[1]));
  }

  // DELETE /me/devices/{id} (push)
  if (method === "DELETE" && /^\/me\/devices\/\d+$/.test(path)) {
    return {
      data: {
        message: "device_removed",
      },
    };
  }

  switch (key) {
    case "GET /config":
      return configMock;

    case "POST /auth/register": {
      const email = String(b.email ?? "")
        .trim()
        .toLowerCase();

      if (email === "taken@test.com") {
        throw apiError(422, "validation_error", "Données invalides.", {
          email: ["Cette adresse e-mail est déjà utilisée."],
        });
      }

      restored = true;
      mockEmail = email;
      mockStatus = "draft";

      return {
        data: authPayload(),
      };
    }

    case "POST /auth/login": {
      const email = String(b.email ?? "")
        .trim()
        .toLowerCase();

      const password = String(b.password ?? "");

      if (password === "wrongpass") {
        throw apiError(401, "unauthenticated", "Identifiants incorrects.");
      }

      restored = true;
      mockEmail = email;
      mockStatus = statusFromEmail(email);

      return {
        data: authPayload(),
      };
    }

    case "POST /auth/logout":
      return {
        data: {
          message: "logged_out",
        },
      };

    case "POST /auth/forgot-password":
      return { data: { message: "otp_sent" } };

    case "POST /auth/verify-reset-otp": {
      if (String(b.otp ?? "").trim() === "000000") {
        throw apiError(422, "validation_error", "Invalid OTP", {
          otp: ["Invalid or expired code."],
        });
      }
      return { data: { valid: true } };
    }

    case "POST /auth/reset-password":
      return { data: { message: "password_reset" } };

    case "GET /auth/me": {
      const s = statusDataFor(mockStatus);

      return {
        data: {
          id: 12,
          email: mockEmail,
          role: "member",
          status: mockStatus,
          locale: "fr",
          rejection_reason: s.rejection_reason,
          can_pay: s.can_pay,
        },
      };
    }

    case "POST /application/submit":
      mockStatus = "pending";
      return submitMock;

    case "GET /application/status":
      return {
        data: statusDataFor(mockStatus),
      };

    case "POST /payments/initiate": {
      mockStatus = "payment_pending";
      mockPaymentOutcome = "pending";

      return {
        data: {
          payment_id: 7,
          amount: 20000,
          currency: "XOF",
          status: "pending",
          checkout_url: "https://provider.example/checkout/abc123",
        },
      };
    }

    // Contract §9: account endpoints
    case "PUT /me/locale":
      return {
        data: {
          locale: String(b.locale ?? "fr"),
        },
      };

    case "POST /me/delete-request": {
      // demo: the password "wrongpass" is rejected
      if (String(b.password ?? "") === "wrongpass") {
        throw apiError(422, "validation_error", "Données invalides.", {
          password: ["Mot de passe incorrect."],
        });
      }

      return {
        data: {
          message: "deletion_requested",
        },
      };
    }

    // Register push notification device
    case "POST /me/devices":
      return {
        data: {
          id: 5,
        },
      };

    // Contract §11: "Report a problem"
    case "POST /support/report":
      return {
        data: {
          id: 4,
          status: "open",
        },
      };

    default:
      throw new Error(`No mock yet for ${key}`);
  }
}
