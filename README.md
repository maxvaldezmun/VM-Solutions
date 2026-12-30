# VM Solutions

Sitio web oficial de **VM Solutions**, desarrollado con enfoque en rendimiento, diseño responsivo y una experiencia de usuario clara y moderna.

## Demo en vivo
- **Sitio web:** [vm-solutions.pages.dev](https://vm-solutions.pages.dev) *(actualiza con tu dominio final)*

## Tecnologías utilizadas
- **Frontend:** HTML5, CSS3, JavaScript
- **Backend / Seguridad:** Cloudflare Pages Functions (TypeScript + Zod), Cloudflare Turnstile, Supabase (PostgreSQL + RLS)
- **Control de versiones:** Git & GitHub
- **Despliegue y Hosting:** Cloudflare Pages

## Características principales
- Diseño **100% responsivo** (adaptado a escritorio, tablet y móvil).
- Optimización de carga y activos estáticos mediante la red global de **Cloudflare**.
- Despliegue continuo (**CI/CD**): cada cambio enviado a la rama `main` se publica automáticamente.

## Estructura del proyecto
```text
VM-Solutions/
├── functions/
│   └── api/
│       └── contact.ts     # Endpoint Zero-Trust (Zod, Turnstile, Rate Limit, Supabase)
├── privacidad/
│   └── index.html         # Aviso de Privacidad (LFPDPPP)
├── terminos/
│   └── index.html         # Términos y Condiciones
├── supabase/
│   └── contact_leads.sql  # Esquema blindado con RLS y CHECK constraints
├── index.html             # Punto de entrada principal
├── 404.html               # Página de error personalizada
├── styles.css             # Sistema de diseño 8-pt y Liquid Glass
├── main.js                # Interacciones físicas y validación de formulario
├── _headers               # Cabeceras HTTP de seguridad (CSP, HSTS, X-Frame-Options)
├── wrangler.toml          # Configuración de Cloudflare Pages
├── favicon.svg            # Icono del sitio
├── og-image.jpg           # Vista previa Open Graph (1200x630)
└── README.md              # Documentación del proyecto
```
