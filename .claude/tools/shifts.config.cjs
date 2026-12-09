// Config for shifts.cjs (fix-layout-shift skill). First-time visitor: empty localStorage.
//   CHROME_PATH="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" node shifts.cjs run shifts.config.cjs before
const tab = (name) => async (page) => { await page.getByRole("tab", { name }).click(); };
module.exports = {
  baseURL: "http://localhost:5177",
  routes: ["/"],
  network: "slow4g",
  settle: 3000,
  flows: {
    "tab-tier": { route: "/", steps: tab("Tier list") },
    "tab-patch": { route: "/", steps: tab("Patch notes") },
    "tab-games": { route: "/", steps: tab("My games") },
    "quick-pick": {
      route: "/",
      steps: async (page) => {
        await page.locator("#quick button").first().waitFor({ timeout: 30000 });
        await page.locator("#quick button").first().click();
      },
    },
  },
};
