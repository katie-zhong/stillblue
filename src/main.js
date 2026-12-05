import * as THREE from 'three';
import './style.css';

const mount = document.querySelector('#world');
const statusEl = document.querySelector('#status');
const oxygenBar = document.querySelector('#oxygen span');
const toggle = document.querySelector('#view-toggle');
const interactButton = document.querySelector('#interact');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
mount.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b3a53');
scene.fog = new THREE.FogExp2('#0b3a53', 0.025);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 160);
camera.position.set(0, 2.2, 7);
camera.lookAt(0, 2, -4);
const clock = new THREE.Clock();
const world = new THREE.Group();
scene.add(world);
scene.add(new THREE.HemisphereLight('#b9f5f4', '#123347', 2.2));
const keyLight = new THREE.DirectionalLight('#c1f4ed', 2.5);
keyLight.position.set(-8, 14, 7); keyLight.castShadow = true;
Object.assign(keyLight.shadow.camera,{left:-34,right:34,top:34,bottom:-34}); keyLight.shadow.mapSize.set(2048,2048); keyLight.shadow.bias=-0.0005;
scene.add(keyLight);

const mat = (color, roughness=0.8, metalness=0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const floorMat = mat('#153d4c');
const wallMat = mat('#1b5964');
const trimMat = mat('#58b1a1', 0.45, 0.2);
const glassMat = new THREE.MeshStandardMaterial({ color:'#46d5de', roughness:0.18, metalness:0.1, emissive:'#126b85', emissiveIntensity:0.6 });
const box = (parent, size, material, position, rotation) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position); if(rotation) mesh.rotation.set(...rotation);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
};
const sphere = (parent, radius, material, position, segments=16) => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, segments), material);
  mesh.position.set(...position); mesh.castShadow=true; parent.add(mesh); return mesh;
};

// Home view: a compact cabin with a broad ocean-facing viewport.
const cabin = new THREE.Group(); world.add(cabin); cabin.visible=false;
box(cabin,[9,.35,8],floorMat,[0,0,0]);
box(cabin,[9,8,.3],wallMat,[0,4,-4]);
box(cabin,[.3,4,8],wallMat,[-4.5,2,0]);
box(cabin,[.3,4,8],wallMat,[4.5,2,0]);
// Close the cabin above the camera so the Home Base view reads as an interior.
box(cabin,[9,.25,18],floorMat,[0,4,1]);
// panoramic porthole and frame
const port = new THREE.Mesh(new THREE.PlaneGeometry(5.4,2.7),glassMat); port.position.set(0,2.55,-3.78); cabin.add(port);
box(cabin,[5.8,.18,.2],trimMat,[0,1.12,-3.65]); box(cabin,[5.8,.18,.2],trimMat,[0,3.98,-3.65]);
box(cabin,[.18,3,.2],trimMat,[-2.9,2.55,-3.65]); box(cabin,[.18,3,.2],trimMat,[2.9,2.55,-3.65]);
// console and Pip
box(cabin,[2.2,.8,.8],mat('#277b78'),[-2,.55,1.6]);
for(let i=0;i<3;i++) sphere(cabin,.08,mat(['#7ff0cf','#f0d98b','#82c7ff'][i]),[-2.65+i*.55,1.02,1.42],12);
const pip = new THREE.Group(); cabin.add(pip); sphere(pip,.38,mat('#d9ebe0',.3,.25),[2,.75,1.7],20); sphere(pip,.1,glassMat,[2,.82,1.38],12);
for(let i=0;i<3;i++){const leg=box(pip,[.12,.45,.12],trimMat,[2+(i-1)*.3,.38,1.72]);leg.rotation.z=(i-1)*.18;}

// Outside view: shallow reef basin, luminous salvage, and a distant landmark.
const ocean = new THREE.Group(); world.add(ocean); ocean.visible=true;
const seabed = new THREE.Mesh(new THREE.PlaneGeometry(260,260,24,24),mat('#17485a'));
seabed.rotation.x=-Math.PI/2; seabed.position.y=-1; seabed.receiveShadow=true; ocean.add(seabed);
// Keep rocks clear of the spawn point, the rocket and the recoverable parts.
const clearSpots=[[0,2],[0,4.5],[5,-7],[-8,-16],[11,-22]];
for(let i=0;i<58;i++){
  const x=(Math.random()-.5)*52,z=(Math.random()-.5)*52;
  if(clearSpots.some(([cx,cz])=>Math.hypot(x-cx,z-cz)<2.6))continue;
  const rock=sphere(ocean,.35+Math.random()*.8,mat(i%3?'#176078':'#287a79'),[x,-.55,z],9);
  rock.scale.set(1+Math.random(),.45+Math.random()*.7,1+Math.random());
  rock.position.y=-1+rock.geometry.parameters.radius*rock.scale.y*.35; // partly sunk into the seabed
}
for(let i=0;i<26;i++){
 const x=(Math.random()-.5)*45,z=(Math.random()-.5)*45;
 const h=1.2+Math.random()*2;
 const kelp=box(ocean,[.09,h,.09],mat(i%2?'#37a88c':'#3d9f9d'),[x,-1+h/2-.05,z]);
 kelp.rotation.z=(Math.random()-.5)*.35;
}
// Home Base landmark
const homePos={x:0,z:4.5};
const rocket=new THREE.Group(); ocean.add(rocket); rocket.position.set(homePos.x,1.175,homePos.z);
const hull=sphere(rocket,1.5,mat('#d3dfd3',.35,.3),[0,0,0],20); hull.scale.set(.75,1.65,.75);
const nose=new THREE.Mesh(new THREE.ConeGeometry(.72,1.2,16),mat('#9bd5c6',.3,.25)); nose.position.y=2.55; rocket.add(nose);
for(let i=0;i<3;i++){const a=i*Math.PI*2/3;box(rocket,[.6,.9,.12],mat('#d07d69'),[Math.cos(a)*1.05,-1.7,Math.sin(a)*1.05],[0,-a,0]);}
const beacon=new THREE.PointLight('#70e7cf',4,15); beacon.position.set(0,2,0); rocket.add(beacon);
// Three recoverable parts make the first expedition loop repeatable.
const partPositions=[[5,1.1,-7],[-8,1.1,-16],[11,1.1,-22]];
const partColors=['#a3ffe2','#f0d98b','#9cc8ff'];
const artifacts=partPositions.map(([x,y,z],i)=>{
  const group=new THREE.Group(); group.position.set(x,y,z); ocean.add(group);
  const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.7),new THREE.MeshStandardMaterial({color:partColors[i],emissive:partColors[i],emissiveIntensity:1.2,roughness:.2})); group.add(crystal);
  group.add(new THREE.PointLight(partColors[i],3,8)); group.userData.crystal=crystal; return group;
});

const saveKey='stillblue-game-v1';
const saved=(()=>{try{return JSON.parse(localStorage.getItem(saveKey)||'{}')}catch{return {}}})();
const progress={partsFound:Number.isInteger(saved.partsFound)?saved.partsFound:0,repaired:Number.isInteger(saved.repaired)?saved.repaired:0};
const player={x:0,z:2,yaw:0,oxygen:100,carried:false,view:'ocean'};
const keys=new Set(); let mouseDown=false,lastX=0,lastY=0,interactHint=false;
const homeDistance=()=>Math.hypot(player.x-homePos.x,player.z-homePos.z);
const currentPart=()=>artifacts[progress.repaired];
const persist=()=>{try{localStorage.setItem(saveKey,JSON.stringify(progress))}catch{}};
const updateHud=()=>{
  document.querySelector('#parts-count').textContent=`${progress.repaired}/3`;
  oxygenBar.style.transform=`scaleX(${player.oxygen/100})`;
  document.querySelector('#oxygen').style.opacity=player.view==='ocean'?'1':'0';
};
const syncArtifacts=()=>artifacts.forEach((artifact,i)=>{artifact.visible=i===progress.repaired&&progress.partsFound===progress.repaired&&!player.carried});
const changeView = view => {
 if(view===player.view)return; player.view=view; const inOcean=view==='ocean'; cabin.visible=!inOcean; ocean.visible=inOcean;
 toggle.setAttribute('aria-label',inOcean?'Return to Home Base':'Enter the ocean'); toggle.title=inOcean?'Return to Home Base':'Enter the ocean'; toggle.textContent=inOcean?'⌂':'↗';
 if(!inOcean) player.oxygen=100;
 camera.position.set(inOcean?player.x:0,inOcean?2.4:2.2,inOcean?player.z:7);
 if(!inOcean) camera.lookAt(0,2,-4);
 scene.background.set(inOcean?'#0b3a53':'#102f42'); scene.fog.color.set(inOcean?'#0b3a53':'#102f42');
 statusEl.textContent=''; updateHud(); syncArtifacts();
};
toggle.addEventListener('click',()=>{
  if(player.view==='home'){changeView('ocean');return;}
  if(homeDistance()<3){if(player.carried){progress.partsFound+=1;player.carried=false;persist();syncArtifacts();}changeView('home');return;}
  toggle.classList.remove('denied');void toggle.offsetWidth;toggle.classList.add('denied');
});
interactButton.addEventListener('click',interact);
function interact(){
  if(player.view==='home'){
    if(progress.partsFound>progress.repaired){progress.repaired+=1;persist();statusEl.textContent='✦';syncArtifacts();updateHud();setTimeout(()=>statusEl.textContent='',1000);}return;
  }
  const artifact=currentPart();
  if(!player.carried&&artifact?.visible&&Math.hypot(player.x-artifact.position.x,player.z-artifact.position.z)<2.1){player.carried=true;artifact.visible=false;statusEl.textContent='✦';return;}
  if(player.carried&&homeDistance()<3){progress.partsFound+=1;player.carried=false;persist();changeView('home');statusEl.textContent='✓';}
}
addEventListener('keydown',e=>{keys.add(e.key.toLowerCase());if(e.key.toLowerCase()==='e'||e.key===' ')interact();});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
renderer.domElement.addEventListener('pointerdown',e=>{mouseDown=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)});
renderer.domElement.addEventListener('pointerup',()=>mouseDown=false);
renderer.domElement.addEventListener('pointermove',e=>{if(!mouseDown||player.view!=='ocean')return;player.yaw-=(e.clientX-lastX)*.004;lastX=e.clientX;lastY=e.clientY;});
function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.05);
 if(player.view==='ocean'){
   let f=0,s=0;if(keys.has('w')||keys.has('arrowup'))f=1;if(keys.has('s')||keys.has('arrowdown'))f=-1;if(keys.has('a')||keys.has('arrowleft'))s=-1;if(keys.has('d')||keys.has('arrowright'))s=1;
   const speed=5*dt,dx=-Math.sin(player.yaw)*f+Math.cos(player.yaw)*s,dz=-Math.cos(player.yaw)*f-Math.sin(player.yaw)*s;
   player.x=THREE.MathUtils.clamp(player.x+dx*speed,-24,24);player.z=THREE.MathUtils.clamp(player.z+dz*speed,-27,24);
   player.oxygen=Math.max(0,player.oxygen-dt*.65); if(player.oxygen===0){player.x=0;player.z=2;player.oxygen=100;player.carried=false;syncArtifacts();statusEl.textContent='↺';setTimeout(()=>statusEl.textContent='',1200);}
   camera.position.set(player.x,2.4,player.z);camera.rotation.set(0,player.yaw,0);
   oxygenBar.style.background=player.oxygen<25?'#fa957c':'#7df2d1'; updateHud();
   artifacts.forEach(artifact=>{artifact.userData.crystal.rotation.y+=dt*.8;artifact.userData.crystal.rotation.x+=dt*.35;artifact.position.y=artifact.userData.baseY??(artifact.userData.baseY=artifact.position.y);artifact.position.y=artifact.userData.baseY+Math.sin(clock.elapsedTime*1.8+artifact.position.x)*.14;});
 }
 renderer.render(scene,camera);
}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
addEventListener('resize',resize);
function contextHint(){const artifact=currentPart();const nearArtifact=player.view==='ocean'&&!player.carried&&artifact?.visible&&Math.hypot(player.x-artifact.position.x,player.z-artifact.position.z)<2.2;const nearHome=player.view==='ocean'&&homeDistance()<3&&(player.carried||progress.partsFound>progress.repaired);const canRepair=player.view==='home'&&progress.partsFound>progress.repaired;interactHint=nearArtifact||nearHome||canRepair;interactButton.classList.toggle('ready',interactHint);toggle.classList.toggle('ready',player.view==='home'||homeDistance()<3);requestAnimationFrame(contextHint)}contextHint();
updateHud(); syncArtifacts();
frame();
