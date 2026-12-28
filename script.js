const root = document.documentElement;

// Greek key at the top fills as you scroll.
function showProgress() {
  const distance = root.scrollHeight - innerHeight;
  root.style.setProperty("--progress", distance > 0 ? Math.min(scrollY / distance, 1) : 0);
}
addEventListener("scroll", showProgress, { passive: true });
addEventListener("resize", showProgress);
showProgress();

// Sections appear as they come into view.
if ("IntersectionObserver" in window) {
  root.classList.add("js");
  const watcher = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("seen");
      watcher.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -12% 0px" });
  for (const part of document.querySelectorAll(".block, .saying, .foot")) {
    part.classList.add("reveal");
    watcher.observe(part);
  }
}

// Dropdowns slide open and shut, uncovering the text as they go. A click midway turns them around.
const still = matchMedia("(prefers-reduced-motion: reduce)");
for (const role of document.querySelectorAll("details.role")) {
  const panel = role.querySelector(".panel");
  let slide;
  role.querySelector("summary").addEventListener("click", (event) => {
    if (still.matches) return;
    event.preventDefault();
    const opening = !role.open || role.classList.contains("closing");
    const from = role.open ? panel.offsetHeight : 0;
    slide?.cancel();
    role.open = true;
    role.classList.toggle("closing", !opening);
    panel.style.overflow = "hidden";
    slide = panel.animate({ height: [`${from}px`, `${opening ? panel.scrollHeight : 0}px`] }, { duration: 450, easing: "cubic-bezier(.25, .7, .25, 1)" });
    slide.onfinish = () => {
      role.open = opening;
      role.classList.remove("closing");
      panel.style.overflow = "";
    };
  });
}

// A link to a project opens its dropdown.
function openTarget() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches("details")) { target.open = true; target.scrollIntoView(); }
}
addEventListener("hashchange", openTarget);
openTarget();

// Photos open larger on the page. Without JavaScript the link opens the image itself.
const viewer = document.querySelector(".viewer");
if (viewer.showModal) {
  for (const link of document.querySelectorAll(".photos a")) {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const photo = viewer.querySelector("img");
      photo.src = link.href;
      photo.alt = link.querySelector("img").alt;
      viewer.querySelector("figcaption").textContent = link.dataset.caption;
      viewer.showModal();
    });
  }
  viewer.addEventListener("click", (event) => { if (event.target === viewer) viewer.close(); });
}

// Quotes slide right to left every 7 seconds. Dots, swiping and a pause button control them.
const saying = document.querySelector(".saying");
const track = saying.querySelector(".quote-track");
const controls = saying.querySelector(".quote-controls");
// Six quotes a week from quotes.js, changing every Monday. The six in the page are the first week's set.
const perWeek = 6;
const now = new Date();
const monday = Math.floor((now.getTime() / 6e4 - now.getTimezoneOffset()) / 1440 - 4); // days since Monday 5 January 1970, local time
const weeks = Math.floor((window.quotePool ?? []).length / perWeek);
const week = weeks ? Math.floor(monday / 7) % weeks : 0;
if (weeks) {
  track.replaceChildren(...quotePool.slice(week * perWeek, (week + 1) * perWeek).map(({ text, author, work, where }) => {
    const quote = document.createElement("blockquote"), line = document.createElement("p"), source = document.createElement("footer");
    line.textContent = text;
    source.append(author + ", ");
    if (work) { const title = document.createElement("cite"); title.textContent = work; source.append(title); }
    if (where) source.append((work ? ", " : "") + where);
    quote.append(line, source);
    return quote;
  }));
}
const quotes = [...track.children];
const firstAgain = quotes[0].cloneNode(true); // lets the last quote carry on leftward to the first
firstAgain.setAttribute("aria-hidden", "true");
track.append(firstAgain);
let current = 0, paused = false, timer;

function addButton(className, label, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", () => action(button));
  controls.append(button);
  return button;
}
const dots = quotes.map((quote, i) => addButton("dot", `Quote ${i + 1} of ${quotes.length}, ${quote.querySelector("footer").textContent.split(",")[0]}`, () => show(i)));
addButton("pause", "Pause quotes", (button) => {
  paused = !paused;
  button.classList.toggle("stopped", paused);
  button.setAttribute("aria-label", paused ? "Play quotes" : "Pause quotes");
  schedule();
});

function show(index) {
  if (still.matches) index %= quotes.length; // no slide, so nothing would jump back from the copy
  current = index;
  track.style.transform = `translateX(${-100 * index}%)`;
  dots.forEach((dot, i) => dot.setAttribute("aria-current", i === index % quotes.length));
  schedule();
}
track.addEventListener("transitionend", () => {
  if (current < quotes.length) return;
  track.style.transition = "none"; // jump from the copy to the real first quote, unseen
  show(0);
  track.offsetWidth;
  track.style.transition = "";
});
function schedule() {
  clearTimeout(timer);
  if (paused || still.matches || document.hidden || saying.matches(":hover") || saying.querySelector(":focus-visible")) return;
  timer = setTimeout(() => show(Math.min(current + 1, quotes.length)), 7000);
}
for (const name of ["mouseenter", "mouseleave", "focusin", "focusout"]) saying.addEventListener(name, () => setTimeout(schedule));
document.addEventListener("visibilitychange", schedule);
still.addEventListener("change", schedule);

let touchX;
track.addEventListener("touchstart", (event) => { touchX = event.changedTouches[0].clientX; }, { passive: true });
track.addEventListener("touchend", (event) => {
  const moved = event.changedTouches[0].clientX - touchX;
  if (moved < -50) show(Math.min(current + 1, quotes.length));
  if (moved > 50) show((current + quotes.length - 1) % quotes.length);
}, { passive: true });
controls.hidden = false;
saying.classList.add("quotes-ready");
show(0);

// Escape hides a hover bubble until the pointer or focus moves to something else.
addEventListener("keydown", (event) => { if (event.key === "Escape") root.classList.add("no-tips"); });
for (const name of ["mouseover", "focusin"]) addEventListener(name, () => root.classList.remove("no-tips"));

// The sun turns the site dark and becomes a moon. The choice is remembered on this device.
const sky = document.querySelector(".sky");
function setTheme(dark) {
  if (dark) root.dataset.theme = "dark"; else delete root.dataset.theme;
  sky.setAttribute("aria-pressed", dark);
  sky.dataset.tip = dark ? "Light mode" : "Dark mode";
  document.querySelector('meta[name="theme-color"]').content = dark ? "#1c1a18" : "#f6f6f5"; // the phone's browser bar matches the top bar
}
setTheme(root.dataset.theme === "dark");
sky.hidden = false;
sky.addEventListener("click", () => {
  const dark = root.dataset.theme !== "dark";
  try { localStorage.theme = dark ? "dark" : "light"; } catch {} // private windows may refuse storage
  if (document.startViewTransition && !still.matches) document.startViewTransition(() => setTheme(dark)); else setTheme(dark);
});

// Magnetic buttons: the nearest one within reach leans toward the mouse and sticks until it gets away.
const reach = 18, lean = 6; // pixels, a gentle pull
const magnets = [...document.querySelectorAll(".button, .sky")];
let stuck = null;
function stick(button, x = 0, y = 0) {
  if (stuck && stuck !== button) { stuck.classList.remove("stuck"); stuck.style.translate = ""; }
  stuck = button;
  if (!button) return;
  button.classList.add("stuck");
  button.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
}
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || still.matches) return stick(null);
    let best = null;
    for (const button of magnets) {
      const box = button.getBoundingClientRect();
      if (!box.width) continue;
      // Measure from where the button rests, not from where it has been pulled to.
      const [nowX, nowY = 0] = getComputedStyle(button).translate.split(" ").map((n) => parseFloat(n) || 0);
      const dx = event.clientX - (box.left - nowX + box.width / 2), dy = event.clientY - (box.top - nowY + box.height / 2);
      const gap = Math.hypot(Math.max(Math.abs(dx) - box.width / 2, 0), Math.max(Math.abs(dy) - box.height / 2, 0));
      if (gap <= reach && (!best || gap < best.gap)) best = { button, gap, x: lean * dx / (box.width / 2 + reach), y: lean * dy / (box.height / 2 + reach) };
    }
    if (best) stick(best.button, best.x, best.y); else stick(null);
  }, { passive: true });
  addEventListener("scroll", () => stick(null), { passive: true });
  root.addEventListener("pointerleave", () => stick(null));
}
