import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * profiles.avatar_url stores either an external URL (e.g. Google picture)
 * or a storage path inside the private application-documents bucket.
 * Paths are signed short-lived (1 hour) at display time instead of
 * persisting a long-lived signed URL in the database.
 */
export const isStoragePath = (value: string | null | undefined): value is string =>
  Boolean(value) && !/^https?:\/\//i.test(value as string);

export async function resolveAvatarUrl(
  value: string | null | undefined,
): Promise<string | undefined> {
  if (!value) return undefined;
  if (!isStoragePath(value)) return value;
  const { data, error } = await supabase.storage
    .from("application-documents")
    .createSignedUrl(value, 60 * 60);
  if (error) return undefined;
  return data?.signedUrl;
}

export function useAvatarUrl(value: string | null | undefined): string | undefined {
  const [url, setUrl] = useState<string | undefined>(
    value && !isStoragePath(value) ? value : undefined,
  );
  useEffect(() => {
    let cancelled = false;
    if (!value) {
      setUrl(undefined);
      return;
    }
    if (!isStoragePath(value)) {
      setUrl(value);
      return;
    }
    void resolveAvatarUrl(value).then((resolved) => {
      if (!cancelled) setUrl(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [value]);
  return url;
}
