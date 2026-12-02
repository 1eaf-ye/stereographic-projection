import * as THREE from 'three';
import { language, objectName, t as translate } from '../locale';
import { add, angle, arc, basis, fromAngles, hemisphere, netNormal, project, scale, smallCircle, type Vec3 } from '../math/geometry';
import { Store, assistance, geometryLocked, moveDisplayedPole, type State } from '../state/store';
import { displayCurves, displayPoles, markerVectors, previewLoci } from '../state/selectors';
import { activeGeometry, manualDrawing, measurementNormal, measurementActive } from '../state/drawing';
import { constructionAxis,selectedZone,hideAnswer,isCrystalZone } from '../state/relations';
import { arcball } from '../math/observation';
const vector=(v:Vec3)=>new THREE.Vector3(...v);
export class Sphere {
  renderer:THREE.WebGLRenderer;scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(39,1,.01,100);
  dynamic=new THREE.Group();private points:THREE.Object3D[]=[];private drag:{kind:'camera'|'point',x:number,y:number,id:string,pointer:number}|null=null;
  private viewState:State;
  private geometryKey='';
  private raycaster=new THREE.Raycaster();private resize:ResizeObserver;
  constructor(private host:HTMLElement,private store:Store){
    this.viewState=store.state;
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.renderer.domElement.setAttribute('aria-label','三維球面，拖曳觀察');this.renderer.domElement.id='sphere-canvas';host.append(this.renderer.domElement);
    // Display frame: SVG +Y is down. Reflect the complete model, never stored directions.
    this.scene.scale.y=-1;
    this.scene.background=new THREE.Color('#edf2ef');this.camera.up.set(0,0,1);
    const ball=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.MeshBasicMaterial({color:'#b9cfc7',transparent:true,opacity:.15,depthWrite:false}));this.scene.add(ball);
    for(const normal of [[0,0,1],[0,1,0],[1,0,0]] as Vec3[])this.line(smallCircle(normal,90),normal[2]?'#536c68':'#bdccc6',this.scene,1);
    for(const [v,label] of [[[1.22,0,0],'010'],[[0,store.state.sheet?1.22:-1.22,0],'100'],[[0,0,1.22],'001']] as [Vec3,string][]){this.line([[0,0,0],v],'#73877e',this.scene);this.label(label,v,'#36554b',this.scene);}
    this.label('O',[0,0,-.08],'#36554b',this.scene);this.scene.add(this.dynamic);
    const canvas=this.renderer.domElement;
    canvas.addEventListener('pointerdown',e=>{if(e.button===0&&!this.drag)this.down(e);});canvas.addEventListener('pointermove',e=>this.move(e));
    for(const name of ['pointerup','pointercancel'])canvas.addEventListener(name,event=>{if(this.drag?.pointer===(event as PointerEvent).pointerId&&this.drag){this.store.commit(this.drag.kind==='camera'?'旋轉鏡頭':'拖曳 3D 極點');this.drag=null;}});
    window.addEventListener('blur',()=>{if(this.drag){this.store.commit('結束鏡頭／極點拖曳');this.drag=null;}});
    canvas.addEventListener('lostpointercapture',e=>{if(this.drag?.pointer===e.pointerId){this.store.commit('結束拖曳');this.drag=null;}});
    canvas.addEventListener('wheel',e=>{e.preventDefault();this.store.act('縮放觀察距離',s=>s.camera.distance+=e.deltaY*.003);},{passive:false});
    this.resize=new ResizeObserver(()=>this.draw());this.resize.observe(host);
  }
  private line(points:Vec3[],color:string,parent:THREE.Object3D=this.dynamic,width=1){
    if(points.length<2)return;
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(vector)),new THREE.LineBasicMaterial({color,linewidth:width}));parent.add(line);return line;
  }
  private label(text:string,v:Vec3,color:string,parent:THREE.Object3D=this.dynamic,opacity=1){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d')!;
    ctx.font='500 34px system-ui';ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(text,256,58);
    const tex=new THREE.CanvasTexture(canvas);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true,opacity}));
    sprite.position.copy(vector(v));sprite.scale.set(.8,.15,1);parent.add(sprite);
  }
  private point(v:Vec3,color:string,size=.025){const mesh=new THREE.Mesh(new THREE.SphereGeometry(size,16,12),new THREE.MeshBasicMaterial({color}));mesh.position.copy(vector(v));this.dynamic.add(mesh);return mesh;}
  private ray(e:PointerEvent){const r=this.renderer.domElement.getBoundingClientRect();this.raycaster.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),this.camera);}
  private down(e:PointerEvent){
    const s=this.store.state;this.ray(e);
    if(s.dragMode==='point'){
      const hit=this.raycaster.intersectObjects(this.points)[0];if(!hit)return;
      if(geometryLocked(s)&&s.task!=='great'&&!s.results.some(p=>p.id===hit.object.userData.id))return;
      this.drag={kind:'point',x:e.clientX,y:e.clientY,id:hit.object.userData.id,pointer:e.pointerId};this.store.mutate(s=>s.selected=hit.object.userData.id);
    }else this.drag={kind:'camera',x:e.clientX,y:e.clientY,id:'',pointer:e.pointerId};
    this.store.begin();this.renderer.domElement.setPointerCapture(e.pointerId);
  }
  private move(e:PointerEvent){
    if(this.drag?.pointer!==e.pointerId)return;const drag=this.drag;
    if(drag.kind==='camera'){
      const r=this.renderer.domElement.getBoundingClientRect(),radius=Math.min(r.width,r.height)*.4;
      const local=(x:number,y:number):[number,number]=>[(x-r.left-r.width/2)/radius,-(y-r.top-r.height/2)/radius];
      this.store.mutate(s=>{s.camera=arcball(s.camera,local(drag.x,drag.y),local(e.clientX,e.clientY));});
      drag.x=e.clientX;drag.y=e.clientY;
    }else{this.ray(e);const hit=this.raycaster.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(),1),new THREE.Vector3());if(hit)this.store.mutate(s=>moveDisplayedPole(s,drag.id,[hit.x,-hit.y,hit.z]));}
  }
  private clear(){this.dynamic.traverse(o=>{const m=o as THREE.Mesh;m.geometry?.dispose();const materials=m.material?(Array.isArray(m.material)?m.material:[m.material]):[];for(const mat of materials){(mat as THREE.SpriteMaterial).map?.dispose();mat.dispose();}});this.dynamic.clear();this.points=[];}
  render(s:State){
    this.viewState=s;
    if(s.sheet)this.renderer.domElement.setAttribute('aria-label',translate('三維球面，拖曳觀察','3D sphere, drag to orbit'));
    const key=JSON.stringify([language,s.sheet,s.papers,s.task,s.mode,s.tool,s.selected,s.poles,s.results,s.marks,s.solutions,s.constructions,s.net.tilt,s.alpha,s.beta,s.second,s.layers,s.progress,s.submitted,s.errorKind,s.wrongRadius,s.measure,s.lesson,s.layers.zone,s.drawing,s.hemisphere,activeGeometry(s)]);
    if(key===this.geometryKey){this.draw();return;}this.geometryKey=key;
    this.clear();
    for(const p of displayPoles(s)){
      const ray=this.line([[0,0,0],p.v],p.color);if(ray&&p.opacity){ray.material.transparent=true;ray.material.opacity=p.opacity;}
      const mesh=this.point(p.v,p.color,.035);if(p.opacity){mesh.material.transparent=true;mesh.material.opacity=p.opacity;}mesh.userData.id=p.id;if([...s.poles,...s.results].some(q=>q.id===p.id))this.points.push(mesh);
      this.label(s.sheet?objectName(p):p.name,scale(p.v,1.1),p.color,this.dynamic,p.opacity??1);
    }
    for(const c of displayCurves(s)){if(['crystal-face','candidate'].includes(c.id))continue;if(c.name&&c.points.length)this.label(c.name,scale(c.points[Math.floor(c.points.length/4)],1.05),c.color,this.dynamic,c.opacity??1);if(c.points.length===1)this.point(c.points[0],c.color);else {const line=this.line(c.points,c.color);if(line&&c.opacity){line.material.transparent=true;line.material.opacity=c.opacity;}}}
    for(const m of markerVectors(s)){this.point(m.v,'#b45835',.014);if(m.rho%30===0)this.label(`${m.rho}°`,scale(m.v,1.06),'#b45835');}
    if(!s.sheet&&s.task==='explore'&&!hideAnswer(s)&&(s.layers.probe||s.results.some(p=>p.id===s.selected))){
      const p=s.results.find(p=>p.id===s.selected)??s.poles[0];this.line([[0,0,0],[0,0,1]],'#b45835');this.line(arc([0,0,1],p.v).map(v=>scale(v,.45)),'#b45835');
      this.label(`${(Math.acos(Math.max(-1,Math.min(1,p.v[2])))*180/Math.PI).toFixed(1)}°`,scale(fromAngles(p.phi,Math.acos(p.v[2])*90/Math.PI),.55),'#b45835');
    }
    if(s.task==='great'&&assistance(s)&&s.marks.length===2&&(s.tool==='measure'||s.submitted)){
      const a=s.marks.find(m=>m.id==='A')!.v,b=s.marks.find(m=>m.id==='B')!.v,points=arc(a,b).map(v=>scale(v,.38));
      this.line(points,'#7562a5');if(points.length)this.label(s.submitted?`θ = ${angle(a,b).toFixed(2)}°`:'θ · ∠AOB',scale(points[Math.floor(points.length/2)],1.3),'#7562a5');
    }
    if(s.layers.plane&&assistance(s)&&s.task==='great') {
      const c=s.constructions.find(c=>c.kind==='great');if(c){
        const disk=new THREE.Mesh(new THREE.CircleGeometry(1,96),new THREE.MeshBasicMaterial({color:'#7562a5',side:THREE.DoubleSide,transparent:true,opacity:.1,depthWrite:false}));
        disk.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),vector(c.axis));this.dynamic.add(disk);
      }
    }
    const active=activeGeometry(s);
    if(active&&assistance(s)){
      if(s.layers.rhoPlane&&active.v&&measurementActive(s)){const n=measurementNormal(s,active.v);if(n){this.disk(n,'#246dba',.18);this.line(smallCircle(n,90),'#246dba');}}
      if(active.v){

        if(measurementActive(s)){this.point(active.v,'#246dba',.045);this.line([[0,0,0],active.v],'#246dba');this.label('P',scale(active.v,1.12),'#246dba');}
      }
    }
    if(s.layers.cone)for(const locus of previewLoci(s)){
      const {axis,alpha,color}=locus,ring=smallCircle(axis,alpha,96);
      this.coneSurface(axis,alpha,color);
      this.line(arc(axis,ring[0]).map(v=>scale(v,.45)),color);
      if(s.layers.coneRays)for(let i=0;i<ring.length;i+=8)this.line([[0,0,0],ring[i]],color);
      this.label(`α = ${alpha.toFixed(1)}°`,scale(axis,.55),color);
    }
    const zone=selectedZone(s);if(zone&&(s.layers.zone||s.task==='zone')){this.disk(zone.axis,'#246dba',.12);this.label(isCrystalZone(s)?'Zone':'大圓平面',[0,0,0],'#246dba');}
    for(const c of s.constructions)if(c.kind==='small'&&c.visible&&s.layers.cone){const axis=constructionAxis(s,c);if(axis)this.coneSurface(axis,c.alpha,c.color);}
    if(s.sheet)for(const c of s.constructions)if(c.kind==='great'&&c.visible)this.disk(c.axis,c.color,.08);
    const projectedPole=s.progress>0&&assistance(s)
      ?displayPoles(s).find(p=>p.id===s.selected)??(s.sheet?undefined:s.poles[0])
      :undefined;
    if(projectedPole&&(!s.sheet||hemisphere(projectedPole.v)==='upper')){
      const p=projectedPole,h=hemisphere(p.v),center:Vec3=[0,0,h==='upper'?-1:1],q2=project(p.v),q:Vec3=[q2[0],q2[1],0];
      const t=s.progress/100,tip=add(scale(center,1-t),scale(q,t));
      this.line(s.sheet?[center,p.v,q]:[center,tip],'#bb9045');this.point(center,'#bb9045');this.label(`${h==='upper'?'S':'N'} · ${translate('投影中心','Projection center')}`,add(center,[0,0,-.13]),'#8a6529');
      this.line([p.v,q],'#bb9045');this.point(q,'#bb9045',.022);this.label(translate('P′ · 平面交點','P′ · Plane intersection'),add(q,[0,0,-.13]),'#8a6529');
      if(!s.sheet)this.point(tip,'#bb9045',.025);
      const plane=new THREE.Mesh(new THREE.CircleGeometry(1,96),new THREE.MeshBasicMaterial({color:'#dbc69b',side:THREE.DoubleSide,transparent:true,opacity:.13,depthWrite:false}));this.dynamic.add(plane);
    }
    this.draw();
  }
  private coneSurface(axis:Vec3,alpha:number,color:string){
    const ring=smallCircle(axis,alpha,96);if(ring.length===1){this.line([[0,0,0],ring[0]],color);return;}
    if(Math.abs(alpha-90)<1e-8){this.disk(axis,color,.12);return;}
    const points:number[]=[];for(let i=1;i<ring.length;i++)points.push(0,0,0,...ring[i-1],...ring[i]);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));this.dynamic.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.12,depthWrite:false})));
  }
  private disk(normal:Vec3,color:string,opacity:number){const disk=new THREE.Mesh(new THREE.CircleGeometry(1,96),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));disk.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),vector(normal));this.dynamic.add(disk);}
  draw(){const w=this.host.clientWidth,h=this.host.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;
    const s=this.viewState,a=s.camera.azimuth*Math.PI/180,e=s.camera.elevation*Math.PI/180;
    this.camera.position.set(s.camera.distance*Math.cos(e)*Math.cos(a),s.camera.distance*Math.cos(e)*Math.sin(a),s.camera.distance*Math.sin(e));this.camera.up.set(-Math.sin(e)*Math.cos(a),-Math.sin(e)*Math.sin(a),Math.cos(e));this.camera.lookAt(0,0,0);this.camera.updateProjectionMatrix();this.renderer.render(this.scene,this.camera);
  }
}
