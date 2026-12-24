const CSS = { purge: "purge.css", "all-tab": "alltab.css", ads: "ads.css" };

const iconPaths = (on) =>
  Object.fromEntries(
    [16, 32, 48, 128].map((s) => [s, `/images/icon-${s}${on ? "" : "-off"}.png`])
  );

async function applyCss(id, on) {
  const has = (await browser.scripting.getRegisteredContentScripts({ ids: [id] })).length > 0;
  if (on && !has)
    await browser.scripting.registerContentScripts([
      {
        id,
        css: [CSS[id]],
        matches: browser.runtime.getManifest().permissions.filter((p) => p.includes("://")),
        runAt: "document_start",
      },
    ]);
  else if (!on && has) await browser.scripting.unregisterContentScripts({ ids: [id] });
}

async function apply(id, on) {
  if (id in CSS) return applyCss(id, on);
  await browser.declarativeNetRequest.updateEnabledRulesets(
    on ? { enableRulesetIds: [id] } : { disableRulesetIds: [id] }
  );
  if (id === "ruleset") {
    await applyCss("ads", on); // sponsored results are hidden while the switch is on
    await browser.browserAction.setIcon({ path: iconPaths(on) });
  }
}

// Stylesheets are registered at runtime, so they have no manifest default: the switch (for ads.css)
// and purge default on here until the user saves a choice. Only these keys: 1.x left an `enabled` key
// behind, and applying it throws before the rest is restored.
browser.runtime.onInstalled.addListener(async () => {
  const saved = await browser.storage.local.get(["ruleset", "minus-ai", "purge", "all-tab"]);
  for (const [id, on] of Object.entries({ ruleset: true, purge: true, ...saved })) await apply(id, on);
});

browser.runtime.onStartup.addListener(async () => {
  const enabled = await browser.declarativeNetRequest.getEnabledRulesets();
  if (!enabled.includes("ruleset")) browser.browserAction.setIcon({ path: iconPaths(false) });
});

browser.runtime.onMessage.addListener((msg) =>
  "id" in msg
    ? browser.storage.local.set({ [msg.id]: msg.on }).then(() => apply(msg.id, msg.on))
    : browser.declarativeNetRequest.getEnabledRulesets()
);
