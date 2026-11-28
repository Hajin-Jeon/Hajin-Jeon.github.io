(() => {
  const statusAnnouncer = document.getElementById('statusAnnouncer');
  const announce = (message) => {
    if (!statusAnnouncer) return;
    statusAnnouncer.textContent = '';
    requestAnimationFrame(() => {
      statusAnnouncer.textContent = message;
    });
  };

  // Shared clipboard helper (falls back to execCommand if Clipboard API rejects)
  const copyToClipboard = async (text) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch {
        // Fall through to execCommand fallback
      }
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    if (!ok) {
      throw new Error('Clipboard copy failed');
    }
  };

  // 3-way Theme Toggle: system <-> light <-> dark (with smooth transition)
  const themeToggle = document.getElementById('themeToggle');
  const darkMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let themeTransitionTimer = null;

  const getStoredMode = () => {
    const explicit = document.documentElement.dataset.theme;
    return explicit === 'light' || explicit === 'dark' ? explicit : 'system';
  };

  const getNextMode = (mode) => {
    const osIsDark = Boolean(darkMedia && darkMedia.matches);
    if (mode === 'system') return osIsDark ? 'light' : 'dark';
    if (mode === 'light') return osIsDark ? 'dark' : 'system';
    return osIsDark ? 'system' : 'light';
  };

  const formatModeName = (mode) => {
    if (mode === 'light') return 'Light';
    if (mode === 'dark') return 'Dark';
    return 'System';
  };

  const syncToggleLabel = () => {
    if (!themeToggle) return;
    const mode = getStoredMode();
    const next = getNextMode(mode);
    const label = `Theme: ${formatModeName(mode)} (switch to ${next})`;
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('title', label);
  };

  const applyThemeMode = (mode) => {
    const root = document.documentElement;
    root.classList.add('theme-transitioning');
    clearTimeout(themeTransitionTimer);

    if (mode === 'system') {
      delete root.dataset.theme;
      try {
        localStorage.removeItem('theme');
      } catch {
        // Ignore storage restrictions
      }
    } else {
      root.dataset.theme = mode;
      try {
        localStorage.setItem('theme', mode);
      } catch {
        // Ignore storage restrictions
      }
    }

    themeTransitionTimer = setTimeout(() => {
      root.classList.remove('theme-transitioning');
    }, 300);

    syncToggleLabel();
    announce(`Theme switched to ${formatModeName(mode)}`);
  };

  if (themeToggle) {
    syncToggleLabel();
    themeToggle.addEventListener('click', () => {
      const next = getNextMode(getStoredMode());
      applyThemeMode(next);
    });
    if (darkMedia && typeof darkMedia.addEventListener === 'function') {
      darkMedia.addEventListener('change', syncToggleLabel);
    }
  }

  // Scroll progress bar, Scroll-Spy active nav link, and Back-to-Top visibility
  const scrollProgress = document.getElementById('scrollProgress');
  const backToTop = document.getElementById('backToTop');
  const siteHeader = document.getElementById('siteHeader');
  const navLinks = Array.from(document.querySelectorAll('.site-nav a[href^="#"]'));
  const sections = navLinks
    .map((link) => {
      const id = link.getAttribute('href').slice(1);
      const section = document.getElementById(id);
      return section ? { id, link, section } : null;
    })
    .filter(Boolean);

  let scrollTicking = false;

  const updateScrollUI = () => {
    scrollTicking = false;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;

    // 1. Reading progress bar
    if (scrollProgress) {
      const ratio = docHeight > 0 ? Math.min(Math.max(scrollY / docHeight, 0), 1) : 0;
      scrollProgress.style.transform = `scaleX(${ratio})`;
    }

    // 2. Back-to-Top button
    if (backToTop) {
      if (scrollY > 360) {
        backToTop.removeAttribute('hidden');
      } else {
        backToTop.setAttribute('hidden', '');
      }
    }

    // 3. Scroll-Spy
    if (sections.length > 0) {
      const headerHeight = siteHeader ? siteHeader.offsetHeight : 64;
      const offset = headerHeight + 36;
      let activeId = null;

      // If near the bottom of the page, highlight the last section (Contact)
      if (docHeight > 0 && scrollY >= docHeight - 24) {
        activeId = sections[sections.length - 1].id;
      } else {
        for (const item of sections) {
          const top = item.section.getBoundingClientRect().top;
          if (top <= offset) {
            activeId = item.id;
          }
        }
      }

      for (const item of sections) {
        const isActive = item.id === activeId;
        item.link.classList.toggle('is-active', isActive);
        if (isActive) {
          item.link.setAttribute('aria-current', 'location');
        } else {
          item.link.removeAttribute('aria-current');
        }
      }
    }
  };

  const onScroll = () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateScrollUI);
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateScrollUI();

  if (backToTop) {
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0 });
    });
  }

  // Copy email buttons (Profile Email & Contact Me! Email) with fade-out feedback
  const triggerFadeFeedback = (el, message) => {
    if (!el) return;
    clearTimeout(el._fadeHoldTimer);
    clearTimeout(el._fadeEndTimer);

    el.textContent = message;
    el.classList.remove('is-fading');
    el.classList.remove('is-visible');
    void el.offsetWidth;
    el.classList.add('is-visible');

    el._fadeHoldTimer = setTimeout(() => {
      el.classList.remove('is-visible');
      el.classList.add('is-fading');
      el._fadeEndTimer = setTimeout(() => {
        el.classList.remove('is-fading');
      }, 600);
    }, 1050);
  };

  document.querySelectorAll('[data-copy-email]').forEach((button) => {
    button.addEventListener('click', async () => {
      const email = button.getAttribute('data-copy-email');
      if (!email) return;

      const feedbackEl =
        button.querySelector('.copy-toast') ||
        (button.parentElement ? button.parentElement.querySelector('.copy-feedback') : null);

      try {
        await copyToClipboard(email);
        triggerFadeFeedback(feedbackEl, 'Copied!');
        announce('Email address copied to clipboard');
      } catch {
        triggerFadeFeedback(feedbackEl, 'Copy failed');
      }
    });
  });

  // Toggle inline BibTeX blocks
  document.querySelectorAll('[data-bibtex-target]').forEach((button) => {
    button.addEventListener('click', () => {
      const targetId = button.getAttribute('data-bibtex-target');
      const panel = document.getElementById(targetId);
      if (!panel) return;

      const isHidden = panel.hasAttribute('hidden');
      if (isHidden) {
        panel.removeAttribute('hidden');
        button.setAttribute('aria-expanded', 'true');
      } else {
        panel.setAttribute('hidden', '');
        button.setAttribute('aria-expanded', 'false');
      }
    });
  });

  // Copy BibTeX snippet to clipboard
  document.querySelectorAll('[data-copy-bibtex]').forEach((button) => {
    let timer = null;
    button.addEventListener('click', async () => {
      const codeId = button.getAttribute('data-copy-bibtex');
      const codeEl = document.getElementById(codeId);
      if (!codeEl) return;

      const text = codeEl.textContent || '';
      const originalLabel = button.dataset.originalLabel || button.textContent;
      button.dataset.originalLabel = originalLabel;

      try {
        await copyToClipboard(text);
        clearTimeout(timer);
        button.textContent = 'Copied!';
        announce('BibTeX copied to clipboard');
        timer = setTimeout(() => {
          button.textContent = originalLabel;
        }, 1600);
      } catch {
        clearTimeout(timer);
        button.textContent = 'Copy failed';
        timer = setTimeout(() => {
          button.textContent = originalLabel;
        }, 1600);
      }
    });
  });

  // Native <dialog> lightbox for publication figures
  const dialog = document.getElementById('figureDialog');
  const dialogImg = document.getElementById('figureDialogImg');
  const dialogCaption = document.getElementById('figureDialogCaption');
  const dialogClose = document.getElementById('figureDialogClose');

  if (!dialog || !dialogImg || !dialogCaption || !dialogClose) return;

  document.querySelectorAll('[data-figure-src]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const src = trigger.getAttribute('data-figure-src');
      const caption = trigger.getAttribute('data-figure-caption') || '';
      if (!src) return;

      dialogImg.src = src;
      dialogImg.alt = caption;
      dialogCaption.textContent = caption;

      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        window.open(src, '_blank', 'noopener,noreferrer');
      }
    });
  });

  dialogClose.addEventListener('click', () => dialog.close());

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });

  dialog.addEventListener('close', () => {
    dialogImg.removeAttribute('src');
    dialogImg.alt = '';
  });
})();
