import { z } from "zod";
import "./ContactForm.css";
import { zodResolver } from "@hookform/resolvers/zod";
import { FieldErrors, SubmitHandler, useForm } from "react-hook-form";
import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { InputField } from "../Components/InputField";
import { TextAreaField } from "../Components";
import { sendContactMessage, type ContactResult } from "./mailService";
import { useTurnstile } from "./useTurnstile";

const siteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() ?? "";

const schema = z.object({
  name: z.string().trim().min(1, "form.nameRequired").max(100, "form.nameTooLong"),
  email: z.string().trim().min(1, "form.emailRequired").max(254, "form.emailTooLong").email("form.emailInvalid"),
  subject: z.string().trim().min(1, "form.subjectRequired").max(160, "form.subjectTooLong"),
  message: z.string().trim().min(1, "form.messageRequired").max(4000, "form.messageTooLong"),
});

type FormValues = z.infer<typeof schema>;

export const ContactForm = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === "en" ? "en" : "es";
  const { containerRef, status: verification, takeToken, resetWidget } = useTurnstile(siteKey, locale);
  const {
    control,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors, isValid, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues: { name: "", email: "", subject: "", message: "" },
  });
  const [result, setResult] = useState<ContactResult | null>(null);
  const requestInProgress = useRef(false);

  const onSubmit: SubmitHandler<FormValues> = async (data) => {
    if (requestInProgress.current) return;
    const turnstileToken = takeToken();
    if (!turnstileToken) return;

    requestInProgress.current = true;
    setResult(null);
    try {
      const outcome = await sendContactMessage({ ...data, locale, turnstileToken });
      if (outcome.status === "success") reset();
      setResult(outcome);
    } finally {
      resetWidget();
      requestInProgress.current = false;
    }
  };

  const onInvalid = (fieldErrors: FieldErrors<FormValues>) => {
    const firstError = Object.keys(fieldErrors)[0] as keyof FormValues | undefined;
    if (firstError) setFocus(firstError);
  };

  const verificationMessage = !siteKey ? "unavailable"
    : verification === "expired" ? "verificationExpired"
    : verification === "failed" ? "verificationFailed"
    : null;

  return (
    <div className="contact-form-wrap">
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate aria-busy={isSubmitting}>
        <fieldset className="contact-fields" disabled={isSubmitting}>
          <InputField
            name="name"
            control={control}
            label={t("form.name")}
            placeholder={t("form.namePlaceholder")}
            autoComplete="name"
            errorMessage={errors.name?.message && t(errors.name.message)}
          />
          <InputField
            name="email"
            control={control}
            label={t("form.email")}
            type="email"
            placeholder={t("form.emailPlaceholder")}
            autoComplete="email"
            errorMessage={errors.email?.message && t(errors.email.message)}
          />
          <InputField
            name="subject"
            control={control}
            label={t("form.subject")}
            placeholder={t("form.subjectPlaceholder")}
            errorMessage={errors.subject?.message && t(errors.subject.message)}
          />
          <TextAreaField
            name="message"
            control={control}
            label={t("form.message")}
            placeholder={t("form.messagePlaceholder")}
            rows={6}
            errorMessage={errors.message?.message && t(errors.message.message)}
          />
        </fieldset>
        {siteKey && <div ref={containerRef} />}
        <button
          className="contact-submit button button-primary"
          type="submit"
          disabled={!isValid || verification !== "ready" || isSubmitting}
        >
          <span>{t(isSubmitting ? "form.sending" : "form.send")}</span>
          <span aria-hidden="true">{isSubmitting ? "·" : "↗"}</span>
        </button>
        <div className="form-status" aria-live="polite" aria-atomic="true">
          {verificationMessage && <p className="form-status-error">{t(`form.${verificationMessage}`)}</p>}
          {result && (
            <p className={result.status === "success" ? "form-status-success" : "form-status-error"}>
              {result.status === "success"
                ? t("form.success", { reference: result.reference })
                : t(`form.${result.status}`)}
            </p>
          )}
        </div>
      </form>
    </div>
  );
};
