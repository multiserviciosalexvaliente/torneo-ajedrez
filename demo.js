'use strict';
// Motor de demostración autónomo. No incluye datos reales ni servidor Python.
const Demo = (() => {
  const key = 'ajedrez-demo-v7-2026';
  const courses = ['1.º ESO A','1.º ESO B','1.º ESO C','2.º ESO A','2.º ESO B','2.º ESO C','3.º ESO A','3.º ESO B','1.º Bachillerato'];
  const A = Array.from({length:85},(_,i)=>({grupo:'A',id:i+1,nombre:`Alumno de prueba ${String(i+1).padStart(2,'0')}`,curso:courses[Math.floor(i/10)]}));
  const J = Array.from({length:10},(_,i)=>({grupo:'J',id:i+1,nombre:`Jubilado de prueba ${String(i+1).padStart(2,'0')}`,curso:'Jubilados'}));
  const players = [...A,...J];
  const pid = (g,n)=>g+':'+n;
  const fresh = ()=>({tanda:0,activos:[],restantes:A.map(p=>p.id),asignados:[],ausentes:[],curso:[],historial:[],numero:0,stats:Object.fromEntries(players.map(p=>[pid(p.grupo,p.id),{v:0,t:0,d:0}]))});
  let d=fresh();
  try { const saved=localStorage.getItem(key); if(saved) d=JSON.parse(saved); } catch { d=fresh(); }
  const absent=(g,n)=>d.ausentes.includes(pid(g,n));
  const available=(g,ids)=>ids.filter(n=>!absent(g,n));
  const occupied=(g,n)=>d.curso.some(p=>p[g==='A'?'a':'j']===n);
  function fail(msg){throw Error(msg);}
  function match(p){return {id:p.id,alumno:A[p.a-1].nombre,jubilado:J[p.j-1].nombre,curso_alumno:A[p.a-1].curso,curso_jubilado:'Jubilados'};}
  function state(mensaje){
    const participantes=players.map(p=>({...p,ausente:absent(p.grupo,p.id),ocupado:occupied(p.grupo,p.id)}));
    const clasificacion=participantes.map(p=>{const {v,t,d:der}=d.stats[pid(p.grupo,p.id)];return {...p,v,t,d:der,pj:v+t+der,puntos:3*v+t};}).filter(p=>(p.grupo==='J'||d.asignados.includes(p.id))&&(!p.ausente||p.pj)).sort((a,b)=>b.puntos-a.puntos||a.nombre.localeCompare(b.nombre,'es'));
    let last=null,pos=0;clasificacion.forEach((p,i)=>{if(p.puntos!==last){last=p.puntos;pos=i+1;}p.pos=pos;});
    return {mensaje,tanda:d.tanda,alumnos:available('A',d.activos).length,jubilados:available('J',J.map(p=>p.id)).length,ausentes:d.ausentes.length,restantes:available('A',d.restantes).length,curso:d.curso.map(match),historial:d.historial.slice().reverse().map(p=>({...match(p),resultado:p.resultado,tanda:p.tanda})),clasificacion,participantes};
  }
  function action(name,p={}){
    const before=JSON.stringify(d);let msg='';
    try {
      switch(name){
        case 'configurar': {
          if(d.tanda===2||d.curso.length)fail('No puedes cambiar de tanda mientras haya partidas o si ya estás en la segunda.');
          const presentes=available('A',d.restantes);
          if(!Number.isInteger(p.cantidad)||p.cantidad<1||p.cantidad>presentes.length)fail(`Introduce entre 1 y ${presentes.length} alumnos presentes.`);
          const end=p.cantidad===presentes.length?d.restantes.length:d.restantes.indexOf(presentes[p.cantidad-1])+1;
          d.activos=d.restantes.splice(0,end);d.asignados.push(...d.activos);d.tanda++;msg=`Tanda ${d.tanda} activada: ${p.cantidad} alumnos presentes.`;break;
        }
        case 'ausencia': {
          const pl=players.find(x=>x.grupo===p.grupo&&x.id===p.id);if(!pl||typeof p.ausente!=='boolean')fail('Participante no válido.');
          if(p.ausente&&occupied(p.grupo,p.id))fail('Termina primero la partida de este participante.');
          const k=pid(p.grupo,p.id);d.ausentes=d.ausentes.filter(x=>x!==k);if(p.ausente)d.ausentes.push(k);msg=`${pl.nombre}: ${p.ausente?'ausente':'presente'}.`;break;
        }
        case 'sortear': {
          if(!d.tanda)fail('Configura primero la tanda.');const pairs=[];
          for(const a of available('A',d.activos))for(const j of available('J',J.map(x=>x.id)))if(!occupied('A',a)&&!occupied('J',j)&&!d.historial.some(h=>h.a===a&&h.j===j))pairs.push({a,j});
          if(!pairs.length)fail('No hay enfrentamientos disponibles. Comprueba los jugadores libres o las partidas ya jugadas.');
          const pair=pairs[Math.floor(Math.random()*pairs.length)];d.curso.push({...pair,id:++d.numero});msg=`Partida ${d.numero} generada.`;break;
        }
        case 'terminar': {
          const i=d.curso.findIndex(x=>x.id===p.id);if(i<0)fail('La partida ya no está en curso.');if(!['1','2','3'].includes(p.resultado))fail('Resultado no válido.');
          const match=d.curso.splice(i,1)[0],a=d.stats[pid('A',match.a)],j=d.stats[pid('J',match.j)];
          if(p.resultado==='1'){a.v++;j.d++;}else if(p.resultado==='2'){j.v++;a.d++;}else{a.t++;j.t++;}
          d.historial.push({...match,resultado:p.resultado,tanda:d.tanda});msg='Resultado registrado. Ambos jugadores quedan libres.';break;
        }
        case 'reiniciar':d=fresh();msg='Torneo reiniciado.';break;
        default:fail('Acción no válida.');
      }
      try{localStorage.setItem(key,JSON.stringify(d));}catch{fail('No se pudo guardar en este navegador.');}
    }catch(e){d=JSON.parse(before);throw e;}
    return state(msg);
  }
  return {load:()=>state(),action};
})();
