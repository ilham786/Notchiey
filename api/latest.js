export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");

  try {
    const ghRes = await fetch(
      "https://api.github.com/repos/ilham786/Notchiey/releases/latest",
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "Notchiey-Updater-Relay",
        },
      },
    );

    if (ghRes.ok) {
      const release = await ghRes.json();
      const manifestAsset = Array.isArray(release.assets)
        ? release.assets.find((a) => a && a.name === "latest.json")
        : null;

      if (manifestAsset && manifestAsset.browser_download_url) {
        const manRes = await fetch(manifestAsset.browser_download_url, {
          headers: { "User-Agent": "Notchiey-Updater-Relay" },
        });
        if (manRes.ok) {
          const jsonText = await manRes.text();
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          return res.status(200).send(jsonText);
        }
      }
    }

    const fallbackRes = await fetch(
      "https://github.com/ilham786/Notchiey/releases/latest/download/latest.json",
      { headers: { "User-Agent": "Notchiey-Updater-Relay" } },
    );
    if (fallbackRes.ok) {
      const txt = await fallbackRes.text();
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      return res.status(200).send(txt);
    }

    return res.status(502).json({ error: "Upstream latest.json unavailable" });
  } catch (err) {
    return res.status(502).json({ error: String(err?.message || err) });
  }
}
