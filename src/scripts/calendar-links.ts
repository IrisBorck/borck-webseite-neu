// The links remain ordinary fragment links. Only the calendar module opens a
// panel and requests days. This enhancement also works with several open cards.
const strip=document.querySelector<HTMLElement>('#kalenderleiste')!;
const links=[...strip.querySelectorAll<HTMLAnchorElement>('[data-calendar-jump]')];
const panels=links.map(link=>document.getElementById(link.hash.slice(1))!.closest<HTMLDetailsElement>('[data-calendar-panel]')!);
let current=-1;

function mark(next:number){
  const visible=(i:number)=>panels[i]?.open && !panels[i].closest('article')?.hidden;
  current=visible(next)?next:visible(current)?current:panels.findIndex((_,i)=>visible(i));
  links.forEach((link,i)=>{
    if(i===current)link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  });
}
panels.forEach((panel,i)=>{
  panel.addEventListener('focusin',()=>mark(i));
  panel.addEventListener('toggle',()=>mark(panel.open?i:-1));
});
document.querySelector('.filters')?.addEventListener('click',()=>mark(-1));
window.addEventListener('pageshow',()=>mark(links.findIndex(link=>link.hash===location.hash)));

// Keep the hint inside the viewport, including the first and last apartments.
// The same name is always available to assistive technology through aria-label.
links.forEach(link=>{
  const tip=link.querySelector<HTMLElement>('[role=tooltip]')!;
  function position(){
    link.removeAttribute('data-dismissed');
    link.setAttribute('data-measure','');
    const box=link.getBoundingClientRect();
    const center=box.left+box.width/2;
    const inset=tip.offsetWidth/2+12;
    const shift=Math.max(inset-center,Math.min(0,document.documentElement.clientWidth-inset-center));
    tip.style.setProperty('--shift',shift+'px');
    const header=document.querySelector('header.site-header')!.getBoundingClientRect();
    link.toggleAttribute('data-below',box.top<header.bottom+tip.offsetHeight);
    link.removeAttribute('data-measure');
  }
  link.addEventListener('focus',position);
  link.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')position();});
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')for(const link of links)link.setAttribute('data-dismissed','');
});
