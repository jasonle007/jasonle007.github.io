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
  for (const part of document.querySelectorAll(".block:not(#projects), .project, .saying, .foot")) {
    part.classList.add("reveal");
    watcher.observe(part);
  }
}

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
