"use client";

import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Upload, File as FileIcon, Loader2, Info } from "lucide-react";
import { useManualPaymentConfirmation } from "@/hooks/use-ships";
import { cn } from "@/lib/utils";
import {
    COMMISSION_RECEIPT_BANKS,
    type CommissionReceiptBank,
} from "@/lib/api/ships";
import { VerificationFeedback } from "@/components/verification/verification-feedback";
import { extractVerification } from "@/components/verification/types";

interface ManualConfirmationModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    paymentId: number;
    shipId: number;
    /** Commission total due (payment.total) — pre-fills the amount. */
    amountDue?: string | number | null;
}

type FieldErrors = Partial<
    Record<"reference_id" | "amount" | "bank" | "account_suffix" | "date" | "file", string>
>;

function todayIso(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Validation for the commission receipt (contract §2); messages are i18n keys. */
const receiptSchema = z.object({
    reference_id: z.string().trim().min(1, "shipments:manual_confirmation.errors.required"),
    amount: z
        .string()
        .trim()
        .min(1, "shipments:manual_confirmation.errors.required")
        .refine(
            (v) => Number.isFinite(Number(v)) && Number(v) > 0,
            "shipments:manual_confirmation.errors.amount",
        ),
    bank: z.string().min(1, "shipments:manual_confirmation.errors.bank"),
    account_suffix: z
        .string()
        .trim()
        .refine(
            (v) => v === "" || /^\d{8}$/.test(v),
            "shipments:manual_confirmation.errors.account_suffix",
        ),
    date: z
        .string()
        .min(1, "shipments:manual_confirmation.errors.required")
        .refine(
            (v) => v <= todayIso(),
            "shipments:manual_confirmation.errors.future_date",
        ),
});

function normalizeAmount(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === "") return "";
    const n = Number(value);
    return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : "";
}

export function ManualConfirmationModal({
    open,
    onOpenChange,
    paymentId,
    shipId,
    amountDue,
}: ManualConfirmationModalProps) {
    const { t } = useTranslation(["shipments", "common", "organization"]);
    const [referenceId, setReferenceId] = useState("");
    const [referenceUrl, setReferenceUrl] = useState("");
    const [date, setDate] = useState("");
    const [note, setNote] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [amount, setAmount] = useState(() => normalizeAmount(amountDue));
    const [bank, setBank] = useState<CommissionReceiptBank | "">("");
    const [accountSuffix, setAccountSuffix] = useState("");
    const [errors, setErrors] = useState<FieldErrors>({});
    const [result, setResult] = useState<{ raw: unknown; nonce: number } | null>(null);

    const mutation = useManualPaymentConfirmation(shipId);
    const dueAmount = normalizeAmount(amountDue);

    // Pre-fill the amount with the commission total once it is known.
    useEffect(() => {
        if (open && dueAmount) setAmount((prev) => prev || dueAmount);
    }, [open, dueAmount]);

    const resetForm = () => {
        setReferenceId("");
        setReferenceUrl("");
        setDate("");
        setNote("");
        setFile(null);
        setAmount(dueAmount);
        setBank("");
        setAccountSuffix("");
        setErrors({});
        setResult(null);
    };

    const clearError = (key: keyof FieldErrors) =>
        setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));

    const handleSubmit = () => {
        const parsed = receiptSchema.safeParse({
            reference_id: referenceId,
            amount,
            bank,
            account_suffix: accountSuffix,
            date,
        });
        const found: FieldErrors = {};
        if (!parsed.success) {
            for (const issue of parsed.error.issues) {
                const key = String(issue.path[0]) as keyof FieldErrors;
                if (!found[key]) {
                    found[key] = issue.message.startsWith("shipments:")
                        ? issue.message
                        : "shipments:manual_confirmation.errors.required";
                }
            }
        }
        if (!file) found.file = "shipments:manual_confirmation.errors.file";
        setErrors(found);
        if (Object.keys(found).length > 0 || !file || !bank) return;

        const amountNumber = Number(amount);
        const suffix = accountSuffix.trim();
        const reference = referenceId.trim();
        mutation.mutate(
            {
                payment_id: paymentId,
                ship_id: shipId,
                reference_id: reference,
                reference_url: referenceUrl || undefined,
                date,
                note: note || undefined,
                reference_doc_file: file,
                amount: amountNumber,
                bank,
                account_suffix: suffix || undefined,
                declared_fields: {
                    reference_id: reference,
                    amount: amountNumber,
                    bank,
                    ...(suffix && { account_suffix: suffix }),
                    paid_on: date,
                },
            },
            {
                onSuccess: (raw) => {
                    setFile(null);
                    setResult({ raw, nonce: Date.now() });
                },
            }
        );
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
            clearError("file");
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            setFile(e.dataTransfer.files[0]);
            clearError("file");
        }
    };

    const fieldError = (key: keyof FieldErrors) =>
        errors[key] ? <p className="text-xs text-destructive">{t(errors[key]!)}</p> : null;

    const amountDiffers =
        !!dueAmount && !!amount && Number.isFinite(Number(amount)) &&
        Math.abs(Number(amount) - Number(dueAmount)) > 1;

    return (
        <Dialog
            open={open}
            onOpenChange={(v) => {
                if (!v) resetForm();
                onOpenChange(v);
            }}
        >
            <DialogContent className="max-w-sm rounded-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{t("shipments:manual_confirmation.title")}</DialogTitle>
                    <DialogDescription>
                        {result
                            ? t("shipments:manual_confirmation.submitted")
                            : t("shipments:manual_confirmation.description")}
                    </DialogDescription>
                </DialogHeader>

                {result ? (
                    <>
                        <div className="py-2">
                            <VerificationFeedback
                                subjectType="manual_payment"
                                subjectId={paymentId}
                                initial={extractVerification(result.raw)}
                                nonce={result.nonce}
                                onFixAndReupload={() => setResult(null)}
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                onClick={() => {
                                    resetForm();
                                    onOpenChange(false);
                                }}
                            >
                                {t("organization:verification.done")}
                            </Button>
                        </DialogFooter>
                    </>
                ) : (
                <>
                <div className="grid gap-4 py-2">
                    {/* Payment ID & Ship ID */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label>{t("shipments:manual_confirmation.payment_id")}</Label>
                            <Input value={paymentId} disabled />
                        </div>
                        <div className="grid gap-1.5">
                            <Label>{t("shipments:manual_confirmation.ship_id")}</Label>
                            <Input value={shipId} disabled />
                        </div>
                    </div>

                    {/* Amount */}
                    <div className="grid gap-1.5">
                        <Label htmlFor="mc-amount">
                            {t("shipments:manual_confirmation.amount")}
                            <span className="text-destructive"> *</span>
                        </Label>
                        <Input
                            id="mc-amount"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.01"
                            value={amount}
                            onChange={(e) => {
                                setAmount(e.target.value);
                                clearError("amount");
                            }}
                            aria-invalid={!!errors.amount}
                        />
                        {fieldError("amount") ?? (
                            <p
                                className={cn(
                                    "text-[11px]",
                                    amountDiffers ? "text-amber-600" : "text-muted-foreground",
                                )}
                            >
                                {amountDiffers
                                    ? t("shipments:manual_confirmation.amount_differs", {
                                          amount: dueAmount,
                                      })
                                    : t("shipments:manual_confirmation.amount_hint")}
                            </p>
                        )}
                    </div>

                    {/* Bank */}
                    <div className="grid gap-1.5">
                        <Label htmlFor="mc-bank">
                            {t("shipments:manual_confirmation.bank")}
                            <span className="text-destructive"> *</span>
                        </Label>
                        <Select
                            value={bank}
                            onValueChange={(v) => {
                                setBank(v as CommissionReceiptBank);
                                clearError("bank");
                                if (v !== "cbe") clearError("account_suffix");
                            }}
                        >
                            <SelectTrigger id="mc-bank" aria-invalid={!!errors.bank}>
                                <SelectValue
                                    placeholder={t("shipments:manual_confirmation.bank_placeholder")}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                {COMMISSION_RECEIPT_BANKS.map((b) => (
                                    <SelectItem key={b} value={b}>
                                        {t(`shipments:manual_confirmation.banks.${b}`)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {fieldError("bank")}
                    </div>

                    {/* Account suffix — CBE only */}
                    {bank === "cbe" && (
                        <div className="grid gap-1.5">
                            <Label htmlFor="mc-account-suffix">
                                {t("shipments:manual_confirmation.account_suffix")}
                            </Label>
                            <Input
                                id="mc-account-suffix"
                                inputMode="numeric"
                                maxLength={8}
                                placeholder="12345678"
                                value={accountSuffix}
                                onChange={(e) => {
                                    setAccountSuffix(e.target.value.replace(/\D/g, ""));
                                    clearError("account_suffix");
                                }}
                                aria-invalid={!!errors.account_suffix}
                            />
                            {fieldError("account_suffix") ?? (
                                <p className="text-[11px] text-muted-foreground flex items-start gap-1">
                                    <Info className="h-3 w-3 mt-0.5 shrink-0" />
                                    <span>{t("shipments:manual_confirmation.account_suffix_hint")}</span>
                                </p>
                            )}
                        </div>
                    )}

                    {/* Reference ID */}
                    <div className="grid gap-1.5">
                        <Label htmlFor="mc-reference-id">
                            {t("shipments:manual_confirmation.reference_id")}
                            <span className="text-destructive"> *</span>
                        </Label>
                        <Input
                            id="mc-reference-id"
                            placeholder={t("shipments:manual_confirmation.reference_id_placeholder")}
                            value={referenceId}
                            onChange={(e) => {
                                setReferenceId(e.target.value);
                                clearError("reference_id");
                            }}
                            aria-invalid={!!errors.reference_id}
                        />
                        {fieldError("reference_id")}
                    </div>

                    {/* Reference URL */}
                    <div className="grid gap-1.5">
                        <Label htmlFor="mc-reference-url">{t("shipments:manual_confirmation.reference_url")}</Label>
                        <Input
                            id="mc-reference-url"
                            type="url"
                            placeholder={t("shipments:manual_confirmation.reference_url_placeholder")}
                            value={referenceUrl}
                            onChange={(e) => setReferenceUrl(e.target.value)}
                        />
                    </div>

                    {/* Date */}
                    <div className="grid gap-1.5">
                        <Label htmlFor="mc-date">
                            {t("shipments:manual_confirmation.payment_date")}
                            <span className="text-destructive"> *</span>
                        </Label>
                        <Input
                            id="mc-date"
                            type="date"
                            max={todayIso()}
                            value={date}
                            onChange={(e) => {
                                setDate(e.target.value);
                                clearError("date");
                            }}
                            aria-invalid={!!errors.date}
                        />
                        {fieldError("date")}
                    </div>

                    {/* Note */}
                    <div className="grid gap-1.5">
                        <Label htmlFor="mc-note">{t("shipments:manual_confirmation.note")}</Label>
                        <textarea
                            id="mc-note"
                            className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            placeholder={t("shipments:manual_confirmation.note_placeholder")}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                        />
                    </div>

                    {/* File Upload */}
                     <div className="grid gap-1.5">
                        <Label className="flex items-center gap-1">
                            {t("shipments:manual_confirmation.reference_doc")}
                            <span className="text-destructive">*</span>
                        </Label>
                        <div
                            className={cn(
                                "border-2 border-dashed rounded-lg p-5 flex flex-col items-center justify-center cursor-pointer transition-colors",
                                !file ? "border-muted-foreground/20 hover:bg-muted/50" : "border-primary/50 bg-primary/5",
                                errors.file && "border-destructive/60"
                            )}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={handleDrop}
                            onClick={() =>
                                document.getElementById("mc-file-upload")?.click()
                            }
                        >
                            <Input
                                id="mc-file-upload"
                                type="file"
                                className="hidden"
                                onChange={handleFileChange}
                                accept=".pdf,.jpg,.jpeg,.png,.tiff"
                            />
                            {file ? (
                                <div className="flex flex-col items-center text-center">
                                    <FileIcon className="h-8 w-8 text-primary mb-2" />
                                    <span className="text-sm font-medium">{file.name}</span>
                                    <span className="text-xs text-muted-foreground">
                                        {(file.size / 1024 / 1024).toFixed(2)} MB
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="mt-2 h-6 text-xs text-destructive hover:text-destructive"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setFile(null);
                                        }}
                                    >
                                        {t("shipments:manual_confirmation.remove")}
                                    </Button>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center text-center text-muted-foreground">
                                    <Upload className="h-8 w-8 mb-2" />
                                    <span className="text-sm">
                                        {t("shipments:manual_confirmation.upload_text")}
                                    </span>
                                    <span className="text-xs mt-1">
                                        {t("shipments:manual_confirmation.upload_hint")}
                                    </span>
                                </div>
                            )}
                        </div>
                        {fieldError("file")}
                    </div>
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                     <Button
                        variant="outline"
                        onClick={() => {
                            resetForm();
                            onOpenChange(false);
                        }}
                        disabled={mutation.isPending}
                    >
                        {t("common:buttons.cancel")}
                    </Button>
                    <Button
                        onClick={handleSubmit}
                        disabled={mutation.isPending || !file}
                        className={cn(!file && "opacity-50 cursor-not-allowed")}
                    >
                         {mutation.isPending && (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        {t("shipments:manual_confirmation.submit_button")}
                    </Button>
                </DialogFooter>
                </>
                )}
            </DialogContent>
        </Dialog>
    );
}
