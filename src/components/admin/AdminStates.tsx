import { useState, type ReactNode } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { statusBadgeVariant, statusLabel } from "@/lib/admin";

/**
 * Shared admin-console building blocks: loading / error / empty states,
 * status badges, search, pagination, and confirmation dialogs.
 * All components are module-level (stable identity) so inputs inside them
 * never remount — and lose focus — while typing.
 */

export const LoadingState = ({ label = "Loading…" }: { label?: string }) => (
  <div className="space-y-3" role="status" aria-label={label}>
    <span className="sr-only">{label}</span>
    {[0, 1, 2].map((index) => (
      <Card key={index} className="p-4" aria-hidden="true">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="mt-2 h-3 w-2/3" />
        <Skeleton className="mt-3 h-5 w-24 rounded-full" />
      </Card>
    ))}
  </div>
);

export const ErrorState = ({
  title = "Couldn't load this section",
  message,
  onRetry,
  retrying = false,
}: {
  title?: string;
  message?: string;
  onRetry: () => void;
  retrying?: boolean;
}) => (
  <Card className="border-destructive/30 p-6 text-center" role="alert">
    <AlertTriangle className="mx-auto h-6 w-6 text-destructive" aria-hidden="true" />
    <p className="mt-2 font-semibold">{title}</p>
    <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
      {message || "Something went wrong while loading. Check your connection and try again."}
    </p>
    <Button
      type="button"
      variant="outline"
      className="mt-4 gap-2"
      onClick={onRetry}
      disabled={retrying}
    >
      {retrying && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      Retry
    </Button>
  </Card>
);

export const EmptyState = ({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) => (
  <Card className="p-6 text-center">
    <p className="font-medium text-muted-foreground">{title}</p>
    {hint && <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{hint}</p>}
  </Card>
);

export const StatusBadge = ({
  status,
  label,
  className = "text-xs",
}: {
  status: string | boolean | null | undefined;
  label?: string;
  className?: string;
}) => (
  <Badge variant={statusBadgeVariant(status)} className={className}>
    {label ?? statusLabel(status)}
  </Badge>
);

export const SearchInput = ({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) => (
  <div className="relative w-full max-w-sm">
    <Label htmlFor={id} className="sr-only">
      {label}
    </Label>
    <Search
      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      aria-hidden="true"
    />
    <Input
      id={id}
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="pl-9 pr-9"
      autoComplete="off"
    />
    {value && (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2"
        aria-label="Clear search"
        onClick={() => onChange("")}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
    )}
  </div>
);

export const PaginationControls = ({
  page,
  totalPages,
  total,
  start,
  end,
  onPageChange,
  label = "List pagination",
}: {
  page: number;
  totalPages: number;
  total: number;
  start: number;
  end: number;
  onPageChange: (page: number) => void;
  label?: string;
}) => {
  if (total === 0) return null;
  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <p className="text-xs text-muted-foreground" aria-live="polite">
        Showing {start}–{end} of {total}
        {totalPages > 1 && (
          <>
            {" "}
            · Page {page} of {totalPages}
          </>
        )}
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            disabled={page <= 1}
            aria-label="Previous page"
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            disabled={page >= totalPages}
            aria-label="Next page"
            onClick={() => onPageChange(page + 1)}
          >
            Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      )}
    </nav>
  );
};

export interface ConfirmActionButtonProps {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** May return a promise; the dialog stays open (with a spinner) until it
   *  resolves, and stays open if it rejects so the admin can retry. */
  onConfirm: () => void | Promise<void>;
  destructive?: boolean;
  pending?: boolean;
  disabled?: boolean;
  /** Accessible name for the trigger (required for icon-only triggers). */
  ariaLabel?: string;
  triggerVariant?: "default" | "outline" | "ghost" | "secondary" | "destructive";
  triggerSize?: "default" | "sm" | "icon";
  triggerClassName?: string;
  /** Render only a spinner (not the children) while pending. */
  iconOnly?: boolean;
  /** Return false to veto opening (e.g. form validation failed). */
  onBeforeOpen?: () => boolean;
  /** Controlled mode: pair with `hideTrigger` for select-driven confirms. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  children?: ReactNode;
}

export const ConfirmActionButton = ({
  title,
  description,
  confirmLabel,
  onConfirm,
  destructive = false,
  pending = false,
  disabled = false,
  ariaLabel,
  triggerVariant = "outline",
  triggerSize = "sm",
  triggerClassName,
  iconOnly = false,
  onBeforeOpen,
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
  children,
}: ConfirmActionButtonProps) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const busy = pending || confirming;

  const setOpen = (next: boolean) => {
    if (busy && !next) return; // don't dismiss mid-flight
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await onConfirm();
      setConfirming(false);
      if (controlledOpen === undefined) setUncontrolledOpen(false);
      onOpenChange?.(false);
    } catch {
      // The mutation's onError toast explains the failure; keep the dialog
      // open so the admin can retry or cancel.
      setConfirming(false);
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (next && onBeforeOpen && !onBeforeOpen()) return;
        setOpen(next);
      }}
    >
      {!hideTrigger && (
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            variant={triggerVariant}
            size={triggerSize}
            className={triggerClassName}
            disabled={disabled || busy}
            aria-label={ariaLabel}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {!(busy && iconOnly) && children}
          </Button>
        </AlertDialogTrigger>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className={destructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
            onClick={(event) => {
              event.preventDefault();
              void handleConfirm();
            }}
          >
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
