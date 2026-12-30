/* ==========================================================================
   VM Solutions — Hardened Client Runtime
   Fine-Pointer-Only Physics · Zero-Trust Contact Form · Strict Text-Only DOM
   ========================================================================== */

(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ------------------------------------------------------------------------
     1. Navbar Scroll State & Accessible Mobile Menu
     ------------------------------------------------------------------------ */
  const navbar = document.getElementById('navbar');
  const updateNavbar = () => {
    if (navbar) navbar.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  window.addEventListener('scroll', updateNavbar, { passive: true });
  updateNavbar();

  const navToggle = document.getElementById('navToggle');
  const mobileMenu = document.getElementById('mobileMenu');

  if (navToggle && mobileMenu) {
    const closeMenu = () => {
      mobileMenu.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    };

    navToggle.addEventListener('click', () => {
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!expanded));
      mobileMenu.classList.toggle('is-open', !expanded);
    });

    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileMenu.classList.contains('is-open')) {
        closeMenu();
        navToggle.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Global Cursor Spotlight + Liquid Glass Border-Tracking (Desktop Only)
     ------------------------------------------------------------------------ */
  if (!prefersReducedMotion && hasFinePointer) {
    const root = document.documentElement;
    const glassCards = Array.from(document.querySelectorAll('.liquid-glass'));

    let pointerX = -999;
    let pointerY = -999;
    let rafPending = false;
    let active = false;

    const updateGlassAndSpotlight = () => {
      rafPending = false;
      root.style.setProperty('--cursor-x', `${pointerX}px`);
      root.style.setProperty('--cursor-y', `${pointerY}px`);

      for (let i = 0; i < glassCards.length; i++) {
        const card = glassCards[i];
        const rect = card.getBoundingClientRect();
        if (rect.bottom < -360 || rect.top > window.innerHeight + 360) continue;
        card.style.setProperty('--card-x', `${pointerX - rect.left}px`);
        card.style.setProperty('--card-y', `${pointerY - rect.top}px`);
      }
    };

    const scheduleUpdate = () => {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(updateGlassAndSpotlight);
      }
    };

    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        pointerX = e.clientX;
        pointerY = e.clientY;
        if (!active) {
          active = true;
          root.style.setProperty('--cursor-active', '1');
        }
        scheduleUpdate();
      },
      { passive: true }
    );

    window.addEventListener(
      'scroll',
      () => {
        if (active) scheduleUpdate();
      },
      { passive: true }
    );

    document.addEventListener('pointerleave', () => {
      active = false;
      root.style.setProperty('--cursor-active', '0');
    });
  }

  /* ------------------------------------------------------------------------
     3. Magnetic CTA Buttons with Damped Spring Physics (Desktop Only)
     ------------------------------------------------------------------------ */
  if (!prefersReducedMotion && hasFinePointer) {
    const magneticButtons = document.querySelectorAll('.magnetic');

    magneticButtons.forEach((btn) => {
      const inner = btn.querySelector('.btn__inner');
      const maxPull = 10;
      const stiffness = 0.16;
      const damping = 0.72;

      let targetX = 0;
      let targetY = 0;
      let currentX = 0;
      let currentY = 0;
      let velX = 0;
      let velY = 0;
      let animId = null;

      const step = () => {
        velX = (velX + (targetX - currentX) * stiffness) * damping;
        velY = (velY + (targetY - currentY) * stiffness) * damping;
        currentX += velX;
        currentY += velY;

        btn.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
        if (inner) {
          inner.style.transform = `translate3d(${(currentX * 0.35).toFixed(2)}px, ${(currentY * 0.35).toFixed(2)}px, 0)`;
        }

        const settled =
          Math.abs(targetX - currentX) < 0.05 &&
          Math.abs(targetY - currentY) < 0.05 &&
          Math.abs(velX) < 0.05 &&
          Math.abs(velY) < 0.05;

        if (!settled) {
          animId = requestAnimationFrame(step);
        } else {
          currentX = targetX;
          currentY = targetY;
          const reset = targetX === 0 && targetY === 0;
          btn.style.transform = reset ? '' : `translate3d(${currentX}px, ${currentY}px, 0)`;
          if (inner) {
            inner.style.transform = reset
              ? ''
              : `translate3d(${(currentX * 0.35).toFixed(2)}px, ${(currentY * 0.35).toFixed(2)}px, 0)`;
          }
          animId = null;
        }
      };

      const ensureRunning = () => {
        if (!animId) animId = requestAnimationFrame(step);
      };

      btn.addEventListener('pointermove', (e) => {
        if (btn.disabled) return;
        const rect = btn.getBoundingClientRect();
        const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
        const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
        targetX = Math.max(-1, Math.min(1, relX)) * maxPull;
        targetY = Math.max(-1, Math.min(1, relY)) * maxPull;
        ensureRunning();
      });

      btn.addEventListener('pointerleave', () => {
        targetX = 0;
        targetY = 0;
        ensureRunning();
      });
    });
  }

  /* ------------------------------------------------------------------------
     4. Staggered Scroll Reveal (Blur-to-Sharp)
     ------------------------------------------------------------------------ */
  const revealNodes = document.querySelectorAll('.reveal');
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );

    revealNodes.forEach((el) => {
      if (!el.classList.contains('is-visible')) io.observe(el);
    });
  } else {
    revealNodes.forEach((el) => el.classList.add('is-visible'));
  }

  /* ------------------------------------------------------------------------
     5. CTA Presets
     ------------------------------------------------------------------------ */
  const servicioSelect = document.getElementById('servicio');
  const nombreInput = document.getElementById('nombre');

  document.querySelectorAll('[data-preset]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const preset = trigger.getAttribute('data-preset');
      if (servicioSelect) {
        servicioSelect.value = preset === 'demo' ? 'demo' : 'software';
      }
      setTimeout(() => nombreInput?.focus({ preventScroll: true }), 450);
    });
  });

  /* ------------------------------------------------------------------------
     6. Zero-Trust Contact Form Validation & Server Submission (/api/contact)
     ------------------------------------------------------------------------ */
  const form = document.getElementById('contactForm');
  const feedback = document.getElementById('formFeedback');
  const submitBtn = document.getElementById('submitBtn');
  const submitLabel = submitBtn?.querySelector('.btn__label');

  if (form && feedback && submitBtn) {
    const fields = {
      nombre: {
        el: document.getElementById('nombre'),
        err: document.getElementById('nombreError'),
        validate: (v) => {
          const t = v.trim();
          if (t.length < 2) return 'Ingresa tu nombre completo.';
          if (t.length > 80) return 'Máximo 80 caracteres.';
          return '';
        }
      },
      correo: {
        el: document.getElementById('correo'),
        err: document.getElementById('correoError'),
        validate: (v) => {
          const t = v.trim();
          if (t.length > 120) return 'Máximo 120 caracteres.';
          return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(t)
            ? ''
            : 'Ingresa un correo electrónico válido.';
        }
      },
      mensaje: {
        el: document.getElementById('mensaje'),
        err: document.getElementById('mensajeError'),
        validate: (v) => {
          const t = v.trim();
          if (t.length < 10) return 'Describe brevemente tu proyecto (mín. 10 caracteres).';
          if (t.length > 1500) return 'Máximo 1500 caracteres.';
          return '';
        }
      }
    };

    const privacidadEl = document.getElementById('privacidad');
    const privacidadErr = document.getElementById('privacidadError');
    const turnstileErr = document.getElementById('turnstileError');

    const validateField = (key) => {
      const f = fields[key];
      const msg = f.validate(f.el.value);
      f.err.textContent = msg;
      f.el.closest('.field')?.classList.toggle('is-invalid', Boolean(msg));
      return !msg;
    };

    const validateConsent = () => {
      const ok = Boolean(privacidadEl?.checked);
      if (privacidadErr) {
        privacidadErr.textContent = ok ? '' : 'Debes aceptar el Aviso de Privacidad para continuar.';
      }
      return ok;
    };

    Object.keys(fields).forEach((key) => {
      fields[key].el.addEventListener('blur', () => validateField(key));
      fields[key].el.addEventListener('input', () => {
        if (fields[key].el.closest('.field')?.classList.contains('is-invalid')) {
          validateField(key);
        }
      });
    });

    privacidadEl?.addEventListener('change', validateConsent);

    const setLoading = (loading) => {
      submitBtn.disabled = loading;
      submitBtn.classList.toggle('is-loading', loading);
      submitBtn.setAttribute('aria-busy', String(loading));
      if (submitLabel) {
        submitLabel.textContent = loading ? 'Enviando...' : 'Solicitar Cotización';
      }
    };

    const showFeedback = (message, isError = false) => {
      feedback.textContent = message;
      feedback.classList.toggle('form-feedback--error', isError);
      feedback.classList.add('is-visible');
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      feedback.classList.remove('is-visible', 'form-feedback--error');
      if (turnstileErr) turnstileErr.textContent = '';

      let firstInvalid = null;
      let allValid = true;

      Object.keys(fields).forEach((key) => {
        if (!validateField(key)) {
          allValid = false;
          if (!firstInvalid) firstInvalid = fields[key].el;
        }
      });

      if (!validateConsent()) {
        allValid = false;
        if (!firstInvalid) firstInvalid = privacidadEl;
      }

      const tokenInput = form.querySelector('input[name="cf-turnstile-response"]');
      const turnstileToken = tokenInput ? tokenInput.value.trim() : '';
      if (!turnstileToken) {
        allValid = false;
        if (turnstileErr) {
          turnstileErr.textContent = 'Completa la verificación de seguridad antes de enviar.';
        }
      }

      if (!allValid) {
        firstInvalid?.focus();
        return;
      }

      const honeypotEl = document.getElementById('website');

      const payload = {
        nombre: fields.nombre.el.value.trim(),
        correo: fields.correo.el.value.trim(),
        servicio: servicioSelect ? servicioSelect.value : 'software',
        mensaje: fields.mensaje.el.value.trim(),
        privacidadAceptada: true,
        turnstileToken,
        website: honeypotEl ? honeypotEl.value : ''
      };

      setLoading(true);

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok || !data.ok) {
          showFeedback(
            typeof data.error === 'string'
              ? data.error
              : 'No se pudo procesar tu solicitud, intenta de nuevo.',
            true
          );
          return;
        }

        showFeedback(
          typeof data.message === 'string'
            ? data.message
            : 'Mensaje recibido. Te responderemos en menos de 24 horas.',
          false
        );
        form.reset();
      } catch {
        showFeedback('No se pudo procesar tu solicitud, intenta de nuevo.', true);
      } finally {
        setLoading(false);
        if (window.turnstile && typeof window.turnstile.reset === 'function') {
          window.turnstile.reset();
        }
      }
    });
  }
  /* ------------------------------------------------------------------------
     7. Floating Privacy Notice (CSP-safe, localStorage persisted)
     ------------------------------------------------------------------------ */
  const privacyToast = document.getElementById('privacyToast');
  const privacyAckBtn = document.getElementById('privacyAckBtn');

  if (privacyToast && privacyAckBtn) {
    const STORAGE_KEY = 'vm_privacy_ack';
    let acknowledged = false;

    try {
      acknowledged = window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      acknowledged = false;
    }

    if (!acknowledged) {
      const showDelay = prefersReducedMotion ? 0 : 600;
      window.setTimeout(() => {
        privacyToast.hidden = false;
        requestAnimationFrame(() => {
          privacyToast.classList.add('is-visible');
        });
      }, showDelay);

      privacyAckBtn.addEventListener('click', () => {
        try {
          window.localStorage.setItem(STORAGE_KEY, '1');
        } catch {
          // Ignore storage quota/private-mode restrictions
        }

        privacyToast.classList.remove('is-visible');
        const hideDelay = prefersReducedMotion ? 0 : 360;
        window.setTimeout(() => {
          privacyToast.hidden = true;
        }, hideDelay);
      });
    }
  }
})();
