import {
  ALL_PHOTOS,
  COASTAL_SWATCHES,
  FABRIC_TEXTURES,
  LENS_FRAMING_PLANS,
  MOODBOARD_CHAPTERS
} from './data/moodboard-data.js';

const ATMOSPHERE_ORDER = ['all', 'sunrise', 'overcast', 'rain'];
const ATMOSPHERE_LABELS = {
  all: 'Névoa',
  sunrise: 'Nascer do Sol',
  overcast: 'Dia Nublado',
  rain: 'Dia de Chuva'
};

const state = {
  atmosphere: 'all',
  activePlanIndex: 0,
  lightboxIndex: -1,
  lastFocusedEl: null,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches
};

/* ==========================================================================
   1. Render Palette Swatch Deck (Overlapping z-Index Laminas)
   ========================================================================== */
function renderSwatches() {
  const deck = document.getElementById('swatchDeck');
  if (!deck) return;

  deck.innerHTML = COASTAL_SWATCHES.map(
    (swatch, idx) => `
      <button
        type="button"
        class="swatch-lamina"
        role="listitem"
        style="z-index: ${11 + idx}"
        data-swatch-idx="${idx}"
        aria-label="${swatch.name}, código ${swatch.hex} — ${swatch.role}"
      >
        <div class="swatch-tone" style="background-color: ${swatch.hex}"></div>
        <span class="swatch-code">${swatch.code}</span>
        <span class="swatch-name">${swatch.name}</span>
        <span class="swatch-hex">${swatch.hex} · ${swatch.mood}</span>
      </button>
    `
  ).join('');

  // Tap/click toggle elevation for mobile & keyboard users
  deck.addEventListener('click', (event) => {
    const card = event.target.closest('.swatch-lamina');
    if (!card) return;
    const wasElevated = card.classList.contains('is-elevated');
    deck.querySelectorAll('.swatch-lamina').forEach((el) => el.classList.remove('is-elevated'));
    if (!wasElevated) card.classList.add('is-elevated');
  });
}

/* ==========================================================================
   2. Render Summer White Fabric Cards
   ========================================================================== */
function renderFabrics() {
  const grid = document.getElementById('fabricsGrid');
  if (!grid) return;

  grid.innerHTML = FABRIC_TEXTURES.map(
    (fabric, idx) => `
      <article class="fabric-card reveal-plate" data-parallax="${idx % 2 === 0 ? '0.03' : '-0.03'}">
        <span class="fabric-index">${fabric.index}</span>
        <h4>${fabric.name}</h4>
        <p>${fabric.detail}</p>
        <span class="fabric-use">${fabric.use}</span>
      </article>
    `
  ).join('');
}

/* ==========================================================================
   3. Interactive Sony FE 50mm f/1.8 Viewfinder & Framing Guide
   ========================================================================== */
function initOpticExplorer() {
  const selector = document.getElementById('planSelector');
  const details = document.getElementById('opticDetails');
  const previewImg = document.getElementById('opticPreviewImg');
  const previewWrap = previewImg?.closest('.optic-preview-wrap');
  const cropBox = document.getElementById('reticleCropBox');
  const reticleTag = document.getElementById('reticleTag');
  const reticleAperture = document.getElementById('reticleAperture');
  const opticCode = document.getElementById('opticCode');

  if (!selector || !details || !previewImg) return;

  selector.innerHTML = LENS_FRAMING_PLANS.map(
    (plan, idx) => `
      <button
        type="button"
        class="plan-pill ${idx === 0 ? 'is-active' : ''}"
        role="tab"
        aria-selected="${idx === 0 ? 'true' : 'false'}"
        data-plan-idx="${idx}"
      >
        ${plan.name}
      </button>
    `
  ).join('');

  function selectPlan(index) {
    state.activePlanIndex = index;
    const plan = LENS_FRAMING_PLANS[index];
    const samples = plan.sampleIds
      .map((id) => ALL_PHOTOS.find((p) => p.id === id))
      .filter(Boolean);

    selector.querySelectorAll('.plan-pill').forEach((btn, idx) => {
      const active = idx === index;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (opticCode) opticCode.textContent = plan.code;
    if (cropBox) cropBox.style.inset = plan.cropBox.inset;
    if (reticleTag) reticleTag.textContent = plan.cropBox.label;
    if (reticleAperture) reticleAperture.textContent = plan.aperture;

    // Pick sample matching active atmosphere if possible
    const preferredSample =
      samples.find((s) => s.chapter === state.atmosphere) || samples[0];

    if (preferredSample && previewWrap) {
      previewWrap.classList.add('is-switching');
      window.setTimeout(() => {
        previewImg.src = preferredSample.src;
        previewImg.alt = `${preferredSample.title} — ${plan.name} com Sony FE 50mm f/1.8`;
        previewWrap.classList.remove('is-switching');
      }, 180);
    }

    details.innerHTML = `
      <h4>${plan.name}</h4>
      <p>${plan.description}</p>
      <div class="optic-specs-row">
        <div class="optic-spec-item">
          <span>Distância aproximada</span>
          <strong>${plan.distance}</strong>
        </div>
        <div class="optic-spec-item">
          <span>Ângulo &amp; Abertura</span>
          <strong>${plan.angle} · ${plan.aperture}</strong>
        </div>
      </div>
      <div class="optic-sample-thumbs">
        ${samples
          .map(
            (sample) => `
              <button
                type="button"
                class="optic-thumb-btn"
                data-open-photo="${sample.id}"
                aria-label="Inspecionar ${sample.title} (${sample.chapterLabel})"
              >
                <img src="${sample.src}" alt="${sample.title}" loading="lazy" />
                <span>${sample.plateCode} · ${sample.chapterLabel}</span>
              </button>
            `
          )
          .join('')}
      </div>
    `;
  }

  selector.addEventListener('click', (event) => {
    const btn = event.target.closest('.plan-pill');
    if (!btn) return;
    selectPlan(Number(btn.dataset.planIdx));
  });

  selectPlan(0);
  return { refreshOpticForAtmosphere: () => selectPlan(state.activePlanIndex) };
}

/* ==========================================================================
   4. Render 3 Chapters x 5 Plates = 15 Photographs in Asymmetric Layered Grid
   ========================================================================== */
function createPlateMarkup(photo, slotClass, parallaxSpeed) {
  const aspectStyle =
    photo.orientation === 'landscape' ? 'aspect-ratio: 4 / 3;' : 'aspect-ratio: 3 / 4;';

  return `
    <figure
      class="gallery-plate ${slotClass} reveal-plate"
      data-parallax="${parallaxSpeed}"
      data-open-photo="${photo.id}"
      role="button"
      tabindex="0"
      aria-label="Abrir ${photo.title} — ${photo.plan} (${photo.chapterLabel})"
    >
      <div class="plate-frame" style="${aspectStyle}">
        <img
          src="${photo.src}"
          alt="${photo.title} — ${photo.plan}, ${photo.chapterLabel}"
          loading="lazy"
        />
        <span class="plate-meta-float">
          <strong>${photo.plateCode}</strong>
          <span>${photo.plan}</span>
        </span>
      </div>
      <figcaption class="plate-caption-bar">
        <h4>${photo.title}</h4>
        <span>${photo.settings.split(' · ').slice(0, 2).join(' · ')}</span>
      </figcaption>
    </figure>
  `;
}

function renderChapters() {
  const container = document.getElementById('chaptersContainer');
  if (!container) return;

  container.innerHTML = MOODBOARD_CHAPTERS.map((chapter) => {
    const [p1, p2, p3, p4, p5] = chapter.photos;

    return `
      <section
        class="chapter-block"
        id="chapter-${chapter.id}"
        data-chapter="${chapter.id}"
        aria-labelledby="heading-${chapter.id}"
      >
        <div class="chapter-watermark" data-parallax="0.14" aria-hidden="true">${chapter.roman}</div>

        <header class="chapter-head reveal-plate">
          <div>
            <div class="chapter-index-line">Atmosfera ${chapter.indexCode} · ${chapter.elevation}</div>
            <h2 id="heading-${chapter.id}" class="chapter-title">${chapter.title}</h2>
            <p class="chapter-subtitle">${chapter.subtitle}</p>
          </div>
          <div class="chapter-note-box">
            <p>${chapter.atmosphereNote}</p>
            <div class="chapter-mini-palette" aria-label="Paleta desta atmosfera">
              ${chapter.palette.map((hex) => `<i style="background:${hex}"></i>`).join('')}
              <span>5 pranchas · 50mm f/1.8</span>
            </div>
          </div>
        </header>

        <!-- Group A: Overlapping Diptych (Plates 1 + 2 + Floating Plaque) -->
        <div class="comp-diptych">
          ${createPlateMarkup(p1, 'slot-a', '0.05')}
          ${createPlateMarkup(p2, 'slot-b', '-0.07')}
          <aside class="diptych-plaque reveal-plate" data-parallax="0.09">
            <div class="plaque-small-meta">
              <span>${p1.plateCode} + ${p2.plateCode}</span>
              <span>Chiaroscuro &amp; Volume</span>
            </div>
            <p>“${p2.poeticLine}”</p>
          </aside>
        </div>

        <!-- Group B: Monumental Stage (Plate 3 + Intersecting Dossier) -->
        <div class="comp-stage">
          ${createPlateMarkup(p3, 'slot-c', '0.04')}
          <aside class="stage-intersect-card reveal-plate" data-parallax="-0.06">
            <div class="plaque-small-meta">
              <span>Prancha ${p3.plateCode}</span>
              <span>${p3.plan}</span>
            </div>
            <h4>${p3.title}</h4>
            <p>${p3.direction}</p>
            <div class="stage-tech-line">${p3.settings}</div>
          </aside>
        </div>

        <!-- Group C: Staggered Counter-Balance (Plates 4 + 5 + Floating Bridge) -->
        <div class="comp-pair">
          ${createPlateMarkup(p4, 'slot-d', '0.05')}
          <aside class="pair-bridge-plaque reveal-plate" data-parallax="-0.05">
            <span>${p4.plateCode} · ${p5.plateCode} · Intimidade 50mm</span>
            <p>“${p5.poeticLine}”</p>
          </aside>
          ${createPlateMarkup(p5, 'slot-e', '-0.06')}
        </div>
      </section>
    `;
  }).join('');
}

/* ==========================================================================
   5. Atmosphere Switcher & Filtering (Smooth Theme + Canvas + Chapters)
   ========================================================================== */
function initAtmosphereControls(onAtmosphereChange) {
  const dockButtons = document.querySelectorAll('.dock-btn');
  const cycleBtn = document.getElementById('cycleAtmosphereBtn');
  const cycleLabel = document.getElementById('atmosphereBtnLabel');

  function setAtmosphere(nextAtmosphere, scrollToGallery = false) {
    state.atmosphere = nextAtmosphere;
    document.documentElement.setAttribute('data-atmosphere', nextAtmosphere);

    if (cycleLabel) {
      cycleLabel.textContent = ATMOSPHERE_LABELS[nextAtmosphere] || 'Névoa';
    }

    dockButtons.forEach((btn) => {
      const isMatch = btn.dataset.filter === nextAtmosphere;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });

    document.querySelectorAll('.chapter-block').forEach((section) => {
      const shouldShow =
        nextAtmosphere === 'all' || section.dataset.chapter === nextAtmosphere;
      section.hidden = !shouldShow;
    });

    if (typeof onAtmosphereChange === 'function') {
      onAtmosphereChange(nextAtmosphere);
    }

    // Re-trigger visibility check for newly shown elements
    observeReveals();

    if (scrollToGallery) {
      const gallery = document.getElementById('galeria');
      if (gallery) {
        const y = gallery.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo({ top: y, behavior: state.reducedMotion ? 'auto' : 'smooth' });
      }
    }
  }

  dockButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setAtmosphere(btn.dataset.filter, true);
    });
  });

  if (cycleBtn) {
    cycleBtn.addEventListener('click', () => {
      const currentIdx = ATMOSPHERE_ORDER.indexOf(state.atmosphere);
      const next = ATMOSPHERE_ORDER[(currentIdx + 1) % ATMOSPHERE_ORDER.length];
      setAtmosphere(next, false);
    });
  }
}

/* ==========================================================================
   6. Museum Lightbox (Keyboard + Touch Swipe for Mobile)
   ========================================================================== */
function initLightbox() {
  const lightbox = document.getElementById('lightbox');
  const backdrop = document.getElementById('lightboxBackdrop');
  const closeBtn = document.getElementById('lightboxClose');
  const prevBtn = document.getElementById('lightboxPrev');
  const nextBtn = document.getElementById('lightboxNext');

  const imgEl = document.getElementById('lightboxImg');
  const codeEl = document.getElementById('lightboxCode');
  const chapterEl = document.getElementById('lightboxChapter');
  const titleEl = document.getElementById('lightboxTitle');
  const poeticEl = document.getElementById('lightboxPoetic');
  const planEl = document.getElementById('lightboxPlan');
  const angleEl = document.getElementById('lightboxAngle');
  const settingsEl = document.getElementById('lightboxSettings');
  const lightingEl = document.getElementById('lightboxLighting');
  const directionEl = document.getElementById('lightboxDirection');
  const counterEl = document.getElementById('lightboxCounter');

  if (!lightbox) return;

  function renderLightboxItem(index) {
    const safeIdx = (index + ALL_PHOTOS.length) % ALL_PHOTOS.length;
    state.lightboxIndex = safeIdx;
    const photo = ALL_PHOTOS[safeIdx];

    imgEl.src = photo.src;
    imgEl.alt = `${photo.title} — ${photo.plan} (${photo.chapterLabel})`;
    codeEl.textContent = photo.plateCode;
    chapterEl.textContent = photo.chapterLabel;
    titleEl.textContent = photo.title;
    poeticEl.textContent = `“${photo.poeticLine}”`;
    planEl.textContent = photo.plan;
    angleEl.textContent = photo.angle;
    settingsEl.textContent = `${photo.lens} · ${photo.settings}`;
    lightingEl.textContent = photo.lighting;
    directionEl.textContent = photo.direction;
    counterEl.textContent = `${String(safeIdx + 1).padStart(2, '0')} / ${ALL_PHOTOS.length}`;
  }

  function openById(photoId) {
    const idx = ALL_PHOTOS.findIndex((p) => p.id === photoId);
    if (idx === -1) return;
    state.lastFocusedEl = document.activeElement;
    renderLightboxItem(idx);
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn?.focus();
  }

  function close() {
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
      state.lastFocusedEl.focus();
    }
  }

  // Event delegation for any clickable photo across the whole page
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-open-photo]');
    if (!trigger) return;
    openById(trigger.dataset.openPhoto);
  });

  document.addEventListener('keydown', (event) => {
    if (!lightbox.hidden) {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') renderLightboxItem(state.lightboxIndex + 1);
      if (event.key === 'ArrowLeft') renderLightboxItem(state.lightboxIndex - 1);
      return;
    }

    const trigger = event.target.closest('[data-open-photo]');
    if (trigger && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      openById(trigger.dataset.openPhoto);
    }
  });

  backdrop?.addEventListener('click', close);
  closeBtn?.addEventListener('click', close);
  prevBtn?.addEventListener('click', () => renderLightboxItem(state.lightboxIndex - 1));
  nextBtn?.addEventListener('click', () => renderLightboxItem(state.lightboxIndex + 1));

  // Touch swipe navigation on mobile
  let touchStartX = 0;
  let touchStartY = 0;
  lightbox.addEventListener(
    'touchstart',
    (e) => {
      touchStartX = e.changedTouches[0].clientX;
      touchStartY = e.changedTouches[0].clientY;
    },
    { passive: true }
  );

  lightbox.addEventListener(
    'touchend',
    (e) => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        renderLightboxItem(state.lightboxIndex + (dx < 0 ? 1 : -1));
      }
    },
    { passive: true }
  );
}

/* ==========================================================================
   7. Scroll Reveals + Smooth Interpolated Parallax (Desktop & Mobile!)
   ========================================================================== */
let revealObserver = null;

function observeReveals() {
  const elements = document.querySelectorAll('.reveal-plate:not(.is-visible)');
  if (state.reducedMotion) {
    elements.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );
  }

  elements.forEach((el) => revealObserver.observe(el));
}

function initParallaxAndHeader() {
  const header = document.getElementById('siteHeader');
  const parallaxNodes = Array.from(document.querySelectorAll('[data-parallax]'));
  const currentOffsets = new Map();

  parallaxNodes.forEach((node) => currentOffsets.set(node, 0));

  function updateHeader() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  }

  window.addEventListener('scroll', updateHeader, { passive: true });
  updateHeader();

  if (state.reducedMotion) return;

  function tick() {
    const vh = window.innerHeight || 800;
    const isMobile = window.innerWidth < 768;
    // Preserve smooth parallax on mobile with calibrated amplitude so overlaps remain balanced
    const scaleFactor = isMobile ? 0.48 : 1;

    for (const node of parallaxNodes) {
      if (node.closest('[hidden]')) continue;
      const rect = node.getBoundingClientRect();
      // Only compute for elements near viewport for silky 60fps
      if (rect.bottom < -vh * 0.5 || rect.top > vh * 1.5) continue;

      const speed = parseFloat(node.dataset.parallax || '0');
      const centerDelta = rect.top + rect.height * 0.5 - vh * 0.5;
      const target = Math.max(-55, Math.min(55, centerDelta * speed * scaleFactor));
      const prev = currentOffsets.get(node) || 0;
      const next = prev + (target - prev) * 0.1;
      currentOffsets.set(node, next);

      if (Math.abs(next) > 0.05) {
        node.style.translate = `0 ${next.toFixed(2)}px`;
      }
    }

    window.requestAnimationFrame(tick);
  }

  window.requestAnimationFrame(tick);
}

/* ==========================================================================
   8. Live Fine-Art Coastal Atmosphere Canvas (Mist / Dawn Glow / Soft Rain)
   Runs smoothly on both Desktop & Mobile!
   ========================================================================== */
function initAtmosphereCanvas() {
  const canvas = document.getElementById('atmosphereCanvas');
  if (!canvas || state.reducedMotion) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let particles = [];

  function buildParticles() {
    const isMobile = width < 768;
    const count =
      state.atmosphere === 'rain'
        ? isMobile
          ? 44
          : 82
        : isMobile
          ? 20
          : 36;

    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.2 + 0.8,
      len: Math.random() * 18 + 12,
      vx: state.atmosphere === 'rain' ? -1.4 - Math.random() * 1.1 : (Math.random() - 0.5) * 0.35,
      vy: state.atmosphere === 'rain' ? 7.5 + Math.random() * 4.5 : -0.15 - Math.random() * 0.25,
      alpha: Math.random() * 0.35 + 0.12,
      drift: Math.random() * Math.PI * 2
    }));
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildParticles();
  }

  window.addEventListener('resize', resize, { passive: true });
  resize();

  let frame = 0;
  function draw() {
    frame += 0.012;
    ctx.clearRect(0, 0, width, height);

    if (state.atmosphere === 'rain') {
      ctx.lineWidth = 1;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > height + 30) {
          p.y = -25;
          p.x = Math.random() * (width + 120);
        }
        if (p.x < -30) p.x = width + 20;

        ctx.strokeStyle = `rgba(92, 114, 128, ${p.alpha * 0.85})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.vx * 1.9, p.y + p.len);
        ctx.stroke();
      }
    } else if (state.atmosphere === 'sunrise') {
      for (const p of particles) {
        p.x += Math.sin(frame + p.drift) * 0.28 + p.vx;
        p.y += p.vy;
        if (p.y < -20) {
          p.y = height + 20;
          p.x = Math.random() * width;
        }
        ctx.fillStyle = `rgba(204, 166, 138, ${p.alpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Soft coastal cloud mist motes (all / overcast)
      for (const p of particles) {
        p.x += Math.cos(frame * 0.7 + p.drift) * 0.35 + 0.16;
        p.y += Math.sin(frame * 0.5 + p.drift) * 0.14;
        if (p.x > width + 80) p.x = -80;
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 34);
        grad.addColorStop(0, `rgba(255, 255, 255, ${p.alpha * 0.42})`);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 34, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    window.requestAnimationFrame(draw);
  }

  window.requestAnimationFrame(draw);

  return { rebuild: buildParticles };
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */
function init() {
  renderSwatches();
  renderFabrics();
  renderChapters();

  const opticApi = initOpticExplorer();
  const canvasApi = initAtmosphereCanvas();

  initAtmosphereControls(() => {
    canvasApi?.rebuild();
    opticApi?.refreshOpticForAtmosphere();
  });

  initLightbox();
  observeReveals();
  initParallaxAndHeader();
}

document.addEventListener('DOMContentLoaded', init);
