const CSS = { purge: "purge.css", "all-tab": "alltab.css" };

const iconPaths = (on) =>
  Object.fromEntries(
    [16, 32, 48, 128].map((s) => [s, `/images/icon-${s}${on ? "" : "-off"}.png`])
  );

async function apply(id, on) {
  if (id in CSS) {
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
    return;
  }
  await browser.declarativeNetRequest.updateEnabledRulesets(
    on ? { enableRulesetIds: [id] } : { disableRulesetIds: [id] }
  );
  if (id === "ruleset") await browser.browserAction.setIcon({ path: iconPaths(on) });
}

// purge has no manifest default (its stylesheet is registered at runtime), so it defaults on here
// until the user saves a choice.
browser.runtime.onInstalled.addListener(async () => {
  for (const [id, on] of Object.entries({ purge: true, ...(await browser.storage.local.get()) })) await apply(id, on);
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
