import crypto from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const COOKIE_NAME = "kn_staff_session";
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;
const failedAttempts = new Map<string, number[]>();

function computeSessionToken(pin: string): string {
  return crypto
    .createHmac("sha256", pin)
    .update("servecore-staff-session-v1")
    .digest("hex");
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip") || "local";
}

function isLockedOut(ip: string): boolean {
  const now = Date.now();
  const list = (failedAttempts.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  failedAttempts.set(ip, list);
  return list.length >= MAX_ATTEMPTS;
}

function recordFailure(ip: string): void {
  const now = Date.now();
  const list = (failedAttempts.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  failedAttempts.set(ip, list);
}

export async function GET() {
  const configuredPin = process.env.STAFF_ACCESS_PIN?.trim();
  if (!configuredPin) {
    return NextResponse.json({ required: false, authenticated: true });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value ?? "";
  const expected = computeSessionToken(configuredPin);
  const authenticated = token.length > 0 && timingSafeEquals(token, expected);

  return NextResponse.json({ required: true, authenticated });
}

export async function POST(request: Request) {
  const configuredPin = process.env.STAFF_ACCESS_PIN?.trim();
  if (!configuredPin) {
    return NextResponse.json({ authenticated: true });
  }

  const ip = getClientIp(request);
  if (isLockedOut(ip)) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan gagal. Coba lagi dalam 10 menit." },
      { status: 429 }
    );
  }

  try {
    const body = (await request.json()) as { pin?: string };
    const submitted = typeof body.pin === "string" ? body.pin.trim() : "";

    if (!submitted || !timingSafeEquals(submitted, configuredPin)) {
      recordFailure(ip);
      return NextResponse.json(
        { error: "PIN staf tidak sesuai." },
        { status: 401 }
      );
    }

    const token = computeSessionToken(configuredPin);
    const res = NextResponse.json({ authenticated: true });
    res.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
