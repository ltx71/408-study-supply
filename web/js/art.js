// Line illustrations for numbered experiment covers. No external assets.
const drawings={
 chemistry:'<circle cx="85" cy="67" r="13" fill="currentColor"/>'+[0,60,120].map((a,i)=>`<g transform="rotate(${a} 85 67)"><ellipse cx="85" cy="67" rx="66" ry="25"/><circle cx="${i===1?19:151}" cy="67" r="6" fill="white"/></g>`).join(""),
 crystal:'<path d="M85 11 144 42 85 72 26 42ZM26 42v57l59 29 59-29V42M85 72v56"/><path stroke-dasharray="4 5" d="M85 11v59l59 29M85 70 26 99"/>'+[[85,11],[144,42],[85,72],[26,42],[26,99],[85,128],[144,99]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="8" fill="white"/>`).join(""),
 chip:[0,1,2].map(i=>`<g transform="translate(0 ${i*24})"><path d="M17 43 85 10 153 43 85 76Z" fill="white" fill-opacity=".78"/><path d="M17 43v6l68 33 68-33v-6M85 76v6" fill="currentColor"/></g>`).reverse().join("")+'<path d="M56 43 85 29 114 43 85 57Z" fill="currentColor"/>',
 geography:'<circle cx="85" cy="68" r="53"/><ellipse cx="85" cy="68" rx="24" ry="53"/><ellipse cx="85" cy="68" rx="53" ry="18"/><ellipse transform="rotate(-28 85 68)" cx="85" cy="68" rx="79" ry="17" stroke-dasharray="6 5"/>',
 biology:'<path d="M52 14c0 53 66 56 66 110M117 14c0 53-66 56-66 110"/>'+[0,1,2,3,4,5,6].map((n)=>`<path d="M${53+9*Math.min(n,6-n)} ${20+16*n}h${62-18*Math.min(n,6-n)}"/>`).join(""),
 math:'<path d="M18 106h132M45 18v106M22 31c41 156 90 9 117-13"/><path stroke-dasharray="4 4" d="M80 110 150 20M114 67v39"/><circle cx="114" cy="67" r="8" fill="white"/>',
 network:'<rect x="17" y="15" width="44" height="28" rx="7"/><rect x="108" y="15" width="44" height="28" rx="7"/><path d="M39 43v79m91-79v79M40 52l86 19-8-9m10 16L43 96l8-10m-10 15 85 18-8-10"/>'
};
export function illustration(id){
 return `<svg viewBox="0 0 170 140" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">${drawings[id]||drawings.geography}</svg>`;
}
const glyphs=[
 "M12 20V10M4 20v-6a8 8 0 0 1 16 0v6M2 20h20M8 4l1-2m7 2-1-2",
 "M4 4h16v16H4ZM4 12h16M12 4v16",
 "M5 4v16h14V4H5Zm4 5h6m-6 4h4",
 "M12 2v5m-3 0h6l-1 4 6 8q0 3-3 3H7q-3 0-3-3l6-8-1-4M7 15h10",
 "M4 18q-1 3 2 2l4-4h4l4 4q3 1 2-3l-2-9q-1-2-4-2h-4Q6 6 6 9ZM8 10v4m-2-2h4m5-1h.5m2 2h.5",
 "M2 5h20v13H2ZM9 21h6M12 18v3M6 9l3 2-3 2m6 0h4"
];
export function stamp(key){
 const index=({school:0,kaoyan:2,game:4,general:5,lab:3})[key]??1;
 return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="${glyphs[index]}"/></svg>`;
}
