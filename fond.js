// Le son quand on sort de l'appli. Une vraie piste audio (20 min de silence, puis la sonnerie) continue
// écran éteint ou dans une autre appli ; la voix et les bruits, eux, sont relancés au retour.
const FOND=(()=>{const FIN=1200,e=new Audio();let ok=false,key='',cale=0,essai=0,chrono=false,sorti=false;e.preload='auto';
 fetch('son/minuteur.mp3').then(r=>r.blob()).then(b=>{e.src=URL.createObjectURL(new Blob([b],{type:'audio/mpeg'}))}).catch(()=>{});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){sorti=true;if(!chrono)e.pause()}else session()});
 const session=()=>{try{if(navigator.audioSession){navigator.audioSession.type='auto';navigator.audioSession.type='playback'}}catch(x){}};
 return{
  // à chaque toucher : la piste a besoin d'un premier appui pour avoir le droit de jouer
  toucher(joue){if(!ok&&e.src)e.play().then(()=>{ok=true;if(!joue)e.pause()}).catch(()=>{})},
  // vrai une seule fois après être sorti : il faut refaire le son
  revenu(){const s=sorti;sorti=false;return s},
  // à chaque image : reste = secondes avant la sonnerie, ou null sans minuteur
  suivre(joue,reste,k,titre){chrono=joue&&reste!=null;if(!ok)return;if(!joue){if(!e.paused)e.pause();key='';return}const t=performance.now();
   if(chrono){const v=FIN-Math.max(0,reste);if(key!==k||(Math.abs(e.currentTime-v)>.6&&t-cale>5000)){e.currentTime=v;cale=t;if(key!==k)try{navigator.mediaSession.metadata=new MediaMetadata({title:titre,artist:'Le sport de la flemme'})}catch(x){}key=k}}
   else if(key!=='-'||e.currentTime>FIN-60){e.currentTime=0;key='-'}
   if(e.paused&&t-essai>1000){essai=t;e.play().catch(()=>{})}},
  // la piste a déjà sonné pendant qu'on était ailleurs
  sonne(){return ok&&key!=='-'&&key!==''&&e.currentTime>FIN+1.3},e}})();
