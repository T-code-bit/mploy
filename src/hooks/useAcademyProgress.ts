import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  loadCompleted,
  loadLastLesson,
  saveCompleted,
  saveLastLesson,
  toggleCompleted,
  type KeyValueStorage,
  type LastLesson,
} from "@/lib/academy";

const local = (): KeyValueStorage | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

/**
 * Academy progress: localStorage for instant/offline use, synced to the
 * server academy_progress table when signed in (required for the
 * server-verified Premium certificate).
 */
const useAcademyProgress = () => {
  const [completed, setCompleted] = useState<string[]>(() => loadCompleted(local()));
  const [lastLesson, setLastLesson] = useState<LastLesson | null>(() => loadLastLesson(local()));

  // Merge server progress on sign-in; push local-only completions up.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase as any).from("academy_progress").select("lesson_key").eq("user_id", user.id);
      if (cancelled) return;
      const server: string[] = (data ?? []).map((r: { lesson_key: string }) => r.lesson_key);
      setCompleted((prev) => {
        const merged = Array.from(new Set([...prev, ...server]));
        saveCompleted(local(), merged);
        const missing = merged.filter((k) => !server.includes(k));
        if (missing.length) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          void (supabase as any).from("academy_progress").upsert(missing.map((lesson_key) => ({ user_id: user.id, lesson_key })));
        }
        return merged;
      });
    })();
    return () => { cancelled = true; };
  }, []);

  const toggle = useCallback((key: string) => {
    setCompleted((prev) => {
      const next = toggleCompleted(prev, key);
      saveCompleted(local(), next);
      void (async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const table = (supabase as any).from("academy_progress");
        if (next.includes(key)) await table.upsert({ user_id: user.id, lesson_key: key });
        else await table.delete().eq("user_id", user.id).eq("lesson_key", key);
      })();
      return next;
    });
  }, []);

  const recordVisit = useCallback((last: LastLesson) => {
    setLastLesson(last);
    saveLastLesson(local(), last);
  }, []);

  return { completed, toggle, lastLesson, recordVisit };
};

export default useAcademyProgress;
