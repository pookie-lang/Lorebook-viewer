# 📖 World Info Viewer — SillyTavern Extension

A panel inside SillyTavern to browse, search and filter your world info entries.
Shows each entry's keywords, position, strategy, depth and content at a glance.
Includes a built-in Reference tab explaining what position, depth and strategy mean.

---

## Installation (via ST Extensions menu)

SillyTavern can install third-party extensions directly from a GitHub URL.

1. Put these three files into a **public GitHub repository** (e.g. `yourname/SillyTavern-WorldInfo-Viewer`):
   - `manifest.json`
   - `index.js`
   - `style.css`

2. In SillyTavern, click the **Extensions** icon (stacked cubes) in the top bar.

3. Click **"Download Extensions & Assets"**.

4. In the **"Install extension from URL"** field, paste your GitHub repo URL:
   ```
   https://github.com/yourname/SillyTavern-WorldInfo-Viewer
   ```

5. Click **Install**. ST will clone the repo and load it automatically.

---

## Manual installation (no GitHub needed)

1. Copy the `SillyTavern-WorldInfo-Viewer` folder into:
   ```
   SillyTavern/public/scripts/extensions/third-party/
   ```

2. Restart SillyTavern (or reload the page).

3. Go to **Extensions → Manage Extensions** and enable **World Info Viewer**.

---

## Usage

- A **"World Info Viewer"** button appears at the top of your Extensions panel.
- Click it to open the viewer popup.
- Load a lorebook in ST first — the viewer reads whichever books are currently active.
- Use the search box and dropdowns to filter by position, strategy, or enabled state.
- Click any entry card to expand and read its full content.
- Switch to the **Reference** tab for explanations of position, depth and strategy.
- Click **↻** to refresh after switching lorebooks.

---

## Files

| File | Purpose |
|---|---|
| `manifest.json` | Tells ST the extension name, version and entry points |
| `index.js` | All extension logic — reads `world_info`, builds the UI, wires events |
| `style.css` | Panel styling, adapts to ST's SmartTheme CSS variables |
