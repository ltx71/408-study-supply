// 分科入口和实验目录共用同一份路由表。
export const tracks = {
  DS: ["数据结构", "datastruct", "从比较到遍历", "#81ead1"],
  CO: ["计算机组成原理", "kaoyan408", "从缓存到芯片", "#ffbf86"],
  OS: ["操作系统", "os", "从就绪到调度", "#b9afff"],
  CN: ["计算机网络", "network", "从请求到确认", "#90ceff"]
};
export function branchFor(id) {
  return id === "chip" ? "CO" : Object.keys(tracks).find(k => tracks[k][1] === id);
}
export const directory = [
  ["408 四科", ["datastruct","kaoyan408","chip","os","network"]],
  ["数理与自然", ["math","discrete","physics","chemistry","crystal","biology","geography"]],
  ["语言与人文", ["chinese","english","history","politics"]],
  ["编程与硬件", ["java","computer"]],
  ["游戏策略", ["pvz","minecraft","wzry","lol","genshin","wuthering","delta"]]
];

export function trackNav(h, code) {
  const selected = tracks[code];
  const link = (href, text) => h("a", {href, text});
  const lab = (id, key, text) => link("#/principles?id="+id+"&from=study:"+key, text);
  if (selected) {
    const [name,id,sub,color] = selected;
    return h("section", {class:"path-focus",style:{"--path":color}},
      h("div",null,h("small",{text:code+"  /  "+sub}),h("h2",{text:name})),
      lab(id, code, "3D 图解课"),link("#/library?book="+id,"知识库"), code==="CO" ? lab("chip",code,"拆解 CPU") : null,
      link("#/quiz?subject="+code+"&count=8&mode=random","练 8 题"),
      link("#/study","全部考点"),link("#/signin","切换分科"));
  }
  return h("section",{class:"paths408"},
    h("header",null,h("h2",{text:"分科练习"}),link("#/study","综合训练 ↗")),
    h("div",{class:"path-grid"},...Object.entries(tracks).map(([key,[name,id,sub,color]],i)=>
      h("article",{style:{"--path":color}},
        h("a",{href:"#/study?subject="+key},h("small",{text:"0"+(i+1)+"   /   "+key}),h("b",{text:name}),h("span",{text:sub+" →"})),
        lab(id,key,"3D 图解"), link("#/quiz?subject="+key+"&mode=random&count=8&back=%23%2Fsignin","练一组")
      ))));
}
