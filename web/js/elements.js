// 前四周期的前 20 种元素。质量数取一个指定核素，不表示相对原子质量。
const symbols="H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca".split(" ");
const mass=[1,4,7,9,11,12,14,16,19,20,23,24,27,28,31,32,35,40,39,40];
export const elements=Object.fromEntries(symbols.map((symbol,i)=>{
  const z=i+1;
  return [symbol.toLowerCase(),{symbol,name:"氢氦锂铍硼碳氮氧氟氖钠镁铝硅磷硫氯氩钾钙"[i],protons:z,neutrons:mass[i]-z,
    counts:[Math.min(z,2),Math.max(0,Math.min(z-2,8)),Math.max(0,Math.min(z-10,8)),Math.max(0,z-18)]}];
}));
export function picker(){
  return `<div class="element-grid" aria-label="前 20 号元素，省略中间过渡族">${Object.entries(elements).map(([id,e])=>
    `<button type="button" data-variant="${id}" title="${e.name}" aria-label="${e.protons} 号 ${e.name}" aria-pressed="${id==="na"}"><small>${e.protons}</small>${e.symbol}</button>`).join("")}</div>`;
}
