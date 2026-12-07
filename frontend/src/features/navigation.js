export function initNavigation({ reduceMotion }) {
  const primaryNav = document.getElementById('primaryNav');
  const homeBuckle = document.getElementById('homeBuckle');
  const skipIntro = document.getElementById('skipIntro');
  const blogSection = document.getElementById('blog');
  const navCurtainToggles = [...document.querySelectorAll('.nav-curtain-toggle')];
  const sectionButtons = [...document.querySelectorAll('[data-section]')];

  if (!primaryNav || !homeBuckle || !skipIntro || !blogSection) return;

  let curtainRevealTimer = 0;

  function scheduleCurtainToggles() {
    window.clearTimeout(curtainRevealTimer);
    document.body.classList.remove('nav-toggle-ready');
    if (!document.body.classList.contains('compact-nav') || document.body.classList.contains('nav-open')) return;

    curtainRevealTimer = window.setTimeout(() => {
      if (document.body.classList.contains('compact-nav') && !document.body.classList.contains('nav-open')) {
        document.body.classList.add('nav-toggle-ready');
      }
    }, reduceMotion ? 0 : 500);
  }

  function setCurtainOpen(open) {
    const nextOpen = Boolean(open && document.body.classList.contains('compact-nav'));
    window.clearTimeout(curtainRevealTimer);
    document.body.classList.remove('nav-toggle-ready');
    document.body.classList.toggle('nav-open', nextOpen);

    navCurtainToggles.forEach((toggle) => {
      toggle.setAttribute('aria-expanded', String(nextOpen));
      toggle.setAttribute('aria-label', nextOpen ? 'Cerrar menú' : 'Abrir menú');
    });

    if (!nextOpen) scheduleCurtainToggles();
  }

  function updateCompactNavigation() {
    const shouldCompact = blogSection.getBoundingClientRect().top <= Math.min(180, window.innerHeight * 0.28);
    const wasCompact = document.body.classList.contains('compact-nav');
    document.body.classList.toggle('compact-nav', shouldCompact);

    if (shouldCompact && !wasCompact) {
      setCurtainOpen(false);
    } else if (!shouldCompact && wasCompact) {
      window.clearTimeout(curtainRevealTimer);
      document.body.classList.remove('nav-open', 'nav-toggle-ready');
      navCurtainToggles.forEach((toggle) => {
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Abrir menú');
      });
    }
  }

  function goToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (!section) return;

    setCurtainOpen(false);
    section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });

    const nextUrl = sectionId === 'inicio'
      ? `${window.location.pathname}${window.location.search}`
      : `#${sectionId}`;
    window.history.replaceState(null, '', nextUrl);
  }

  navCurtainToggles.forEach((toggle) => {
    toggle.addEventListener('click', () => {
      setCurtainOpen(!document.body.classList.contains('nav-open'));
    });
  });

  sectionButtons.forEach((button) => {
    button.addEventListener('click', () => goToSection(button.dataset.section));
  });

  skipIntro.addEventListener('click', () => goToSection('blog'));

  document.addEventListener('click', (event) => {
    if (!document.body.classList.contains('nav-open')) return;
    if (primaryNav.contains(event.target) || navCurtainToggles.some((toggle) => toggle.contains(event.target))) return;
    setCurtainOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setCurtainOpen(false);
  });

  const observedSections = sectionButtons
    .map((button) => document.getElementById(button.dataset.section))
    .filter((section, index, sections) => section && sections.indexOf(section) === index);

  const activeSectionObserver = new IntersectionObserver((entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;

    sectionButtons.forEach((button) => {
      if (button === homeBuckle) return;
      const isCurrent = button.dataset.section === visible.target.id;
      if (isCurrent) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }, { rootMargin: '-35% 0px -45%', threshold: [0, 0.2, 0.5] });

  observedSections.forEach((section) => activeSectionObserver.observe(section));
  window.addEventListener('scroll', updateCompactNavigation, { passive: true });
  window.addEventListener('resize', updateCompactNavigation);
  updateCompactNavigation();
}
