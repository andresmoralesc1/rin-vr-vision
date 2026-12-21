'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';

type FormState = { name: string; email: string; message: string };

const CONTACT_EMAIL = 'hola@rin-vr-vision.com';

export function ContactForm() {
  const [form, setForm] = useState<FormState>({ name: '', email: '', message: '' });
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const update = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const copyEmail = async () => {
    try {
      await navigator.clipboard?.writeText(CONTACT_EMAIL);
    } catch {
      // Clipboard may be unavailable inside restricted iframes.
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Consulta desde rin-vr-vision — ${form.name || 'sin nombre'}`);
    const body = encodeURIComponent(
      `Nombre: ${form.name}\nEmail: ${form.email}\n\n${form.message}\n\n— Enviado desde rin-vr-vision`,
    );
    setSubmitted(true);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  };

  const fieldClass =
    'min-h-[44px] w-full rounded-md border border-white/10 bg-bg-primary px-3 py-2.5 text-base text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none focus:ring-2 focus:ring-accent-primary/30';

  return (
    <form onSubmit={submit} className="space-y-4">
      {submitted && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-accent-primary/30 bg-accent-primary/10 p-4 text-sm text-text-primary"
        >
          <p className="font-semibold">Abrimos tu cliente de correo con el mensaje listo.</p>
          <p className="mt-1 text-text-muted">
            Si no se abrió automáticamente, copia nuestro correo y envíanoslo directo.
          </p>
          <button
            type="button"
            onClick={() => void copyEmail()}
            className="mt-3 inline-flex min-h-[40px] items-center rounded-md border border-white/15 bg-bg-primary px-3 py-1.5 text-sm font-medium text-text-primary transition-colors hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
          >
            {copied ? 'Correo copiado' : `Copiar ${CONTACT_EMAIL}`}
          </button>
        </div>
      )}

      <div>
        <label htmlFor="name" className="mb-1 block text-sm font-medium">
          Nombre
        </label>
        <input
          id="name"
          type="text"
          required
          value={form.name}
          onChange={update('name')}
          placeholder="Tu nombre"
          className={fieldClass}
        />
      </div>

      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          value={form.email}
          onChange={update('email')}
          placeholder="tu@email.com"
          className={fieldClass}
        />
      </div>

      <div>
        <label htmlFor="message" className="mb-1 block text-sm font-medium">
          Mensaje
        </label>
        <textarea
          id="message"
          required
          rows={5}
          value={form.message}
          onChange={update('message')}
          placeholder="Cuéntanos en qué podemos ayudarte..."
          className={fieldClass}
        />
      </div>

      <Button type="submit" className="min-h-[44px] w-full sm:w-auto">
        Enviar mensaje
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="22" y1="2" x2="11" y2="13" />
          <polygon points="22 2 15 22 11 13 2 9 22 2" />
        </svg>
      </Button>
    </form>
  );
}