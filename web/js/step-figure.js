// Text stays selectable and reflows on small screens.
const escape=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
export function stepFigure(subject){
 const {id,index,shape,parts}=subject;
 const dots=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
 let plot;
 if(id==="math"&&[0,1,2,4,6].includes(index)){
   plot='<path d="M44 10V112H297M50 110 Q170 110 290 14" fill="none" stroke="currentColor" stroke-width="2"/>';
   if(shape==="area")plot+=dots(8,i=>{const h=96*((i+1)/8)**2;return `<rect x="${50+30*i}" y="${110-h}" width="29" height="${h}" fill="#2cb6bb55" stroke="#218d98"/>`;});
   else plot+=index===1?'<path d="M75 124L290 38M106 124L290 14" stroke="#e78036" stroke-dasharray="6 3"/>':'<circle cx="170" cy="86" r="5" fill="#ffc26d"/><path d="M170 86V110" stroke="currentColor" stroke-dasharray="2 3"/>';
 }else if(id==="chip"){
   plot=dots(4,i=>`<path d="M60 ${84-i*20}l100 -25 100 25 -100 25Z" fill="${["#337e81","#55c6a8","#349bd7","#bcd4e0"][i]}" stroke="#c4fffb"/>`);
 }else if(id==="chemistry"&&[0,2,3].includes(index)){
   if(index===2)plot=[1,2].map((n,i)=>`<circle cx="160" cy="62" r="${n*25}" stroke="currentColor" fill="none" opacity=".58"/>`+dots(2-i,k=>`<circle cx="${160+(1-2*k)*n*25}" cy="62" r="4" fill="#f4b452"/>`)).join("")+'<text x="160" y="66" text-anchor="middle" fill="currentColor">Li</text>';
   if(index===3)plot=["Na","Mg","Si","Cl"].map((el,i)=>{
     const value=[.93,1.31,1.90,3.16][i],h=value*24;
     return `<rect x="${31+i*71}" y="${98-h}" width="45" height="${h}" fill="#5bbab9"/><g fill="currentColor" text-anchor="middle" font-size="13"><text x="${54+i*71}" y="${93-h}">${value}</text><text x="${54+i*71}" y="115">${el}</text></g>`;
   }).join("");
   if(!index)plot=dots(3,i=>`<g transform="translate(${ 60+100*i} 54)"><circle r="14" fill="#f4b452"/>${dots(i,k=>`<circle cx="${(k?1:-1)*12}" cy="-17" r="12" fill="#639fff"/>`)}<text y="46" fill="currentColor" text-anchor="middle">H-${i+1}</text></g>`);
 }
 if(id==="physics"&&index===1)plot=dots(2,j=>`<g transform="translate(0 ${32+j*54})"><path d="M${110-40*j} 0h${100+j*80}" stroke="currentColor" stroke-dasharray="4 3"/>${[-1,1].map(sign=>`<g transform="translate(${160+(50+j*40)*sign})"><circle r="12" fill="#e98952"/><path d="M${sign*14} 0h${sign*(j?16:64)}" stroke="#e98952" stroke-width="3"/></g>`).join("")}<text fill="currentColor" text-anchor="middle" y="-6" x="160">${j?"2r · F/4":"r · F"}</text></g>`);
 if(id==="datastruct"&&[2,15,17].includes(index)){
   const pts=index===15?[[160,18,"A"],[93,60,"B"],[228,60,"C"],[42,100,"D"],[133,100,"E"]]:index===17?[[160,18,"8"],[93,60,"4"],[228,60,"12"],[192,102,"10"]]:[[160,24,"8"],[89,88,"4"],[231,88,"12"]];
   plot=pts.map(([x,y,label],i)=>{const from=pts[i<3?0:index===17?2:1];return `<line x1="${from[0]}" y1="${from[1]}" x2="${x}" y2="${y}" stroke="currentColor"/>`;}).join("")+pts.map(([x,y,label])=>`<circle cx="${x}" cy="${y}" r="16" fill="#87d7cb"/><text x="${x}" y="${y+5}" text-anchor="middle" fill="#122835">${label}</text>`).join("");
 }
 if(subject.title==="并联电阻"||subject.title==="串联电路"){
   const parallel=subject.title==="并联电阻";
   const r=(x,y,n)=>`<rect x="${x-30}" y="${y-12}" width="60" height="24" rx="3" fill="#8edace"/><text x="${x}" y="${y+5}" text-anchor="middle" fill="#143649">${n} Ω</text>`;
   plot=`<path d="M151 106H34V23H286V106H168M151 90V122M168 97V115${parallel?"M34 65H286":""}" fill="none" stroke="currentColor" stroke-width="2"/>`+(parallel?r(160,23,6)+r(160,65,3):r(97,23,2)+r(223,23,4));
 }
 if(subject.title==="平抛运动")plot='<path d="M42 14H284M42 14V112H284" fill="none" stroke="currentColor" stroke-dasharray="5 3"/><path d="M42 14Q163 14 284 112" stroke="#1ea89a" fill="none" stroke-width="2"/>'+dots(5,i=>`<circle cx="${42+60.5*i}" cy="${14+98*i*i/16}" r="5" fill="#f59d4c"/>`);
 if(subject.title==="奇偶性与积分")plot=dots(48,i=>{
   const h=52*((i-23.5)/24)**3;
   return `<rect x="${16+i*6}" y="${62-Math.max(0,h)}" height="${Math.abs(h)}" width="6" fill="${h<0?"#e58170":"#41b6ae"}"/>`;
 })+'<path d="M12 62H308M160 2V122" stroke="currentColor"/>';
 if(id==="os"&&[1,3].includes(index)){
   const seq=index===1?"ABCABAA":"AAAABBC";
   plot=dots(7,i=>`<rect x="${20+i*40}" y="36" width="39" height="44" rx="5" fill="${({A:"#8de1da",B:"#ffd486",C:"#aabbff"})[seq[i]]}"/><text x="${40+i*40}" y="63" text-anchor="middle" fill="#10273e">${seq[i]}</text><text x="${20+i*40}" y="99" font-size="12" fill="currentColor">${i}</text>`)+'<text x="300" y="99" fill="currentColor" font-size="12">7</text>';
 }
 return `<figure class="step-fig concept-diagram">${plot?`<svg class="worked-plot" viewBox="0 0 320 124" aria-hidden="true">${plot}</svg>`:""}<ol>${parts.map((p,i)=>`<li><i>${i+1}</i>${escape(p.label)}</li>`).join("")}</ol></figure>`;
}
