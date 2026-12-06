export const MOTION={
 ease:'cubic-bezier(0.2, 0.7, 0.2, 1)',
 instantMs:120,
 rowMs:220,
 panelMs:280,
 pageMs:320,
 reducedFadeMs:120,
 undoToastMs:6000
} as const;

export type MotionMode='full'|'reduced';

export function prefersReducedMotion():boolean{
 if(typeof window==='undefined'||typeof window.matchMedia!=='function')return false;
 return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Applies CSS motion tokens and monitors phone frame pacing.
 * If prefers-reduced-motion is active or a mobile device struggles (<35fps),
 * sets data-motion="reduced" on <html> so movement falls back to 120ms fades.
 */
export function initMotionGuard():()=>void{
 if(typeof window==='undefined'||typeof document==='undefined')return ()=>{};
 const root=document.documentElement;
 root.style.setProperty('--motion-ease',MOTION.ease);
 root.style.setProperty('--motion-instant',`${MOTION.instantMs}ms`);
 root.style.setProperty('--motion-row',`${MOTION.rowMs}ms`);
 root.style.setProperty('--motion-panel',`${MOTION.panelMs}ms`);
 root.style.setProperty('--motion-page',`${MOTION.pageMs}ms`);
 root.style.setProperty('--motion-reduced-fade',`${MOTION.reducedFadeMs}ms`);

 const mq=typeof window.matchMedia==='function'?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
 let phoneStruggling=false;

 const sync=()=>{
  const reduced=Boolean(mq?.matches)||phoneStruggling;
  root.dataset.motion=reduced?'reduced':'full';
 };
 sync();

 const onMqChange=()=>sync();
 mq?.addEventListener?.('change',onMqChange);

 // Lightweight frame-budget check on narrow/mobile viewports only (12 frames once on startup)
 let rafId=0;
 if(window.innerWidth<=760&&!mq?.matches&&typeof window.requestAnimationFrame==='function'){
  let frames=0;
  let last=performance.now();
  let slowFrames=0;
  const sample=(now:number)=>{
   const dt=now-last;
   last=now;
   if(frames>0&&dt>30)slowFrames++;
   frames++;
   if(frames<12){
    rafId=window.requestAnimationFrame(sample);
   }else if(slowFrames>=5){
    phoneStruggling=true;
    sync();
   }
  };
  rafId=window.requestAnimationFrame(sample);
 }

 return ()=>{
  mq?.removeEventListener?.('change',onMqChange);
  if(rafId)window.cancelAnimationFrame(rafId);
 };
}
