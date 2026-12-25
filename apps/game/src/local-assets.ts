import { assetUrl, registerLocalGameAssets } from "./asset-url";

export { registerLocalGameAssets };

function rewriteCssUrls(value: string): string {
  return value.replace(
    /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi,
    (match, double, single, bare) => {
      const reference = String(double ?? single ?? bare).trim();
      const localUrl = localAssetUrl(reference);
      return localUrl ? `url("${localUrl}")` : match;
    },
  );
}

function localAssetUrl(reference: string): string | undefined {
  const resolved = assetUrl(reference);
  return resolved.startsWith("blob:") ? resolved : undefined;
}

function patchElement(element: Element) {
  for (const attribute of ["src", "href", "poster"]) {
    const value = element.getAttribute(attribute);
    if (!value) continue;
    const localUrl = localAssetUrl(value);
    if (localUrl && value !== localUrl) element.setAttribute(attribute, localUrl);
  }
  const style = element.getAttribute("style");
  if (style) {
    const rewritten = rewriteCssUrls(style);
    if (rewritten !== style) element.setAttribute("style", rewritten);
  }
}

function patchRule(rule: CSSRule) {
  if ("style" in rule) {
    const style = (rule as CSSStyleRule | CSSFontFaceRule).style;
    for (let index = 0; index < style.length; index += 1) {
      const property = style.item(index);
      const value = style.getPropertyValue(property);
      const rewritten = rewriteCssUrls(value);
      if (rewritten !== value)
        style.setProperty(property, rewritten, style.getPropertyPriority(property));
    }
  }
  if ("cssRules" in rule) {
    const nested = (rule as CSSGroupingRule).cssRules;
    for (const child of nested) patchRule(child);
  }
}

function patchStyleSheets() {
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) patchRule(rule);
    } catch {
      // Cross-origin stylesheets cannot be inspected; app stylesheets are same-origin.
    }
  }
}

const watchedStylesheets = new WeakSet<HTMLLinkElement>();
function watchStylesheets(root: ParentNode) {
  const links = [
    ...(root instanceof HTMLLinkElement ? [root] : []),
    ...root.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
  ];
  for (const link of links) {
    if (watchedStylesheets.has(link)) continue;
    watchedStylesheets.add(link);
    link.addEventListener("load", patchStyleSheets);
  }
}

/** Repoint CSS and static markup references after the user selects local assets. */
export function applyLocalAssetReferences() {
  const patchTree = (root: ParentNode) => {
    if (root instanceof Element) patchElement(root);
    root.querySelectorAll("[src], [href], [poster], [style]").forEach(patchElement);
  };
  patchTree(document);
  watchStylesheets(document);
  patchStyleSheets();

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes" && record.target instanceof Element) {
        patchElement(record.target);
        continue;
      }
      for (const node of record.addedNodes) {
        if (node instanceof Element) {
          patchTree(node);
          watchStylesheets(node);
        }
      }
    }
    patchStyleSheets();
  });
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["src", "href", "poster", "style"],
  });
  document
    .querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')
    .forEach((link) => link.addEventListener("load", patchStyleSheets));
}
