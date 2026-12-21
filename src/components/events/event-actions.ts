import { toast } from "sonner";
import { buildIcs, type MployEvent } from "@/lib/events";

/** Download the event as an .ics file ("Add to calendar"). */
export const downloadEventIcs = (event: MployEvent) => {
  const blob = new Blob([buildIcs(event)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${event.slug}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

/** Copy the public event link to the clipboard, with a toast either way. */
export const copyEventLink = async (event: MployEvent) => {
  const url = `${window.location.origin}/events/${event.slug}`;
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Event link copied — share it anywhere.");
  } catch {
    toast.error(`Couldn't copy automatically. The link is ${url}`);
  }
};
