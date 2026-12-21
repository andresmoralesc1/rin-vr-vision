import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton';

const NAV = [
  { href: '/', label: 'Inicio' },
  { href: '/nosotros', label: 'Nosotros' },
  { href: '/contacto', label: 'Contacto' },
];

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-bg-primary">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-10 md:grid-cols-4">
          {/* Brand */}
          <div className="md:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2 rounded-md text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary">
              <Logo size={26} className="text-text-primary" />
              <span className="font-bold">Rin VR Vision</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm text-text-muted">
              Prueba diseños y acabados de rines en realidad aumentada desde tu navegador. Sin
              descargas, sin registros.
            </p>
            <div className="mt-4">
              <PWAInstallButton compact />
            </div>
          </div>

          {/* Nav */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-text-primary">Sitio</h3>
            <ul className="space-y-2">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="rounded-md text-sm text-text-muted transition-colors hover:text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-text-primary">Contacto</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="mailto:hola@rin-vr-vision.com"
                  className="text-text-muted transition-colors hover:text-text-primary focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent-primary"
                >
                  hola@rin-vr-vision.com
                </a>
              </li>
              <li>
                <Link
                  href="/contacto"
                  className="text-text-muted transition-colors hover:text-text-primary focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent-primary"
                >
                  Enviar mensaje
                </Link>
              </li>
              <li>
                <a
                  href="https://instagram.com/rin.vr.vision"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-text-muted transition-colors hover:text-text-primary focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent-primary"
                >
                  Instagram
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-text-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Rin VR Vision. Todos los derechos reservados.</p>
          <p>WebAR · Procesamiento local en tu dispositivo</p>
        </div>
      </div>
    </footer>
  );
}