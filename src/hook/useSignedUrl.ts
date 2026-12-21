"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import httpService from "@/helper/services/httpService";
import { ENDPOINTS } from "@/modules/general/endpoints";

const SIGNED_URL_STALE_MS = 4 * 60 * 1000; // 4 minutes (backend signed URLs expire in 5 minutes)

/** Returns true when a URL is local or inline and does not need S3 signing. */
function isDirectUrl(value: string): boolean {
  return (
    value.startsWith("blob:") ||
    value.startsWith("data:") ||
    value.startsWith("/")
  );
}

/** Extracts the S3 object key from a full S3 URL or raw key. */
export function extractUploadKey(urlOrKey: string): string {
  const clean = urlOrKey.split("?")[0].trim();
  if (!clean) return "";
  if (clean.startsWith("http://") || clean.startsWith("https://")) {
    return clean.split("/").pop() || clean;
  }
  return clean;
}

function extractUrlFromResponse(raw: unknown): string | null {
  if (typeof raw === "string" && raw.startsWith("http")) return raw;
  if (!raw || typeof raw !== "object") return null;

  const obj = raw as Record<string, unknown>;
  for (const field of ["data", "url", "signedUrl"]) {
    const val = obj[field];
    if (typeof val === "string" && val.startsWith("http")) return val;
    if (val && typeof val === "object") {
      const nested = val as Record<string, unknown>;
      if (typeof nested.url === "string" && nested.url.startsWith("http")) {
        return nested.url;
      }
      if (
        typeof nested.signedUrl === "string" &&
        nested.signedUrl.startsWith("http")
      ) {
        return nested.signedUrl;
      }
    }
  }
  return null;
}

/** Fetches a signed S3 URL for a given key or S3 URL. */
export async function fetchSignedUrl(urlOrKey: string): Promise<string> {
  if (!urlOrKey) return "";
  if (isDirectUrl(urlOrKey)) return urlOrKey;

  const clean = urlOrKey.split("?")[0].trim();
  const shortKey = extractUploadKey(clean);
  let fullKey = shortKey;

  if (clean.startsWith("http://") || clean.startsWith("https://")) {
    try {
      fullKey = decodeURIComponent(
        new URL(clean).pathname.replace(/^\/+/, "")
      );
    } catch {
      fullKey = shortKey;
    }
  }

  const candidates = Array.from(
    new Set([shortKey, fullKey].filter((k) => Boolean(k)))
  );

  for (const key of candidates) {
    try {
      const response = await httpService.get(
        ENDPOINTS.fileUploads.get_signed_url(key)
      );
      const resolved = extractUrlFromResponse(response?.data);
      if (resolved) return resolved;
    } catch {
      // Try next key candidate
    }
  }

  return urlOrKey;
}

/**
 * Reusable hook to resolve a single image or file URL via GET /upload/signed-url/{key}.
 */
export function useSignedUrl(urlOrKey?: string | null) {
  const enabled = Boolean(urlOrKey && !isDirectUrl(urlOrKey));

  const query = useQuery({
    queryKey: ["signed-url", urlOrKey],
    queryFn: () => fetchSignedUrl(urlOrKey as string),
    enabled,
    staleTime: SIGNED_URL_STALE_MS,
    retry: 1,
  });

  return {
    url: enabled ? query.data ?? "" : urlOrKey ?? "",
    isLoading: enabled ? query.isLoading : false,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Reusable hook to resolve multiple image or file URLs in parallel via GET /upload/signed-url/{key}.
 */
export function useSignedUrls(urlsOrKeys: string[] = []) {
  const queries = useQueries({
    queries: urlsOrKeys.map((item) => {
      const needsSigning = Boolean(item && !isDirectUrl(item));
      return {
        queryKey: ["signed-url", item],
        queryFn: () => fetchSignedUrl(item),
        enabled: needsSigning,
        staleTime: SIGNED_URL_STALE_MS,
        retry: 1,
      };
    }),
  });

  const urls = urlsOrKeys.map((item, idx) => {
    if (!item || isDirectUrl(item)) return item;
    return queries[idx]?.data ?? (queries[idx]?.isLoading ? "" : item);
  });

  return {
    urls,
    isLoading: queries.some((q) => q.isLoading),
  };
}
