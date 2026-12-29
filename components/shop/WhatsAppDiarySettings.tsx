"use client";

import { useState, useTransition } from "react";
import { requestWhatsAppCode, setWhatsAppDiaryConsent, verifyWhatsAppCode } from "@/lib/whatsapp/actions";

export function WhatsAppDiarySettings({ initialPhone, initialEnabled, member, ready }: { initialPhone: string | null; initialEnabled: boolean; member: boolean; ready: boolean }) {
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(Boolean(initialPhone));
  const [verifiedPhone, setVerifiedPhone] = useState(initialPhone);
  const [enabled, setEnabled] = useState(initialEnabled);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  function send() { start(async () => { const result = await requestWhatsAppCode(phone); setMessage(result.error ?? "Code sent. Check WhatsApp."); if (result.sent) setSent(true); }); }
  function verify() { start(async () => { const result = await verifyWhatsAppCode(code); setMessage(result.error ?? "Number verified. Reload to see the verified number, then choose whether to receive diary reminders."); if (result.verified) { setVerified(true); setVerifiedPhone(null); setEnabled(false); setSent(false); } }); }
  function toggle() { const next = !enabled; start(async () => { const result = await setWhatsAppDiaryConsent(next); setMessage(result.error ?? (next ? "WhatsApp diary reminders are on." : "WhatsApp diary reminders are off.")); if (!result.error) setEnabled(next); }); }
  return <section className="mt-6 space-y-4 rounded-2xl border border-brand-dark/10 bg-brand-surface p-5" aria-labelledby="wa-heading">
    <div><h2 id="wa-heading" className="font-semibold text-brand-dark">Diary reminders on WhatsApp</h2><p className="mt-1 text-sm leading-6 text-brand-muted">For members, using your diary reminder timings. Verify your number and opt in below. You can switch reminders off here or reply STOP to a reminder.</p></div>
    {!ready && <p className="text-sm text-brand-muted">WhatsApp verification is not available yet.</p>}
    {!member && <p className="text-sm text-brand-muted">An active membership is required to enable reminders.</p>}
    <div><label htmlFor="wa-phone" className="block text-sm font-medium text-brand-dark">WhatsApp number</label><input id="wa-phone" type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" className="mt-2 w-full rounded-xl border border-brand-dark/20 bg-brand-light px-3 py-2 text-sm" /><p className="mt-1 text-xs text-brand-muted">Use the number you can receive WhatsApp messages on.</p></div>
    <button type="button" onClick={send} disabled={pending || !ready || !member} className="rounded-full border border-brand-primary px-4 py-2 text-sm font-semibold text-brand-primary disabled:opacity-50">{verified ? "Verify a number" : "Send verification code"}</button>
    {(sent || message.includes("couldn't confirm delivery")) && <div className="flex flex-wrap items-end gap-3"><div><label htmlFor="wa-code" className="block text-sm font-medium text-brand-dark">Six-digit code</label><input id="wa-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} className="mt-2 w-36 rounded-xl border border-brand-dark/20 bg-brand-light px-3 py-2 text-sm" /></div><button type="button" onClick={verify} disabled={pending || code.length !== 6} className="rounded-full bg-brand-primary px-4 py-2 text-sm font-semibold text-brand-on-primary disabled:opacity-50">Verify</button></div>}
    {verified && <><p className="text-xs text-brand-muted">{verifiedPhone ? `Currently verified: ${verifiedPhone}` : "Your number was verified."}</p><label className="flex items-start gap-3 text-sm text-brand-dark"><input type="checkbox" checked={enabled} onChange={toggle} disabled={pending || ((!member || !ready) && !enabled)} className="mt-1" /><span>I agree to receive WhatsApp reminders about occasions saved in my GiftPing diary. This does not opt me into marketing.</span></label></>}
    {message && <p role="status" className="text-sm text-brand-dark">{message}</p>}
  </section>;
}
