const WEB = ["14", "web"];
const LABEL = "udm14WebLabel";
const KEEP = ["class", "style", "href", "dir", "role"];

const store = (k, v) => {
  try {
    return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v);
  } catch (e) {}
};

const links = () => [...document.querySelectorAll('[role="listitem"] > a')];

const tabs = () => links().filter((a) => a.offsetParent && a.innerText.trim());

const allLink = () =>
  links().find((a) => {
    const u = new URL(a.href, location.href);
    const q = u.searchParams;
    return u.pathname === "/search" && !q.get("udm") && !q.get("tbm");
  });

// Web goes right after All (shown or hidden by alltab.css), not where Google puts it (after Shopping).
function afterAll(item) {
  const all = allLink();
  if (all && all.parentElement !== item) all.parentElement.after(item);
}

// Google's own Web link, visible one first: usually hidden under More, but shown in the strip
// (after Shopping or last) where the strip has room, e.g. regions without a Shopping tab.
function webLink() {
  const all = [...document.querySelectorAll('a[href*="udm=web"]')].filter((a) => {
    try {
      return new URL(a.href).searchParams.get("udm") === "web";
    } catch (e) {}
  });
  return all.find((a) => a.offsetParent) || all[0] || null;
}

function strip(el) {
  for (const n of [el, ...el.querySelectorAll("*")])
    for (const { name } of [...n.attributes])
      if (!KEEP.includes(name)) n.removeAttribute(name);
}

function addWebTab() {
  const p = new URLSearchParams(location.search);
  const here = tabs();

  if (WEB.includes(p.get("udm"))) {
    const cur = here.find((a) => a.closest("[aria-current]") || a.querySelector("[aria-current]"));
    if (!cur) return false;
    store(LABEL, cur.innerText.trim());
    afterAll(cur.parentElement);
    return true;
  }

  if (!p.get("q") || document.querySelector("a[data-udm14]")) return true;
  const web = webLink();
  if (web && web.offsetParent) {
    if (web.parentElement.matches('[role="listitem"]')) afterAll(web.parentElement);
    return true;
  }
  if (!here.length) return false;

  const model = allLink() || here[0];

  const url = new URL("/search", location.origin);
  url.searchParams.set("q", p.get("q"));
  if (p.get("hl")) url.searchParams.set("hl", p.get("hl"));
  url.searchParams.set("udm", "14");

  const item = model.parentElement.cloneNode(true);
  strip(item);
  const a = item.querySelector("a");
  a.href = url.href;
  a.setAttribute("data-udm14", "");
  const text = [...a.querySelectorAll("*")].find((n) => !n.children.length && n.textContent.trim());
  (text || a).textContent = (web && web.innerText.trim()) || store(LABEL) || "Web";

  model.parentElement.after(item);
  return true;
}

function hideMinusAi() {
  for (const box of document.querySelectorAll('textarea[name="q"], input[name="q"]:not([type="hidden"])'))
    box.value = box.value.replace(/ -ai$/i, "");
}

browser.runtime.sendMessage({ enabled: true }).then((ids) => {
  if (ids.includes("minus-ai")) {
    hideMinusAi();
    addEventListener("pageshow", () => setTimeout(hideMinusAi));
  }
  if (ids.includes("ruleset")) {
    document.addEventListener("click", (e) => {
      if (e.target.closest('[data-lhsb="new"], [jscontroller="r8E4Ze"] [jsname="gGP3ve"], [jscontroller="r8E4Ze"] [jsaction*="|tKgsle"]')) {
        e.stopImmediatePropagation();
        e.preventDefault();
        const u = new URL(location.href);
        u.searchParams.set("udm", "50");
        location.href = u.href;
      }
    }, true);
  }
  if (!ids.includes("ruleset") || addWebTab()) return;
  const observer = new MutationObserver(() => addWebTab() && observer.disconnect());
  observer.observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(() => observer.disconnect(), 5000);
}, () => {});
