const fs=require("fs"),cp=require("child_process"),webpush=require("web-push");
const PUB="BPhNAu0OJDAdthosdJ5tlNhd5DGCoYGhIXmgNG3OQw5V7sI0GK2KUiQck370IYxgjV1a8hTNU3BYYf2H353yzP4";
const priv=process.env.VAPID_PRIVATE_KEY;
if(!priv){console.log("Pas de cle privee : rien envoye.");process.exit(0)}
const subs=JSON.parse(fs.readFileSync("subs.json","utf8"));
if(!subs.length){console.log("Aucun appareil inscrit.");process.exit(0)}
const git=a=>{try{return cp.execSync("git "+a,{encoding:"utf8"})}catch(e){return ""}};
const TITLE="Le sport de la flemme";
const sched=process.env.SCHEDULE||"";
let body="";
if(sched){
  // Envoi programme : seulement pendant les 21 jours du programme
  const start=new Date(JSON.parse(fs.readFileSync("programme.json","utf8")).start+"T00:00:00Z");
  const now=process.env.NOW?new Date(process.env.NOW):new Date(),day=Math.floor((now-start)/864e5);
  if(day<0||day>20){console.log("Hors programme (jour "+day+") : rien envoye.");process.exit(0)}
  const dow=now.getUTCDay(); // 0 = dimanche
  const type=[null,"f","k","f","k","f","k"][dow]; // lun/mer/ven fessiers, mar/jeu/sam Kinect
  const H=sched.split(" ")[1];
  if(H==="8"&&dow===6)body="Pesée du samedi ⚖️ Monte sur la balance, prends la photo, l'appli lit le chiffre.";
  else if(H==="9"&&type==="f")body="Le canapé t'attend… mais pas toi 😤 Séance fessiers + marche aujourd'hui !";
  else if(H==="9"&&type==="k")body="Kinect aujourd'hui 💃 Danse un peu, ça compte comme du vrai sport !";
  else if(H==="18"&&type)body="Séance cochée ? Sinon il te reste la soirée avant que le canapé gagne 🛋️";
}else{
  const changed=git("diff --name-only HEAD~1 HEAD").split("\n");
  if(changed.includes("notif-test.txt"))body="Test : les notifications de ton appli fonctionnent 🎉";
}
if(!body){console.log("Rien a annoncer.");process.exit(0)}
webpush.setVapidDetails("https://kenny121088.github.io/sport-de-la-flemme/",PUB,priv);
(async()=>{let ok=0;for(const s of subs){try{await webpush.sendNotification(s,JSON.stringify({title:TITLE,body,url:"./",badge:1}),{TTL:43200,urgency:"high"});ok++}catch(e){console.log("Echec",e.statusCode,String(e.body||e.message).slice(0,200))}}
console.log("Envoye a "+ok+" appareil(s) sur "+subs.length+" : "+body);if(!ok)process.exit(1)})();
