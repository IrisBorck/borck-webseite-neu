// Image-relative positions only. Keep the centre on the same spot when zooming.
export function setupMap(root:HTMLElement){
  const frame=root.querySelector<HTMLElement>('.map-frame')!;
  const stage=root.querySelector<HTMLElement>('.mapstage')!;
  const pins=[...stage.querySelectorAll<HTMLButtonElement>('[data-point]')];
  const minus=root.querySelector<HTMLButtonElement>('#minus')!;
  const plus=root.querySelector<HTMLButtonElement>('#plus')!;
  let level=0, width=0, height=0;
  function paint(reset=false){
    if(!frame.clientWidth || !frame.clientHeight)return;
    const cx=reset||width===0 ? 0.55:(frame.scrollLeft+frame.clientWidth/2)/width;
    const cy=reset||!height?0.5:(frame.scrollTop+frame.clientHeight/2)/height;
    // The local map has a fixed aspect ratio. Scroll instead of stretching it.
    width=Math.round(Math.max(frame.clientWidth,frame.clientHeight*800/510)*(1+level*.3));
    height=Math.round(width*510/800);
    stage.style.width=width+'px';stage.style.height=height+'px';
    const used:{x:number;y:number;r:number}[]=[];
    for(const pin of pins){
      if(pin.hidden)continue;
      const [x,y]=pin.dataset.point!.split(',').map(Number);
      const ox=x*width/100,oy=y*height/100;
      const r=pin.offsetWidth/2+1;
      // Slightly offset overlapping labels, keeping the image coordinates intact.
      let left=ox,top=oy;
      for(let d=0;d<=58;d+=2){
        let found=false;
        for(let angle=0;angle<2*Math.PI;angle+=Math.PI/8){
          const a=ox+d*Math.cos(angle),b=oy+d*Math.sin(angle);
          if(used.every(point=>Math.hypot(a-point.x,b-point.y)>=point.r+r)){
            left=a;top=b;found=true;break;
          }
        }
        if(found)break;
      }
      pin.style.left=left+'px';pin.style.top=top+'px';
      used.push({x:left,y:top,r});
    }
    frame.scrollLeft=cx*width-frame.clientWidth/2;
    frame.scrollTop=cy*height-frame.clientHeight/2;
    minus.disabled=level===0;plus.disabled=level===5;
  }
  minus.onclick=()=>{level=Math.max(0,level-1);paint();};
  plus.onclick=()=>{level=Math.min(5,level+1);paint();};
  root.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{level=0;paint(true);};
  let drag:{x:number;y:number;id:number}|undefined;
  frame.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='mouse'||event.button!==0||(event.target as Element).closest('button'))return;
    drag={x:event.clientX+frame.scrollLeft,y:event.clientY+frame.scrollTop,id:event.pointerId};
    frame.setPointerCapture(event.pointerId);frame.classList.add('dragging');
  });
  frame.addEventListener('pointermove',event=>{
    if(drag?.id===event.pointerId){frame.scrollLeft=drag.x-event.clientX;frame.scrollTop=drag.y-event.clientY;}
  });
  frame.addEventListener('lostpointercapture',()=>{drag=undefined;frame.classList.remove('dragging');});
  new ResizeObserver(()=>paint()).observe(frame);
  return ()=>paint();
}
