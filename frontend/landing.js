const nav = document.querySelector(".nav");
const menu = nav.querySelector(".nav-toggle");
const links = document.getElementById(menu.getAttribute("aria-controls"));
const mobile = matchMedia("(max-width: 690px)");

function setMenu(open, restoreFocus = false) {
  menu.hidden = !mobile.matches;
  menu.setAttribute("aria-expanded", String(mobile.matches && open));
  links.hidden = mobile.matches && !open;
  if (restoreFocus) menu.focus();
}

setMenu(false);
mobile.addEventListener("change", () => setMenu(false, mobile.matches && links.contains(document.activeElement)));
menu.addEventListener("click", () => setMenu(links.hidden));
nav.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    event.preventDefault();
    setMenu(false, true);
  }
});
nav.addEventListener("focusout", (event) => {
  if (event.relatedTarget && !nav.contains(event.relatedTarget)) setMenu(false);
});
links.addEventListener("click", (event) => {
  const anchor = event.target.closest("a");
  if (!anchor || !mobile.matches) return;
  const section = anchor.hash && document.getElementById(anchor.hash.slice(1));
  if (section) {
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
  }
  setMenu(false);
});

const flow = document.querySelector("[data-flow]");
const steps = [...flow.querySelectorAll("details")];
const labels = [
  ["Signed document", "Private input · stays on your device"],
  ["Local proof", "Generated on your device · no PDF upload"],
  ["Reusable Pass", "Wallet eligibility · checked against a policy"],
];

function updateStage() {
  const active = steps.findIndex((step) => step.open);
  flow.querySelector("[data-stage-icon]").textContent = active < 0 ? "—" : `0${active + 1}`;
  flow.querySelector("[data-stage-title]").textContent = labels[active]?.[0] ?? "Select a step";
  flow.querySelector("[data-stage-note]").textContent = labels[active]?.[1] ?? "No wallet or document required";
}

for (const step of steps) step.addEventListener("toggle", updateStage);
updateStage();
flow.querySelector(".flow-display").hidden = false;

const visual = document.querySelector(".hero-visual");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function resetTilt() {
  visual.style.removeProperty("--tilt-x");
  visual.style.removeProperty("--tilt-y");
}

visual.addEventListener("pointermove", (event) => {
  if (reduceMotion.matches || event.pointerType !== "mouse") return;
  const rect = visual.getBoundingClientRect();
  visual.style.setProperty("--tilt-x", `${17 - 16 * (event.clientY - rect.top) / rect.height}deg`);
  visual.style.setProperty("--tilt-y", `${-25 + 20 * (event.clientX - rect.left) / rect.width}deg`);
});
visual.addEventListener("pointerleave", resetTilt);
reduceMotion.addEventListener("change", resetTilt);
