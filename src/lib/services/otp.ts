import crypto from "crypto";
import { getSessionSecret } from "../auth-core";
import { normalizePhoneUz } from "../phone";

const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_OTPS_PER_MINUTE = 3;

export function generateFiveDigitCode(): string {
  return String(crypto.randomInt(10000, 100000));
}

export function hashOtpCode(phone: string, code: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(`${phone}:${code}`)
    .digest("hex");
}

export function verifyOtpHash(phone: string, code: string, codeHash: string): boolean {
  const actual = Buffer.from(hashOtpCode(phone, code));
  const expected = Buffer.from(codeHash);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

type OtpDb = typeof import("../prisma").prisma;

async function getDefaultDb(): Promise<OtpDb> {
  const mod = await import("../prisma");
  return mod.prisma;
}

export async function createOtpChallenge(
  params: {
    phone: string;
    fullName: string;
    telegramUserId: string;
    telegramChatId: string;
    linkToken?: string | null;
  },
  dbArg?: OtpDb
): Promise<{ code: string; expiresAt: Date }> {
  const db = dbArg ?? (await getDefaultDb());
  const normalizedPhone = normalizePhoneUz(params.phone);
  if (!normalizedPhone) {
    throw new Error("Telefon raqami noto'g'ri");
  }

  const recentCount = await db.otpChallenge.count({
    where: {
      phone: normalizedPhone,
      createdAt: { gte: new Date(Date.now() - RATE_LIMIT_WINDOW_MS) },
    },
  });
  if (recentCount >= MAX_OTPS_PER_MINUTE) {
    throw new Error("Juda ko'p kod so'raldi. 1 daqiqadan keyin urinib ko'ring.");
  }

  const code = generateFiveDigitCode();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await db.$transaction(async (tx) => {
    await tx.otpChallenge.updateMany({
      where: { phone: normalizedPhone, consumedAt: null },
      data: { consumedAt: new Date() },
    });

    await tx.otpChallenge.create({
      data: {
        phone: normalizedPhone,
        codeHash: hashOtpCode(normalizedPhone, code),
        telegramUserId: params.telegramUserId,
        telegramChatId: params.telegramChatId,
        fullName: params.fullName.trim() || "Foydalanuvchi",
        linkToken: params.linkToken || null,
        expiresAt,
      },
    });
  });

  return { code, expiresAt };
}

export async function verifyAndConsumeOtp(
  params: {
    phone?: string;
    linkToken?: string;
    code: string;
    telegramUsername?: string | null;
  },
  dbArg?: OtpDb
): Promise<
  | {
      ok: true;
      user: {
        id: string;
        phone: string;
        fullName: string;
        language: string;
        activeShopId: string | null;
      };
    }
  | { ok: false; status: number; error: string }
> {
  const db = dbArg ?? (await getDefaultDb());
  const code = String(params.code || "").trim();
  if (!/^\d{5}$/.test(code)) {
    return {
      ok: false,
      status: 400,
      error: "Telegram bot bergan 5 xonali kodni kiriting",
    };
  }

  const normalizedPhone = params.phone ? normalizePhoneUz(params.phone) : null;
  const cleanLinkToken = params.linkToken?.trim() || null;

  if (!normalizedPhone && !cleanLinkToken) {
    return {
      ok: false,
      status: 400,
      error: "Telefon raqami yoki Telegram havolasi talab qilinadi",
    };
  }

  let challenge = cleanLinkToken
    ? await db.otpChallenge.findFirst({
        where: { consumedAt: null, linkToken: cleanLinkToken },
        orderBy: { createdAt: "desc" },
      })
    : null;

  if (!challenge && normalizedPhone) {
    challenge = await db.otpChallenge.findFirst({
      where: { consumedAt: null, phone: normalizedPhone },
      orderBy: { createdAt: "desc" },
    });
  }

  if (!challenge) {
    return {
      ok: false,
      status: 401,
      error: "Faol tasdiqlash kodi topilmadi. Botdan /start bosib yangi kod oling.",
    };
  }

  if (challenge.expiresAt < new Date()) {
    return {
      ok: false,
      status: 401,
      error: "Kod muddati tugagan (5 daqiqa). Botdan yangi kod oling.",
    };
  }

  if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
    return {
      ok: false,
      status: 429,
      error: "Noto'g'ri urinishlar soni oshdi. Botdan yangi kod oling.",
    };
  }

  if (normalizedPhone && challenge.phone !== normalizedPhone) {
    return {
      ok: false,
      status: 401,
      error: "Telefon raqami Telegram botdagi raqamga mos kelmadi.",
    };
  }

  if (!verifyOtpHash(challenge.phone, code, challenge.codeHash)) {
    const nextAttempts = challenge.attempts + 1;
    await db.otpChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null },
      data: {
        attempts: nextAttempts,
        ...(nextAttempts >= MAX_OTP_ATTEMPTS ? { consumedAt: new Date() } : {}),
      },
    });
    return {
      ok: false,
      status: 401,
      error:
        nextAttempts >= MAX_OTP_ATTEMPTS
          ? "Kod bloklandi. Botdan yangi 5 xonali kod oling."
          : `Tasdiqlash kodi noto'g'ri (qolgan urinish: ${MAX_OTP_ATTEMPTS - nextAttempts})`,
    };
  }

  const txResult = await db.$transaction(async (tx) => {
    const claimed = await tx.otpChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (claimed.count !== 1) {
      return null;
    }

    await tx.user.updateMany({
      where: {
        telegramUserId: challenge.telegramUserId,
        phone: { not: challenge.phone },
      },
      data: {
        telegramUserId: null,
        telegramChatId: null,
      },
    });

    const existing = await tx.user.findUnique({
      where: { phone: challenge.phone },
    });

    if (existing) {
      return tx.user.update({
        where: { id: existing.id },
        data: {
          telegramUserId: challenge.telegramUserId,
          telegramChatId: challenge.telegramChatId,
          ...(params.telegramUsername ? { telegramUsername: params.telegramUsername } : {}),
          ...(existing.fullName === "Foydalanuvchi" || existing.fullName === "Do'kon egasi"
            ? { fullName: challenge.fullName }
            : {}),
        },
      });
    }

    return tx.user.create({
      data: {
        phone: challenge.phone,
        fullName: challenge.fullName,
        telegramUserId: challenge.telegramUserId,
        telegramChatId: challenge.telegramChatId,
        telegramUsername: params.telegramUsername || null,
        language: "uz",
      },
    });
  });

  if (!txResult) {
    return {
      ok: false,
      status: 401,
      error: "Kod allaqachon ishlatilgan. Botdan yangi kod oling.",
    };
  }

  return {
    ok: true,
    user: {
      id: txResult.id,
      phone: txResult.phone,
      fullName: txResult.fullName,
      language: txResult.language,
      activeShopId: (txResult as { activeShopId?: string | null }).activeShopId ?? null,
    },
  };
}
