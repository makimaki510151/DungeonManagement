/**
 * 見た目の差し替え口。
 * 絵文字のまま遊べる。画像にするときは SPRITES に id と URL を足す。
 * 例: slime: "assets/slime.png"
 * 同じ data-sprite を使う場所が、まとめてその画像になる。
 */

const SPRITES = {
  // slime: "assets/slime.png",
};

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

export function sprite(id, emoji, label, size = "sm") {
  const key = String(id || "unknown").replace(/[^a-z0-9_-]/gi, "") || "unknown";
  const art = SPRITES[key];
  const style = art ? ` style="--art:url('${esc(art)}')"` : "";
  return `<span class="sprite sprite-${size}${art ? " has-art" : ""}" data-sprite="${key}" role="img" aria-label="${esc(label)}"${style}><span class="sprite-glyph">${emoji || "·"}</span></span>`;
}
