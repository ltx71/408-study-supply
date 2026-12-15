/* 本文件（答案群岛 / 答案群岛）代码、文案与视觉设计版权归 罗天祥 所有。© 2026 罗天祥 */
/**
 * 空间专属工具：科学计算器 / 终端 / 草坪沙盘 / 关系图。
 * 全部本地运行，不访问第三方。
 */
import { h, icon } from "./ui.js?v=20261214a";

function overlay(title, className, body, onClose) {
  const close = h("button", { class: "tool-close", type: "button", "aria-label": "关闭", onClick: () => {
    root.classList.add("is-closing");
    setTimeout(() => { root.remove(); if (onClose) onClose(); }, 180);
  } }, icon("close"));
  const root = h("div", { class: "tool-overlay" },
    h("section", { class: "tool-card " + (className || "") },
      h("header", { class: "tool-head" },
        h("div", null, h("div", { class: "eyebrow", text: "SPACE TOOL" }), h("h3", { text: title })),
        close
      ),
      body
    )
  );
  root.addEventListener("click", (event) => { if (event.target === root) close.click(); });
  document.body.appendChild(root);
  return root;
}

export function openCalculator() {
  let deg = true;
  const input = h("input", { class: "calc-display", type: "text", inputmode: "text", placeholder: "0", autocomplete: "off" });
  const history = h("div", { class: "calc-history" });
  const angle = h("button", { class: "calc-mini", type: "button", text: "DEG" });
  const result = h("div", { class: "calc-result", text: "0" });

  function calc(expr) {
    if (!expr.trim()) return "";
    let s = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/π/g, "PI").replace(/√/g, "sqrt");
    if (!/^[0-9+\-*/().,%\sA-Za-z]*$/.test(s)) throw new Error("只支持数字和函数");
    s = s.replace(/\bln\b/g, "ln").replace(/\blog\b/g, "log10").replace(/\bPI\b/g, "PI").replace(/\bE\b/g, "E");
    if (/[A-Za-z]/.test(s.replace(/sin|cos|tan|asin|acos|atan|log10|ln|sqrt|abs|PI|E/g, ""))) {
      throw new Error("不支持的符号");
    }
    const scope = {
      sin: (x) => Math.sin(deg ? x * Math.PI / 180 : x),
      cos: (x) => Math.cos(deg ? x * Math.PI / 180 : x),
      tan: (x) => Math.tan(deg ? x * Math.PI / 180 : x),
      asin: (x) => (deg ? 180 / Math.PI : 1) * Math.asin(x),
      acos: (x) => (deg ? 180 / Math.PI : 1) * Math.acos(x),
      atan: (x) => (deg ? 180 / Math.PI : 1) * Math.atan(x),
      log10: Math.log10, ln: Math.log, sqrt: Math.sqrt, abs: Math.abs,
      PI: Math.PI, E: Math.E,
    };
    const names = Object.keys(scope);
    const fn = new Function(...names, "return (" + s + ");");
    const value = fn(...names.map((name) => scope[name]));
    if (!Number.isFinite(value)) throw new Error("结果不是有限数");
    return String(Number(value.toPrecision(12)));
  }

  function update() {
    try {
      result.textContent = calc(input.value) || "0";
      result.classList.remove("is-error");
    } catch (error) {
      result.textContent = error.message;
      result.classList.add("is-error");
    }
  }

  function press(value) {
    if (value === "C") input.value = "";
    else if (value === "⌫") input.value = input.value.slice(0, -1);
    else if (value === "=") {
      const valueText = calc(input.value);
      if (valueText) {
        history.prepend(h("button", { class: "calc-history__item", type: "button", onClick: () => { input.value = valueText; update(); } }, h("small", { text: input.value }), h("b", { text: valueText })));
        input.value = valueText;
      }
    } else {
      input.value += value;
    }
    update();
    input.focus();
  }

  const keys = [
    ["DEG", "sin", "cos", "tan", "C"],
    ["ln", "log", "√", "^", "⌫"],
    ["7", "8", "9", "÷", "("],
    ["4", "5", "6", "×", ")"],
    ["1", "2", "3", "-", "%"],
    ["0", ".", "π", "+", "="],
  ];
  const keypad = h("div", { class: "calc-keys" });
  keys.flat().forEach((key) => {
    keypad.appendChild(h("button", {
      class: "calc-key" + (key === "=" ? " calc-key--eq" : "") + (["C", "⌫"].includes(key) ? " calc-key--warn" : "") + (["sin", "cos", "tan", "ln", "log", "√", "^", "π", "(", ")"].includes(key) ? " calc-key--fn" : ""),
      type: "button",
      text: key,
      onClick: () => {
        if (key === "DEG") {
          deg = !deg;
          angle.textContent = deg ? "DEG" : "RAD";
          return;
        }
        if (key === "sin") press("sin(");
        else if (key === "cos") press("cos(");
        else if (key === "tan") press("tan(");
        else if (key === "ln") press("ln(");
        else if (key === "log") press("log(");
        else if (key === "√") press("sqrt(");
        else press(key);
      },
    }));
  });

  input.addEventListener("input", update);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); press("="); }
  });
  angle.addEventListener("click", () => { deg = !deg; angle.textContent = deg ? "DEG" : "RAD"; update(); });

  const body = h("div", { class: "calc-body" },
    h("div", { class: "calc-top" }, input, angle),
    h("div", { class: "calc-result" }, result),
    keypad,
    h("div", { class: "calc-history-title", text: "历史 · 点击回填" }),
    history
  );
  const root = overlay("科学计算器", "tool-calc", body);
  setTimeout(() => input.focus(), 60);
  return root;
}

export function openTerminal() {
  const out = h("div", { class: "term-out" });
  const input = h("input", { class: "term-input", type: "text", placeholder: "输入 help", autocomplete: "off" });
  const line = h("div", { class: "term-line" }, h("span", { text: "guest@answer-isles:~$" }), input);
  const root = overlay("急诊终端", "tool-term", h("div", { class: "term-body" },
    h("div", { class: "term-out" }, out),
    line
  ));

  const write = (text, cls) => {
    const row = h("div", { class: "term-row" + (cls ? " " + cls : ""), text });
    out.appendChild(row);
    out.scrollTop = out.scrollHeight;
  };
  write("欢迎来到急救终端。输入 help 查看命令。", "muted");

  const commands = {
    help: "可用命令：help / javac / java / jvm / gc / ping / dns / ipconfig / backup / clear / exit",
    javac: "javac Main.java  →  生成 Main.class；源码是给人看的，字节码是给 JVM 看的。",
    java: "java Main  →  启动 JVM，加载类、执行 main。",
    jvm: "JVM = 类加载器 + 运行时数据区 + 执行引擎；栈管局部变量，堆管对象。",
    gc: "GC 主要回收不再可达的堆对象；不是“定时清空内存”。",
    ping: "正在 ping 127.0.0.1：网络层可达。若域名打不开，下一步查 DNS。",
    dns: "DNS 把域名解析成 IP。能 ping 通 IP、打不开网页，常见是 DNS/代理问题。",
    ipconfig: "IPv4: 192.168.1.x / 网关: 192.168.1.1 / DNS: 223.5.5.5",
    backup: "备份优先：系统盘、项目数据、数据库。没有备份的修复都是赌。",
    clear: "",
  };
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const value = input.value.trim();
    input.value = "";
    if (!value) return;
    write("guest@answer-isles:~$ " + value, "command");
    if (value === "exit") {
      root.querySelector(".tool-close").click();
      return;
    }
    if (value === "clear") {
      out.innerHTML = "";
      return;
    }
    write(commands[value] || ("未知命令：" + value + "。试试 help。"), commands[value] ? "" : "error");
  });
  setTimeout(() => input.focus(), 80);
  return root;
}

export function openLawn() {
  const plants = [
    { id: "sun", name: "向日葵", glyph: "☀", cost: 50 },
    { id: "pea", name: "豌豆", glyph: "●", cost: 100 },
    { id: "wall", name: "坚果", glyph: "▣", cost: 50 },
    { id: "ice", name: "寒冰", glyph: "❄", cost: 175 },
  ];
  let selected = plants[0];
  let sun = 150;
  const sunLabel = h("b", { class: "lawn-sun", text: "150" });
  const palette = h("div", { class: "lawn-palette" });
  const grid = h("div", { class: "lawn-grid" });
  const board = Array.from({ length: 15 }, () => null);

  function paint() {
    sunLabel.textContent = String(sun);
    palette.innerHTML = "";
    plants.forEach((plant) => {
      palette.appendChild(h("button", {
        class: "lawn-plant" + (selected.id === plant.id ? " is-on" : ""),
        type: "button",
        onClick: () => { selected = plant; paint(); },
      }, h("span", { text: plant.glyph }), h("small", { text: plant.name }), h("em", { text: plant.cost })));
    });
    grid.innerHTML = "";
    board.forEach((cell, i) => {
      grid.appendChild(h("button", {
        class: "lawn-cell" + (cell ? " has-plant" : ""),
        type: "button",
        title: cell ? "点击移除" : "点击种植",
        onClick: () => {
          if (cell) { board[i] = null; sun += Math.round(plants.find((p) => p.id === cell).cost / 2); }
          else if (sun >= selected.cost) { board[i] = selected.id; sun -= selected.cost; }
          paint();
        },
      }, h("span", { text: cell ? plants.find((p) => p.id === cell).glyph : "" })));
    });
  }

  const body = h("div", { class: "lawn-tool" },
    h("div", { class: "lawn-top" }, h("span", { text: "阳光" }), sunLabel, h("small", { text: "点格子摆植物，再点一次收回" })),
    palette,
    h("div", { class: "lawn-board-wrap" }, grid),
    h("div", { class: "lawn-actions" },
      h("button", { class: "btn btn--ghost btn--sm", type: "button", onClick: () => { sun = 150; board.fill(null); paint(); } }, icon("refresh"), h("span", { text: "重置" })),
      h("span", { text: "5 条草坪 · 每行都要有输出" })
    )
  );
  paint();
  return overlay("草坪夜班沙盘", "tool-lawn", body);
}

export function openGraph() {
  const svg = h("div", { class: "graph-tool" });
  svg.innerHTML = `
    <svg viewBox="0 0 520 300" role="img" aria-label="关系图">
      <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#9a7cf0"/></marker></defs>
      <g stroke="#9a7cf0" stroke-width="1.6" fill="none" marker-end="url(#arrow)">
        <path d="M100 80 L230 65"/><path d="M230 65 L390 95"/><path d="M100 80 L150 200"/>
        <path d="M230 65 L210 210"/><path d="M390 95 L330 220"/><path d="M150 200 L330 220"/>
      </g>
      <g fill="#161326" stroke="#c7b9ff" stroke-width="2">
        <circle cx="100" cy="80" r="26"/><circle cx="230" cy="65" r="26"/><circle cx="390" cy="95" r="26"/>
        <circle cx="150" cy="200" r="26"/><circle cx="210" cy="210" r="26"/><circle cx="330" cy="220" r="26"/>
      </g>
      <g fill="#f4efe3" font-family="monospace" font-size="13" text-anchor="middle">
        <text x="100" y="85">a</text><text x="230" y="70">b</text><text x="390" y="100">c</text>
        <text x="150" y="205">d</text><text x="210" y="215">e</text><text x="330" y="225">f</text>
      </g>
    </svg>`;
  return overlay("关系图实验室", "tool-graph", h("div", null,
    svg,
    h("p", { class: "tool-copy", text: "先看方向，再看是否有环；自反看自己，对称看回头，传递看向两条边的终点。" })
  ));
}

export function openTool(action) {
  if (action === "calculator") return openCalculator();
  if (action === "terminal") return openTerminal();
  if (action === "lawn") return openLawn();
  if (action === "graph") return openGraph();
  return null;
}
