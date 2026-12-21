import { useCallback, useState } from "react";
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
 * Academy progress, saved on this device only (localStorage). There is no
 * academy enrollment/progress table, so progress does not sync across
 * devices — the UI says so wherever progress is shown.
 */
const useAcademyProgress = () => {
  const [completed, setCompleted] = useState<string[]>(() => loadCompleted(local()));
  const [lastLesson, setLastLesson] = useState<LastLesson | null>(() => loadLastLesson(local()));

  const toggle = useCallback((key: string) => {
    setCompleted((prev) => {
      const next = toggleCompleted(prev, key);
      saveCompleted(local(), next);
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
