// Returning visitor: a champion, lane and full enemy team already stored.
const base = require("./shifts.config.cjs");
const tab = (name) => async (page) => { await page.getByRole("tab", { name }).click(); };
module.exports = {
  ...base,
  routes: ["/?returning"],
  storageState: "returning.state.json",
  flows: {
    "returning-tab-tier": { route: "/?returning", steps: tab("Tier list") },
    "returning-role-change": {
      route: "/?returning",
      steps: async (page) => {
        await page.locator("#result .hero").waitFor({ timeout: 45000 });
        await page.locator('#myRoles .role[data-r="top"]').click();
      },
    },
  },
};
