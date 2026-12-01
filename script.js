/*
  Every animation on the page lives in this file. It uses the browser's
  built-in Web Animations API (element.animate), so there is no library.

  What is animated:
    1. Hero        – the title block eases in when the page loads
    2. Aurora      – the purple light behind the title drifts forever
    3. Reveals     – headlines, cards, images and tiles rise in the first
                     time they scroll into view
    4. Log         – each entry's dot pops, its line draws down and its text
                     slides in when it scrolls into view
    5. Carousel    – the source card in view is bright, the rest dim, and
                     the matching dot stretches
    6. Island nav  – rises as a droplet and opens when you scroll down,
                     closes and drops away when you return to the top

  Every animation is time-based: it starts when something comes into view
  and then plays through on its own, whatever the scroll speed.

  style.css holds only the finished look plus the "not shown yet" state for
  elements this file will animate (all scoped to the .js class added below),
  so without JavaScript the page is simply static and fully visible.
*/

// Runs straight away in <head>, so elements can start hidden before the page
// is painted instead of flashing on screen first.
document.documentElement.classList.add("js");

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Shared easing curves
const EASE_OUT = "cubic-bezier(0.2, 0.7, 0.2, 1)";
const EASE_SPRING = "cubic-bezier(0.25, 0.8, 0.3, 1)";
const EASE_IN = "cubic-bezier(0.5, 0, 0.7, 0.4)";

document.addEventListener("DOMContentLoaded", () => {
  animateHero();
  animateAurora();
  setUpReveals();
  setUpTimeline();
  setUpCarousel();
  setUpIsland();
});

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

// Marks an element as shown. Its CSS "hidden" state stops applying, and the
// animation (with fill "backwards") holds its first frame until it starts.
function show(el) {
  el.classList.add("is-shown");
}

/* ------------------------------------------------------------------ */
/* 1. Hero                                                              */
/* ------------------------------------------------------------------ */

function animateHero() {
  const parts = document.querySelectorAll(".site-header > *");
  parts.forEach((el, i) => {
    show(el);
    if (reduceMotion) return;
    el.animate(
      [
        { opacity: 0, translate: "0 3rem" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 900, delay: i * 80, easing: EASE_OUT, fill: "backwards" }
    );
  });
}

/* ------------------------------------------------------------------ */
/* 2. Aurora                                                            */
/* ------------------------------------------------------------------ */

// Two layers of light. Each turns steadily, drifts and swells, and pulses,
// on loops of different lengths so the pattern never visibly repeats.
function animateAurora() {
  const aurora = document.querySelector(".aurora");
  if (!aurora || reduceMotion) return;

  const layers = [
    {
      pseudoElement: "::before",
      spin: 16000,
      reverse: false,
      drift: [
        { translate: "-8% -5%", scale: 0.9 },
        { translate: "9% 6%", scale: 1.3 },
      ],
      driftTime: 6000,
      pulseTime: 5000,
    },
    {
      pseudoElement: "::after",
      spin: 22000,
      reverse: true,
      drift: [
        { translate: "7% -6%", scale: 1.25 },
        { translate: "-9% 5%", scale: 0.88 },
      ],
      driftTime: 8000,
      pulseTime: 7000,
    },
  ];

  layers.forEach((layer) => {
    const pseudoElement = layer.pseudoElement;

    aurora.animate(
      [{ rotate: "0deg" }, { rotate: layer.reverse ? "-360deg" : "360deg" }],
      { duration: layer.spin, iterations: Infinity, easing: "linear", pseudoElement }
    );

    aurora.animate(layer.drift, {
      duration: layer.driftTime,
      iterations: Infinity,
      direction: "alternate",
      easing: "ease-in-out",
      pseudoElement,
    });

    aurora.animate([{ opacity: 0.6 }, { opacity: 1 }], {
      duration: layer.pulseTime,
      iterations: Infinity,
      direction: "alternate",
      easing: "ease-in-out",
      pseudoElement,
    });
  });
}

/* ------------------------------------------------------------------ */
/* 3. Reveals                                                           */
/* ------------------------------------------------------------------ */

// "rise" slides up and fades in; "pop" also grows slightly, for tiles.
const REVEALS = {
  rise: ".section-head, .lead, .sub-head, .source-grid, .carousel-dots, .proto-note",
  pop: ".fact, .outcomes li, .proto-embed, .gallery figure, .next-list li, .links div",
};

const REVEAL_FRAMES = {
  rise: [
    { opacity: 0, translate: "0 3rem" },
    { opacity: 1, translate: "0 0" },
  ],
  pop: [
    { opacity: 0, translate: "0 2.5rem", scale: 0.94 },
    { opacity: 1, translate: "0 0", scale: 1 },
  ],
};

function setUpReveals() {
  const kindOf = new Map();
  Object.entries(REVEALS).forEach(([kind, selector]) => {
    document.querySelectorAll(selector).forEach((el) => kindOf.set(el, kind));
  });

  if (reduceMotion) {
    kindOf.forEach((_, el) => show(el));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      // Elements that arrive together (a row of cards) play one after another
      const arriving = entries
        .filter((entry) => {
          if (entry.isIntersecting) return true;
          // Already scrolled past, for example after a jump to #log-h:
          // show it straight away rather than leaving it hidden above
          if (entry.boundingClientRect.bottom < 0) {
            show(entry.target);
            observer.unobserve(entry.target);
          }
          return false;
        })
        .map((entry) => entry.target)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

      arriving.forEach((el, i) => {
        observer.unobserve(el);
        show(el);
        el.animate(REVEAL_FRAMES[kindOf.get(el)], {
          duration: 900,
          delay: Math.min(i, 5) * 80,
          easing: EASE_OUT,
          fill: "backwards",
        });
      });
    },
    { rootMargin: "0px 0px -8% 0px" }
  );

  kindOf.forEach((_, el) => observer.observe(el));
}

/* ------------------------------------------------------------------ */
/* 4. Log timeline                                                      */
/* ------------------------------------------------------------------ */

// For each entry: the node dot pops, the line down to the next entry draws,
// and the date, title and text slide in from the right.
function setUpTimeline() {
  const entries = document.querySelectorAll(".timeline li");

  if (reduceMotion) {
    entries.forEach(show);
    return;
  }

  function play(li) {
    show(li);

    li.animate([{ scale: 0 }, { scale: 1.35, offset: 0.7 }, { scale: 1 }], {
      duration: 500,
      easing: EASE_OUT,
      fill: "backwards",
      pseudoElement: "::before",
    });

    li.animate([{ scale: "1 0" }, { scale: "1 1" }], {
      duration: 1100,
      delay: 200,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      fill: "backwards",
      pseudoElement: "::after",
    });

    [...li.children].forEach((child, i) => {
      child.animate(
        [
          { opacity: 0, translate: "2.5rem 0" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 700, delay: 120 + i * 70, easing: EASE_OUT, fill: "backwards" }
      );
    });
  }

  const observer = new IntersectionObserver(
    (records) => {
      records.forEach((record) => {
        if (record.isIntersecting) {
          observer.unobserve(record.target);
          play(record.target);
        } else if (record.boundingClientRect.bottom < 0) {
          observer.unobserve(record.target);
          show(record.target);
        }
      });
    },
    { rootMargin: "0px 0px -18% 0px" }
  );

  entries.forEach((li) => observer.observe(li));
}

/* ------------------------------------------------------------------ */
/* 5. Sources carousel                                                  */
/* ------------------------------------------------------------------ */

// A card counts as "in view" once most of it is inside the carousel row.
// In-view cards are bright and full size; the rest dim and shrink a little.
// Each card's dot stretches into a bar while its card is in view.
function setUpCarousel() {
  const row = document.querySelector(".source-grid");
  if (!row) return;

  const cards = [...row.querySelectorAll(".source")];
  const dots = [...document.querySelectorAll(".carousel-dots a")];
  const state = new Map(); // card -> true / false
  const duration = reduceMotion ? 0 : 450;

  function setCard(card, inView) {
    if (state.get(card) === inView) return;
    const first = !state.has(card);
    state.set(card, inView);

    card.animate([{ opacity: inView ? 1 : 0.3, scale: inView ? 1 : 0.94 }], {
      duration: first ? 0 : duration,
      easing: EASE_OUT,
      fill: "forwards",
    });

    const dot = dots[cards.indexOf(card)];
    if (dot) {
      dot.classList.toggle("is-active", inView);
      dot.animate(
        [
          {
            width: inView ? "1.5rem" : "0.5rem",
            backgroundColor: inView ? "#f5f5f7" : "rgba(255, 255, 255, 0.4)",
          },
        ],
        { duration: first ? 0 : duration, easing: EASE_OUT, fill: "forwards", pseudoElement: "::before" }
      );
    }
  }

  const observer = new IntersectionObserver(
    (records) => {
      records.forEach((record) => setCard(record.target, record.intersectionRatio >= 0.6));
    },
    { root: row, threshold: [0, 0.6, 1] }
  );

  cards.forEach((card) => observer.observe(card));
}

/* ------------------------------------------------------------------ */
/* 6. Island nav                                                        */
/* ------------------------------------------------------------------ */

function setUpIsland() {
  const island = document.querySelector(".island");
  if (!island) return;

  const pill = island.querySelector(".nav-list");
  const items = [...pill.children];

  // Two thresholds so the island does not flicker when the visitor stops
  // scrolling right at the boundary.
  const SHOW_AFTER = 180; // px scrolled down before it appears
  const HIDE_BEFORE = 120; // px from the top before it disappears

  let shown = false;
  let running = [];

  function stopRunning() {
    running.forEach((animation) => animation.cancel());
    running = [];
  }

  // Labels light up from the middle outwards: 0 for the centre item,
  // 1 for its neighbours, and so on.
  function distanceFromMiddle(i) {
    return Math.abs(i - (items.length - 1) / 2);
  }

  function enter() {
    island.classList.add("is-in");
    if (reduceMotion) {
      running = [island.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 })];
      return;
    }

    running = [
      // A droplet shoots up stretched tall, lands with a squash, then
      // stretches wide as it opens and settles
      island.animate(
        [
          { offset: 0, translate: "-50% 210%", scale: "0.5 0.5", opacity: 0 },
          { offset: 0.12, opacity: 1 },
          { offset: 0.22, translate: "-50% -24%", scale: "0.88 1.16" },
          { offset: 0.36, translate: "-50% 5%", scale: "1.12 0.88" },
          { offset: 0.48, translate: "-50% 0", scale: "1 1" },
          { offset: 0.74, translate: "-50% 0", scale: "1.04 0.95" },
          { offset: 0.88, translate: "-50% 0", scale: "0.988 1.016" },
          { offset: 1, translate: "-50% 0", scale: "1 1", opacity: 1 },
        ],
        { duration: 900, easing: EASE_SPRING, fill: "backwards" }
      ),

      // The pill opens from a round droplet to its full width
      pill.animate(
        [
          { offset: 0, maxWidth: "3.35rem" },
          { offset: 0.4, maxWidth: "3.35rem" },
          { offset: 0.8, maxWidth: "48rem" },
          { offset: 1, maxWidth: "48rem" },
        ],
        { duration: 900, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)", fill: "backwards" }
      ),

      // The labels come into focus once the pill has opened
      ...items.map((item, i) =>
        item.animate(
          [
            { offset: 0, opacity: 0, filter: "blur(8px)", scale: 0.8 },
            { offset: 0.54, opacity: 0, filter: "blur(8px)", scale: 0.8 },
            { offset: 0.9, opacity: 1, filter: "blur(0px)", scale: 1 },
            { offset: 1, opacity: 1, filter: "blur(0px)", scale: 1 },
          ],
          { duration: 900, delay: distanceFromMiddle(i) * 40, easing: "ease-out", fill: "backwards" }
        )
      ),
    ];
  }

  function leave() {
    island.classList.remove("is-in");
    if (reduceMotion) {
      running = [island.animate([{ opacity: 1, translate: "-50% 0" }, { opacity: 0, translate: "-50% 0" }], { duration: 200 })];
      return;
    }

    running = [
      // Labels blur away first
      ...items.map((item) =>
        item.animate(
          [
            { opacity: 1, filter: "blur(0px)", scale: 1 },
            { opacity: 0, filter: "blur(8px)", scale: 0.8 },
          ],
          { duration: 200, easing: "ease-in", fill: "forwards" }
        )
      ),

      // The pill pulls back into a droplet
      pill.animate(
        [
          { offset: 0, maxWidth: "48rem" },
          { offset: 0.55, maxWidth: "3.35rem" },
          { offset: 1, maxWidth: "3.35rem" },
        ],
        { duration: 550, easing: "cubic-bezier(0.4, 0, 0.6, 1)", fill: "forwards" }
      ),

      // The droplet hops, then drops below the screen
      island.animate(
        [
          { offset: 0, translate: "-50% 0", scale: "1 1", opacity: 1 },
          { offset: 0.45, translate: "-50% 0", scale: "1 1", opacity: 1 },
          { offset: 0.6, translate: "-50% -14%", scale: "0.92 1.08" },
          { offset: 1, translate: "-50% 210%", scale: "0.5 0.5", opacity: 0 },
        ],
        { duration: 550, easing: EASE_IN, fill: "forwards" }
      ),
    ];
  }

  function setShown(next) {
    if (next === shown) return;
    shown = next;
    stopRunning();
    if (shown) enter();
    else leave();
  }

  function update() {
    // Keep it on screen while a keyboard user is inside it
    if (island.contains(document.activeElement)) {
      setShown(true);
      return;
    }

    const y = window.scrollY;
    if (!shown && y > SHOW_AFTER) setShown(true);
    else if (shown && y < HIDE_BEFORE) setShown(false);
  }

  window.addEventListener("scroll", update, { passive: true });

  // Tabbing into the nav brings it up even at the top of the page
  island.addEventListener("focusin", () => setShown(true));
  island.addEventListener("focusout", () => requestAnimationFrame(update));

  // Handles a page that loads part-way down, such as a link to #sources-h
  update();
}
