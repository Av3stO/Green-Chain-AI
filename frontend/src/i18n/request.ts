import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE, isSupportedLocale, Locale } from "./config";

function detectFromHeader(acceptLanguage: string | null): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const parts = acceptLanguage.split(",").map((p) => p.split(";")[0]?.trim().toLowerCase());
  for (const part of parts) {
    const base = part?.split("-")[0];
    if (isSupportedLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const fromCookie = cookieStore.get("NEXT_LOCALE")?.value;
  const locale: Locale = isSupportedLocale(fromCookie)
    ? fromCookie
    : detectFromHeader(headerStore.get("accept-language"));

  const messages = (await import(`../../messages/${locale}.json`)).default;
  return {
    locale,
    messages,
  };
});
