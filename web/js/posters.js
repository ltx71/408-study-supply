/**
 * 本机空间海报（浏览器 localStorage）。
 * 只读取用户自己选择的本机图片，不上传服务器、不进入 GitHub / jar。
 * 图片版权由导入者负责；请使用自有、已授权或可合法使用的素材。
 * © 2026 罗天祥 · 代码版权归罗天祥所有。
 */
const KEY = "dsh408.posters.v1";

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch (e) {
    return {};
  }
}

function writeAll(map) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
    return true;
  } catch (e) {
    return false;
  }
}

export function getPoster(spaceId) {
  const map = readAll();
  return map[spaceId] || "";
}

export function removePoster(spaceId) {
  const map = readAll();
  delete map[spaceId];
  writeAll(map);
}

export function setPoster(spaceId, dataUrl) {
  const map = readAll();
  map[spaceId] = dataUrl;
  return writeAll(map);
}

/**
 * 读取图片并压缩到最多 1100px 宽的 JPEG，避免占满 localStorage。
 */
export function choosePoster(spaceId) {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.hidden = true;
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      if (!file) { input.remove(); resolve(""); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 1100;
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let data = "";
          try { data = canvas.toDataURL("image/jpeg", 0.78); } catch (e) { data = ""; }
          if (!data || data.length > 900000) {
            resolve("");
          } else if (!setPoster(spaceId, data)) {
            resolve("");
          } else {
            resolve(data);
          }
          input.remove();
        };
        img.onerror = () => { input.remove(); resolve(""); };
        img.src = String(reader.result || "");
      };
      reader.onerror = () => { input.remove(); resolve(""); };
      reader.readAsDataURL(file);
    });
    document.body.appendChild(input);
    input.click();
  });
}
