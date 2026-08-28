document.addEventListener('DOMContentLoaded', () => {
  // Preloader
  const preloader = document.getElementById('preloader');
  window.addEventListener('load', () => {
    setTimeout(() => preloader && preloader.classList.add('is-hidden'), 300);
  });

  // Header scroll state
  const header = document.getElementById('siteHeader');
  const onScroll = () => {
    if (window.scrollY > 40) {
      header.classList.add('is-scrolled');
    } else {
      header.classList.remove('is-scrolled');
    }
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Mobile nav toggle
  const navToggle = document.getElementById('navToggle');
  const mainNav = document.getElementById('mainNav');
  navToggle.addEventListener('click', () => {
    const isOpen = mainNav.classList.toggle('is-open');
    navToggle.classList.toggle('is-open', isOpen);
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });
  mainNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      mainNav.classList.remove('is-open');
      navToggle.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });

  // Footer year
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Scroll reveal
  const revealTargets = document.querySelectorAll(
    '.section-title, .lead, .concept-points li, .menu-card, .cast-card, .space-panel, .info-list > div, .contact-card, .contact-form'
  );
  revealTargets.forEach((el) => el.classList.add('reveal'));

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  revealTargets.forEach((el) => observer.observe(el));

  // Contact form (front-end only demo)
  const form = document.getElementById('contactForm');
  const result = document.getElementById('formResult');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const name = data.get('name');
      const tel = data.get('tel');
      const date = data.get('date');
      const people = data.get('people');
      const message = data.get('message');

      const lines = [
        `お名前: ${name}`,
        `電話番号: ${tel}`,
        date ? `ご希望日時: ${date}` : null,
        `人数: ${people}`,
        message ? `メッセージ: ${message}` : null,
      ].filter(Boolean);

      result.textContent =
        `以下の内容で承りました（送信にはサーバー連携が必要です）:\n\n${lines.join('\n')}\n\n` +
        `恐れ入りますが、確実なご予約はお電話（03-0000-0000）にてお願いいたします。`;
    });
  }
});
