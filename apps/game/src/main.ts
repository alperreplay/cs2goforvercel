import "./home-popup.css";
import "./fonts.css";
import { applyLocalAssetReferences, registerLocalGameAssets } from "./local-assets";

const userAgent = navigator.userAgent;
const mobile =
  (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile ===
    true ||
  /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) ||
  // iPadOS can report a desktop Mac user agent.
  (/Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1);

function startGame(useLocalAssets: boolean) {
  if (useLocalAssets) applyLocalAssetReferences();
  void import("./app");
}

if (!mobile) {
  const root = document.querySelector<HTMLDivElement>("#app")!;
  root.innerHTML = `
    <section id="asset-start" role="dialog" aria-modal="true" aria-labelledby="asset-start-title">
      <div class="home-popup">
        <h2 id="asset-start-title">CHOOSE GAME FILES</h2>
        <p>The folder name does not matter. Select its top-level folder; nested web assets such as <code>models/maps/dust2-nav.json</code>, <code>audio</code>, and <code>icons</code> are read locally in this browser and never uploaded.</p>
        <p>Multiplayer still connects to the game&apos;s match servers. A Windows <code>.exe</code> or packed Steam <code>.vpk</code> folder cannot be run directly by a browser.</p>
        <input id="asset-folder" type="file" webkitdirectory multiple hidden aria-label="Choose game asset folder">
        <p id="asset-start-status" role="status" aria-live="polite"></p>
        <div class="home-popup-actions"><button id="asset-folder-button" type="button">SELECT FOLDER</button><button id="asset-online-button" type="button">USE ONLINE ASSETS</button></div>
      </div>
    </section>`;

  const input = document.querySelector<HTMLInputElement>("#asset-folder")!;
  const status = document.querySelector<HTMLParagraphElement>("#asset-start-status")!;
  document.querySelector<HTMLButtonElement>("#asset-folder-button")!.onclick = () => input.click();
  document.querySelector<HTMLButtonElement>("#asset-online-button")!.onclick = () =>
    startGame(false);
  input.onchange = () => {
    const files = Array.from(input.files ?? []);
    const result = registerLocalGameAssets(
      files.map((file) => ({ path: file.webkitRelativePath, file })),
    );
    if (!result.ok) {
      status.textContent =
        "That folder does not contain the web-ready asset tree. Choose the folder with models/maps/dust2-nav.json; raw Steam VPK archives are not supported.";
      input.value = "";
      return;
    }
    status.textContent = `Found ${result.count.toLocaleString()} local asset files. Starting without uploading them…`;
    startGame(true);
  };
  document.querySelector<HTMLButtonElement>("#asset-folder-button")!.focus();
} else {
  const message = "Mobile browsers are not supported. Please use a desktop computer to play CS2GO.";
  document.body.style.cssText = 'margin:0;background:#000;font-family:"Stratum2",sans-serif';
  document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
    <section id="home-panel" role="dialog" aria-modal="true" aria-labelledby="home-panel-title">
      <div class="home-popup"><div id="home-panel-content">
        <h2 id="home-panel-title">Browser not supported</h2>
        <p>${message}</p>
      </div><div class="home-popup-actions">
        <a id="home-panel-github" href="https://github.com/3kh0/cs2go">VIEW ON GITHUB</a>
      </div></div>
    </section>`;
  document.getElementById("home-panel-github")!.focus();
}
