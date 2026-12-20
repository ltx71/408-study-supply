/* 概念图解 · 用 SVG 现场画出可读的小原理图；不引用外部图片。
 * © 2026 罗天祥
 */
let uid = 0;

const svg = (inner, accent, extra = "") => {
  const id = "dg" + (++uid);
  return `<svg class="concept-diagram" viewBox="0 0 260 150" role="img" aria-hidden="true" ${extra}>
    <defs>
      <linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${accent}" stop-opacity=".32"/>
        <stop offset="1" stop-color="${accent}" stop-opacity=".04"/>
      </linearGradient>
      <radialGradient id="${id}-r" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="${accent}" stop-opacity=".55"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
      <marker id="${id}-a" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M1 1l5 3-5 3" fill="none" stroke="${accent}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
      </marker>
    </defs>
    <rect x="1" y="1" width="258" height="148" rx="18" fill="${id}-g" stroke="${accent}" stroke-opacity=".26"/>
    <g fill="none" stroke="${accent}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${inner.replaceAll("__ID__", id)}</g>
  </svg>`;
};

const dot = (x, y, r = 2.6, fill = "currentColor") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="none"/>`;
const arrow = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" marker-end="url(#__ID__-a)"/>`;

export function diagramSvg(kind, accent = "#7fe3d4") {
  const a = accent;
  switch (kind) {
    case "layers":
      return svg(`
        <path d="M130 22L220 55L130 88L40 55Z" fill="${a}" fill-opacity=".14"/>
        <path d="M40 72L130 105L220 72" opacity=".75"/>
        <path d="M40 90L130 123L220 90" opacity=".45"/>
        <path d="M130 22L220 55L130 88L40 55Z"/>
        ${dot(130, 55, 4)}`, a);
    case "flow":
      return svg(`
        <rect x="20" y="52" width="54" height="38" rx="10"/><rect x="103" y="52" width="54" height="38" rx="10"/><rect x="186" y="52" width="54" height="38" rx="10"/>
        <path d="M76 71h22M159 71h22"/><path d="M92 65l8 6-8 6M175 65l8 6-8 6"/>
        <circle cx="47" cy="38" r="3" fill="${a}" stroke="none"/><circle cx="130" cy="38" r="3" fill="${a}" stroke="none"/><circle cx="213" cy="38" r="3" fill="${a}" stroke="none"/>`, a);
    case "graph":
      return svg(`
        <path d="M54 92L96 44L148 66L202 38M54 92L118 110L148 66M118 110L196 96L202 38M96 44L148 66"/>
        ${dot(54, 92, 5)}${dot(96, 44, 5)}${dot(148, 66, 5)}${dot(202, 38, 5)}${dot(118, 110, 5)}${dot(196, 96, 5)}`, a);
    case "curve":
      return svg(`
        <path d="M34 116V26M34 116H234" opacity=".6"/>
        <path d="M44 92C74 30 104 30 130 74S190 112 226 56" stroke-width="2.4"/>
        <path d="M130 74L168 46" stroke-dasharray="4 5" opacity=".7"/>
        ${dot(130, 74, 4)}${dot(168, 46, 2.5)}`, a);
    case "timeline":
      return svg(`
        <path d="M28 82H232" stroke-width="2"/>
        ${[52, 94, 136, 178, 216].map((x, i) => `<circle cx="${x}" cy="82" r="${i === 2 ? 7 : 4}" fill="${a}" fill-opacity="${i === 2 ? ".7" : ".25"}"/>`).join("")}
        <path d="M52 82V52M94 82V42M136 82V32M178 82V42M216 82V52" opacity=".45"/>
        <path d="M40 112C90 126 160 126 220 108" opacity=".5" stroke-dasharray="3 6"/>`, a);
    case "circuit":
      return svg(`
        <path d="M42 46H150V74M42 46V98H74M182 44H218V98H154M42 98H74M154 98H218M150 44H182" />
        <circle cx="196" cy="71" r="14"/><path d="M196 59v24M190 63l12 16" />
        <path d="M86 98h14M100 98v24M86 122h28" />
        ${dot(42, 72, 3)}${dot(150, 72, 3)}`, a);
    case "balance":
      return svg(`
        <path d="M130 42V106M96 112H164"/><path d="M62 52H198"/><path d="M62 52L44 82H80ZM198 52L180 82H216Z"/>
        <path d="M64 42L62 52M196 42L198 52" opacity=".5"/>
        ${dot(100, 38, 5)}${dot(160, 38, 5)}`, a);
    case "cell":
      return svg(`
        <path d="M130 18C190 18 228 48 228 78S188 132 130 132 32 110 32 78 72 18 130 18Z" fill="${a}" fill-opacity=".07"/>
        <path d="M130 18C190 18 228 48 228 78S188 132 130 132 32 110 32 78 72 18 130 18Z"/>
        <circle cx="130" cy="74" r="22" fill="${a}" fill-opacity=".16"/><circle cx="130" cy="74" r="7" fill="${a}" fill-opacity=".5"/>
        <ellipse cx="78" cy="78" rx="16" ry="9" transform="rotate(-28 78 78)" fill="${a}" fill-opacity=".24"/>
        <ellipse cx="182" cy="84" rx="17" ry="9" transform="rotate(24 182 84)" fill="${a}" fill-opacity=".24"/>
        <path d="M98 104l10-5M109 99l10 5M160 108l9-6M169 102l9 6" opacity=".7"/>`, a);
    case "globe":
      return svg(`
        <circle cx="130" cy="76" r="52"/><ellipse cx="130" cy="76" rx="22" ry="52"/><ellipse cx="130" cy="76" rx="42" ry="52"/>
        <path d="M78 76H182M84 52H176M84 100H176"/><path d="M130 24v104" opacity=".4"/>
        <path d="M178 40L208 28" stroke-dasharray="4 4"/>${dot(208, 28, 5)}${dot(66, 116, 3)}`, a);
    case "map":
      return svg(`
        <path d="M34 56C72 28 96 68 132 48S190 26 226 48M34 88C70 62 100 100 140 82S196 60 226 82M34 116C80 96 102 120 144 108S198 90 226 108" opacity=".5"/>
        <path d="M52 106C82 86 96 76 122 62S160 36 184 34" stroke-width="2.4" stroke-dasharray="5 5"/>
        ${dot(184, 34, 5)}${dot(52, 106, 4)}`, a);
    case "grid":
      return svg(`
        <g>${[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) => `<rect x="${44 + c * 34}" y="${32 + r * 22}" width="29" height="17" rx="4" fill="${a}" fill-opacity="${(r + c) % 4 === 0 ? ".34" : ".06"}"/>`).join("")).join("")}</g>`, a);
    case "helix":
      return svg(`
        <path d="M62 24C130 42 130 66 62 84S130 126 198 132M198 24C130 42 130 66 198 84S130 126 62 132" />
        <path d="M86 34v18M110 46v15M138 56v12M162 47v15M186 35v17M86 115v-13M110 106v-13M138 98v-13M162 107v-13M186 116v-14" opacity=".6"/>
        ${dot(62, 24, 4)}${dot(198, 24, 4)}`, a);
    case "wave":
      return svg(`
        <path d="M28 76C56 28 84 28 112 76S168 124 196 76S226 46 238 58" stroke-width="2.2"/>
        <path d="M28 92C56 56 84 56 112 92S168 128 196 92" opacity=".45"/>
        <path d="M28 60C56 44 84 44 112 60" opacity=".3"/>
        ${dot(112, 76, 4)}${dot(196, 76, 4)}`, a);
    case "memory":
      return svg(`
        <rect x="34" y="34" width="78" height="80" rx="8" fill="${a}" fill-opacity=".1"/><rect x="122" y="34" width="42" height="80" rx="8" fill="${a}" fill-opacity=".05"/>
        <rect x="174" y="34" width="52" height="36" rx="8" fill="${a}" fill-opacity=".18"/><rect x="174" y="78" width="52" height="36" rx="8" fill="${a}" fill-opacity=".08"/>
        ${[0, 1, 2].map((i) => `<path d="M48 ${50 + i * 18}h50" opacity=".5"/>`).join("")}
        <path d="M112 74h10M164 74h10" opacity=".7"/>`, a);
    case "wheel":
      return svg(`
        <circle cx="130" cy="76" r="46"/><circle cx="130" cy="76" r="22"/>
        ${[0, 1, 2, 3, 4, 5, 6].map((i) => { const t = (i / 7) * Math.PI * 2 - Math.PI / 2; return `<path d="M130 76L${(130 + Math.cos(t) * 46).toFixed(1)} ${(76 + Math.sin(t) * 46).toFixed(1)}" opacity=".55"/>`; }).join("")}
        ${[0, 1, 2, 3, 4, 5, 6].map((i) => { const t = (i / 7) * Math.PI * 2 - Math.PI / 2; return dot((130 + Math.cos(t) * 46).toFixed(1), (76 + Math.sin(t) * 46).toFixed(1), 4); }).join("")}`, a);
    case "block":
      return svg(`
        <path d="M70 68l38-22 38 22-38 22zM70 68v38l38 22V90M146 68v38l-38 22" fill="${a}" fill-opacity=".12"/>
        <path d="M126 34l30-17 30 17-30 17zM126 34v30l30 17V51M186 34v30l-30 17" opacity=".65"/>
        <path d="M52 40l14-8 14 8-14 8zM52 40v14l14 8V48" opacity=".4"/>`, a);
    case "field":
      return svg(`
        <circle cx="72" cy="76" r="12" fill="${a}" fill-opacity=".3"/><circle cx="188" cy="76" r="12" fill="${a}" fill-opacity=".1"/>
        <path d="M84 76C104 42 156 42 176 76M84 76C104 110 156 110 176 76M84 66C100 28 160 28 176 66M84 86C100 124 160 124 176 86" opacity=".55"/>
        <path d="M126 46c-8 14-8 46 0 60M138 46c8 14 8 46 0 60" opacity=".35" stroke-dasharray="4 5"/>
        <path d="M100 60l10 4-4 9M160 92l-10-4 4-9" opacity=".8"/>`, a);
    case "network":
      return svg(`
        <path d="M130 76L66 42M130 76L194 42M130 76L66 110M130 76L194 110M130 76L130 26M130 76L130 126"/>
        ${dot(130, 76, 7)}${dot(66, 42, 4)}${dot(194, 42, 4)}${dot(66, 110, 4)}${dot(194, 110, 4)}${dot(130, 26, 4)}${dot(130, 126, 4)}`, a);
    case "spectrum":
      return svg(`
        <defs><linearGradient id="__ID__-s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${a}" stop-opacity=".85"/><stop offset=".5" stop-color="${a}" stop-opacity=".28"/><stop offset="1" stop-color="${a}" stop-opacity=".06"/></linearGradient></defs>
        <rect x="34" y="54" width="192" height="38" rx="10" fill="url(#__ID__-s)"/>
        ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${52 + i * 26} 54v38" opacity=".3"/>`).join("")}
        <path d="M34 108h192M54 116h44M118 116h66M204 116h22" opacity=".45"/>`, a);
    case "orbit":
    default:
      return svg(`
        <circle cx="130" cy="76" r="18" fill="${a}" fill-opacity=".25"/><circle cx="130" cy="76" r="7" fill="${a}" fill-opacity=".8"/>
        <ellipse cx="130" cy="76" rx="74" ry="34"/><ellipse cx="130" cy="76" rx="48" ry="52" transform="rotate(58 130 76)"/>
        ${dot(204, 76, 5)}${dot(88, 42, 4)}${dot(168, 116, 4)}${dot(102, 112, 3)}`, a);
  }
}

/* 给概念卡生成一个可自测的图解区 */
export function conceptFigure(concept, accent) {
  return diagramSvg(concept.diagram || "orbit", accent);
}
