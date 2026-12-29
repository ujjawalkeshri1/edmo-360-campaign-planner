import type { ReactNode } from "react";
import { Check, ChevronRight, Loader2, Plus } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { statusLabels } from "@/features/rules";
import type { CampaignStatus } from "@/types/campaign";
export function StatusBadge({ status }: { status: CampaignStatus | "APPROVED" }) {
  return (
    <span className={`status-badge status-${status.toLowerCase()}`}>
      <span />
      {status === "APPROVED" ? "Approved" : statusLabels[status]}
    </span>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
export function CreateButton() {
  return (
    <Button asChild>
      <Link to="/campaigns/new">
        <Plus size={16} />
        Create campaign
      </Link>
    </Button>
  );
}
export function SelectControl({
  value,
  onChange,
  options,
  label,
  placeholder = "Select an option",
  labels = {},
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  label: string;
  placeholder?: string;
  labels?: Record<string, string>;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem value={o} key={o}>
            {labels[o] ?? o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  busy,
  confirmText = "Confirm",
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description: string;
  onConfirm: () => void;
  busy: boolean;
  confirmText?: string;
  children?: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" size={16} /> : <Check size={16} />}{" "}
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
export function CampaignLink({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Link to="/campaigns/$id" params={{ id }} className="text-link">
      {children}
      <ChevronRight size={14} />
    </Link>
  );
}
export function WorkspaceLoading() {
  return (
    <div className="workspace-loading" role="status">
      <div className="brand-mark">e</div>
      <p>Preparing your workspace…</p>
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  );
}
