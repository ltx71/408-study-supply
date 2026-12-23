// The order is also used by the wardrobe. Costume choice is independent of quiz scores.
export const outfits=[
 {id:"courier",name:"潮汐信使",line:"草帽、皮书包和一条沾着海风的橘色围巾。",tag:"初始",sky:"#467d92",light:"#98eae0",coat:0x116678,trim:0xffaf31,hat:0xffb431,belt:0x713a2a},
 {id:"ram",name:"瑞羊迎春",line:"一对盘金角，帽檐藏着梅花。转过身，看看背后的灯笼。",tag:"羊年限定",sky:"#9f2434",light:"#ffd794",coat:0xd02332,trim:0xffc34f,hat:0xfff2d1,belt:0x8c1934},
 {id:"fox",name:"枫林小狐",line:"赤色尖耳探出树丛，白尾巴跟着脚步摇晃。",tag:"森林",sky:"#934225",light:"#ffcf89",coat:0x346349,trim:0xffcb68,hat:0xf47831,belt:0x623425},
 {id:"star",name:"摘星学徒",line:"把星光缀在帽尖，背上一弯金色的月牙。",tag:"星夜",sky:"#413885",light:"#abaaff",coat:0x533895,trim:0xffd875,hat:0x45307d,belt:0x2e2360},
 {id:"dive",name:"珊瑚潜航员",line:"黄铜舷窗、呼吸罐，还有两串冒上来的气泡。",tag:"深海",sky:"#075171",light:"#58e6ee",coat:0x007885,trim:0xffb449,hat:0x16618b,belt:0x13394e},
 {id:"panda",name:"竹林团子",line:"黑耳朵配白绒帽。书包边那截新竹，是今天的午饭。",tag:"竹林",sky:"#1e6756",light:"#b3e7aa",coat:0xfaf3d9,trim:0x68bd73,hat:0xfff6df,belt:0x24343b}
];
export const outfitFor=id=>outfits.find(item=>item.id===id)||outfits[0];
export function wardrobeState(nickname){
 const key="isles:wardrobe:1:"+nickname;
 let choice="auto";
 try{const saved=localStorage.getItem(key);if(outfits.some(x=>x.id===saved))choice=saved;}catch{}
 const follow=()=>["courier","fox","panda","fox","dive","star","ram"][Number(document.documentElement.dataset.palette)]||"courier";
 return {get choice(){return choice;},follow,current:()=>choice==="auto"?follow():choice,
  save(id){
   choice=id==="auto"?"auto":outfitFor(id).id;
   try{localStorage.setItem(key,choice);return true;}catch{return false;}
  }};
}
