"use client";

import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Camera, FileText, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { INCIDENT_ATTACHMENT_ACCEPT } from "../../server/claims";

export const MAX_ATTACHMENT_MB = 10;

/** Pick photos / documents before upload. Keeps the File list in the parent. */
export function FilePicker({
  files,
  onChange,
  disabled,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation("claims");
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const add = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      if (!next.some((x) => x.name === f.name && x.size === f.size)) next.push(f);
    }
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" className="gap-2" disabled={disabled} onClick={() => cameraRef.current?.click()}>
          <Camera className="h-4 w-4" />
          {t("attachments.take_photo")}
        </Button>
        <Button type="button" variant="outline" size="sm" className="gap-2" disabled={disabled} onClick={() => fileRef.current?.click()}>
          <Paperclip className="h-4 w-4" />
          {t("attachments.choose_files")}
        </Button>
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={fileRef}
          type="file"
          multiple
          accept={INCIDENT_ATTACHMENT_ACCEPT}
          className="hidden"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <p className="text-[11px] text-muted-foreground">{t("attachments.allowed_types", { mb: MAX_ATTACHMENT_MB })}</p>
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((f, i) => {
            const tooBig = f.size > MAX_ATTACHMENT_MB * 1024 * 1024;
            return (
              <li key={`${f.name}-${f.size}`} className="flex items-center gap-2 rounded-md border border-border/60 px-2 py-1.5 text-xs">
                <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate flex-1">{f.name}</span>
                <span className={tooBig ? "text-destructive" : "text-muted-foreground"}>{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="h-6 w-6"
                  disabled={disabled}
                  aria-label={t("attachments.remove")}
                  onClick={() => onChange(files.filter((_, j) => j !== i))}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
