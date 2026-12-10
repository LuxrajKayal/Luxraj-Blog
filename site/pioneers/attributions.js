/* Attribution-only behavior: pre-paint theme and accessible month navigation. */
(function(){
  "use strict";
  const key="luxraj-blog-theme";
  const root=document.documentElement;
  function readTheme(){try{return localStorage.getItem(key)==="light"?"light":"dark"}catch{return "dark"}}
  function applyTheme(theme,persist=false){
    const dark=theme!=="light";
    root.dataset.theme=dark?"dark":"light";
    const scheme=document.querySelector('meta[name="color-scheme"]');
    if(scheme)scheme.content=dark?"dark":"light";
    const button=document.querySelector("[data-pioneer-theme]");
    if(button){
      const label=dark?"Switch to light theme":"Switch to dark theme";
      button.setAttribute("aria-label",label);button.title=label;
      button.querySelector('[data-icon="sun"]').hidden=!dark;
      button.querySelector('[data-icon="moon"]').hidden=dark;
    }
    if(persist){try{localStorage.setItem(key,dark?"dark":"light")}catch{}}
  }
  // Runs synchronously before the stylesheet, without the master website JS.
  applyTheme(readTheme());
  function start(){
    const button=document.querySelector("[data-pioneer-theme]");
    if(button){button.hidden=false;applyTheme(readTheme());button.addEventListener("click",()=>applyTheme(root.dataset.theme==="dark"?"light":"dark",true))}
    window.addEventListener("storage",event=>{if(event.key===key||event.key===null)applyTheme(readTheme())});
    const selector=document.querySelector("[data-month-selector]");
    if(!selector)return;
    const panels=Array.from(document.querySelectorAll("[data-month-panel]"));
    const links=Array.from(selector.querySelectorAll("a"));
    const controls=document.querySelector("[data-month-controls]");
    if(panels.length!==12||links.length!==12||!controls)return;
    const prev=controls.querySelector("[data-month-prev]"),next=controls.querySelector("[data-month-next]"),count=controls.querySelector("[data-month-count]");
    if(!prev||!next||!count)return;
    const hashFor=i=>"#"+panels[i].id;
    const fromHash=()=>panels.findIndex(panel=>"#"+panel.id===location.hash);
    const current=()=>{const i=fromHash();return i>=0?i:new Date().getMonth()};
    function show(i){
      panels.forEach((panel,j)=>{panel.hidden=i!==j});
      links.forEach((link,j)=>{if(i===j)link.setAttribute("aria-current","true");else link.removeAttribute("aria-current")});
      prev.setAttribute("href",hashFor((i+11)%12));next.setAttribute("href",hashFor((i+1)%12));
      count.textContent=(i+1)+" of 12";
    }
    function select(i){
      if(location.hash!==hashFor(i))history.pushState(null,"",hashFor(i));
      show(i);
    }
    const handle=(event,i)=>{
      if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();select(i);
    };
    links.forEach((link,i)=>link.addEventListener("click",event=>handle(event,i)));
    prev.addEventListener("click",event=>handle(event,(current()+11)%12));
    next.addEventListener("click",event=>handle(event,(current()+1)%12));
    window.addEventListener("hashchange",()=>show(current()));
    window.addEventListener("popstate",()=>show(current()));
    show(current());controls.hidden=false;root.classList.add("pioneer-month-enhanced");
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
