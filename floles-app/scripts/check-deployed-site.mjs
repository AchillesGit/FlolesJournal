const base = new URL(
  process.argv[2] || "https://achillesgit.github.io/FlolesJournal/",
);
if (!base.pathname.endsWith("/")) base.pathname += "/";
if (
  base.origin !== "https://achillesgit.github.io" ||
  base.pathname !== "/FlolesJournal/"
)
  throw Error("Unexpected Pages target");
let last;
for (let attempt = 0; attempt < 6; attempt++) {
  try {
    const response = await fetch(base, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw Error("Pages HTTP " + response.status);
    const html = await response.text();
    if (!/<title>\s*Die Floles\s*<\/title>/.test(html))
      throw Error("Floles document title missing");
    const script = html.match(/<script[^>]+src="([^"]+)"/);
    if (!script) throw Error("Application script missing");
    const asset = new URL(script[1], base);
    if (
      asset.origin !== base.origin ||
      !asset.pathname.startsWith("/FlolesJournal/assets/")
    )
      throw Error("Invalid asset base path");
    const assetResponse = await fetch(asset, {
      method: "HEAD",
      signal: AbortSignal.timeout(10000),
    });
    if (!assetResponse.ok) throw Error("Application asset unavailable");
    const manifestResponse = await fetch(
      new URL("manifest.webmanifest", base),
      { signal: AbortSignal.timeout(10000) },
    );
    if (!manifestResponse.ok) throw Error("PWA manifest unavailable");
    const manifest = await manifestResponse.json();
    if (manifest.name !== "Die Floles" || manifest.display !== "standalone")
      throw Error("Invalid Floles PWA manifest");
    console.log(
      "Published Floles document, asset base path and PWA manifest verified: " +
        base.href,
    );
    process.exit(0);
  } catch (error) {
    last = error;
    if (attempt < 5) await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}
throw last;
