'use strict';
// Motor de demostración autónomo. No incluye datos reales ni servidor Python.
const Demo = (() => {
  const key = 'ajedrez-demo-v7-2026';
  const courses = ['1.º ESO A','1.º ESO B','1.º ESO C','2.º ESO A','2.º ESO B','2.º ESO C','3.º ESO A','3.º ESO B','1.º Bachillerato'];
  const A = Array.from({length:85},(_,i)=>({grupo:'A',id:i+1,nombre:`Alumno de prueba ${String(i+1).padStart(2,'0')}`,curso:i<44?courses[Math.floor(i*6/44)]:courses[6+Math.floor((i-44)*3/41)]}));
  const J = Array.from({length:10},(_,i)=>({grupo:'J',id:i+1,nombre:`Jubilado de prueba ${String(i+1).padStart(2,'0')}`,curso:'Jubilados'}));
  const players = [...A,...J];
  const pid = (g,n)=>g+':'+n;
  const fresh = ()=>({finalizado:false,tanda:0,activos:[],restantes:A.map(p=>p.id),asignados:[],ausentes:[],curso:[],historial:[],numero:0,stats:Object.fromEntries(players.map(p=>[pid(p.grupo,p.id),{v:0,t:0,d:0}]))});
  let d=fresh();
  try { const saved=localStorage.getItem(key); if(saved) d=JSON.parse(saved); } catch { d=fresh(); }
  const absent=(g,n)=>d.ausentes.includes(pid(g,n));
  const available=(g,ids)=>ids.filter(n=>!absent(g,n));
  // Solo 1.º y 2.º de ESO pertenecen a la primera tanda.
  const early=id=>/^[12]eso/.test(A[id-1].curso.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,''));
  function groupsForNext(){
    const first=d.tanda===0;
    return {first, preferred:d.restantes.filter(id=>early(id)===first), other:d.restantes.filter(id=>early(id)!==first)};
  }
  function nextInfo(){
    const {first,preferred,other}=groupsForNext();
    return {primera:first,esperados:available('A',preferred).length,otros:available('A',other).length,inscritos:preferred.length};
  }
  // Claves independientes: A:1 y J:1 son personas distintas.
  const pairKeys=p=>p.p1&&p.p2?[p.p1,p.p2]:[pid('A',p.a),pid('J',p.j)];
  const byKey=new Map(players.map(p=>[pid(p.grupo,p.id),p]));
  const occupied=(g,n)=>d.curso.some(p=>pairKeys(p).includes(pid(g,n)));
  const pairId=(x,y)=>[x,y].sort().join('|');
  function fail(msg){throw Error(msg);}
  function match(p){
    const [x,y]=pairKeys(p).map(k=>byKey.get(k));
    return {id:p.id,jugador1:x.nombre,jugador2:y.nombre,curso1:x.curso,curso2:y.curso,grupo1:x.grupo,grupo2:y.grupo,desempate:!!p.desempate,titulo1:p.titulo1??!!p.desempate,titulo2:p.titulo2??!!p.desempate};
  }

  // Archivo independiente: guardar ANTES de borrar o sustituir el torneo activo.
  const archiveKey=key+'-historial-v1';
  function archives(){
    const raw=localStorage.getItem(archiveKey);
    if(raw===null)return [];
    const list=JSON.parse(raw);
    if(!Array.isArray(list)||list.some(e=>!e||typeof e.id!=='string'||!e.datos||!Array.isArray(e.datos.historial)||!Array.isArray(e.datos.curso)))fail('El historial de torneos no se puede leer. No se sobrescribirá.');
    return list;
  }
  function archiveCurrent(){
    if(!d.tanda&&!d.ausentes.length&&!d.curso.length&&!d.historial.length&&!d.finalizado)return false;
    const list=archives();
    const snapshot=JSON.parse(JSON.stringify(d));
    const last=list[list.length-1];
    // Si falló el guardado del nuevo torneo tras archivar, evitar una copia idéntica al reintentar.
    if(last&&JSON.stringify(last.datos)===JSON.stringify(snapshot))return true;
    const id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    list.push({id,fecha:new Date().toISOString(),datos:snapshot});
    try{localStorage.setItem(archiveKey,JSON.stringify(list));}
    catch{fail('No se pudo guardar la copia del torneo. El torneo activo no se ha borrado.');}
    return true;
  }
  function archiveInfo(){
    try{return {archivos:archives().slice().reverse().map(e=>({id:e.id,fecha:e.fecha,tanda:e.datos.tanda,finalizado:!!e.datos.finalizado,partidas:e.datos.historial.length,enCurso:e.datos.curso.length})),errorArchivo:''};}
    catch{return {archivos:[],errorArchivo:'No se puede leer el historial de torneos en este navegador.'};}
  }
  function archivePreview(id){
    const entry=archives().find(e=>e.id===id);
    if(!entry)fail('No se encuentra la copia seleccionada.');
    const current=d;
    try{d=JSON.parse(JSON.stringify(entry.datos));return state();}
    finally{d=current;}
  }
  function championship(ranking,group){
    const pool=ranking.filter(p=>p.grupo===group&&p.pj>0);
    if(!pool.length)return {candidatos:[],criterio:'Sin partidas disputadas'};
    const top=Math.max(...pool.map(p=>p.puntos));
    let tied=pool.filter(p=>p.puntos===top);
    let criterio='Puntos';
    if(tied.length>1){
      const keys=tied.map(p=>pid(p.grupo,p.id)), scores=new Map(keys.map(k=>[k,0])), meetings=new Map();
      for(const m of d.historial){
        const [x,y]=pairKeys(m);
        if(!scores.has(x)||!scores.has(y))continue;
        const k=pairId(x,y);meetings.set(k,(meetings.get(k)||0)+1);
        if(m.resultado==='1')scores.set(x,scores.get(x)+3);
        else if(m.resultado==='2')scores.set(y,scores.get(y)+3);
        else if(m.resultado==='3'){scores.set(x,scores.get(x)+1);scores.set(y,scores.get(y)+1);}
      }
      const complete=meetings.size===keys.length*(keys.length-1)/2&&new Set(meetings.values()).size===1;
      if(complete){
        const max=Math.max(...scores.values()), next=tied.filter(p=>scores.get(pid(p.grupo,p.id))===max);
        if(next.length<tied.length){tied=next;criterio='Enfrentamientos directos';}
      }
      if(tied.length>1){
        const most=Math.max(...tied.map(p=>p.v)),next=tied.filter(p=>p.v===most);
        if(next.length<tied.length){tied=next;criterio='Mayor número de victorias';}
      }
    }
    return {candidatos:tied.map(({nombre,curso,puntos,pj,v})=>({nombre,curso,puntos,pj,v})),criterio:tied.length===1?criterio:'Empate sin resolver'};
  }
  function state(mensaje){
    const participantes=players.map(p=>({...p,ausente:absent(p.grupo,p.id),ocupado:occupied(p.grupo,p.id)}));
    const clasificacion=participantes.map(p=>{const {v,t,d:der}=d.stats[pid(p.grupo,p.id)];return {...p,v,t,d:der,pj:v+t+der,puntos:3*v+t};}).filter(p=>(p.grupo==='J'||d.asignados.includes(p.id))&&(!p.ausente||p.pj)).sort((a,b)=>b.puntos-a.puntos||a.nombre.localeCompare(b.nombre,'es'));
    let last=null,pos=0;clasificacion.forEach((p,i)=>{if(p.puntos!==last){last=p.puntos;pos=i+1;}p.pos=pos;});
    return {mensaje,...archiveInfo(),finalizado:!!d.finalizado,campeones:{A:championship(clasificacion,'A'),J:championship(clasificacion,'J')},sinJugar:clasificacion.filter(p=>!p.ausente&&!p.pj).length,tanda:d.tanda,alumnos:available('A',d.activos).length,jubilados:available('J',J.map(p=>p.id)).length,ausentes:d.ausentes.length,restantes:available('A',d.restantes).length,tandaInfo:nextInfo(),curso:d.curso.map(match),historial:d.historial.slice().reverse().map(p=>({...match(p),resultado:p.resultado,tanda:p.tanda})),clasificacion,participantes};
  }
  function action(name,p={}){
    const before=JSON.stringify(d);let msg='';
    try {
      if(d.finalizado&&!['reiniciar','restaurar'].includes(name))fail('El torneo ya está finalizado.');
      switch(name){
        case 'finalizar': {
          if(d.tanda!==2||d.curso.length)fail('Finaliza la segunda tanda y registra todas las partidas en curso.');
          d.finalizado=true;msg='Torneo finalizado. Resultados guardados.';break;
        }
        case 'configurar': {
          if(d.tanda===2||d.curso.length)fail('No puedes cambiar de tanda mientras haya partidas o si ya estás en la segunda.');
          const {first,preferred,other}=groupsForNext();
          const ordered=[...preferred,...other], presentes=available('A',ordered);
          if(!Number.isInteger(p.cantidad)||p.cantidad<1||p.cantidad>presentes.length)fail(`Introduce entre 1 y ${presentes.length} alumnos presentes.`);
          const expected=available('A',preferred).length, excess=Math.max(0,p.cantidad-expected);
          if(excess&&p.confirmarCursos!==true)fail(first?'Se incluirían alumnos de 3.º o superiores. Confirma el cambio de cursos.':'Se incluirían alumnos de 1.º o 2.º de ESO. Confirma el cambio de cursos.');
          // Conservar los ausentes de los cursos asignados para permitir llegadas tardías.
          const selected=new Set(presentes.slice(0,p.cantidad));
          const end=ordered.indexOf(presentes[p.cantidad-1])+1;
          const assigned=ordered.filter((id,i)=>selected.has(id)||(absent('A',id)&&(i<end||(p.cantidad>=expected&&preferred.includes(id))||p.cantidad===presentes.length)));
          const assignedSet=new Set(assigned);
          d.activos=assigned;d.restantes=d.restantes.filter(id=>!assignedSet.has(id));
          d.asignados.push(...d.activos);d.tanda++;
          msg=`Tanda ${d.tanda} activada: ${p.cantidad} alumnos presentes.`+(excess?` Incluye ${excess} de otros cursos.`:'');break;
        }
        case 'ausencia': {
          const pl=players.find(x=>x.grupo===p.grupo&&x.id===p.id);if(!pl||typeof p.ausente!=='boolean')fail('Participante no válido.');
          if(p.ausente&&occupied(p.grupo,p.id))fail('Termina primero la partida de este participante.');
          const k=pid(p.grupo,p.id);d.ausentes=d.ausentes.filter(x=>x!==k);if(p.ausente)d.ausentes.push(k);msg=`${pl.nombre}: ${p.ausente?'ausente':'presente'}.`;break;
        }
        case 'sortear': {
          if(!d.tanda)fail('Configura primero la tanda.');
          if(d.curso.length>=14&&p.confirmarExceso!==true)fail('Hay 14 o más partidas en curso. Confirma antes de generar otra.');
          const a=available('A',d.activos).filter(n=>!occupied('A',n)).map(n=>pid('A',n));
          const j=available('J',J.map(x=>x.id)).filter(n=>!occupied('J',n)).map(n=>pid('J',n));
          const counts=new Map();
          // Alumnos que ya han completado una partida intergeneracional.
          const alumnosConJubilado=new Set();
          for(const h of d.historial){
            const [x,y]=pairKeys(h),k=pairId(x,y);
            counts.set(k,(counts.get(k)||0)+1);
            if(x[0]!==y[0])alumnosConJubilado.add(x[0]==='A'?x:y);
          }
          const primeraMixta=pair=>pair.mixta&&!alumnosConJubilado.has(pair.p1[0]==='A'?pair.p1:pair.p2);
          const pairs=[];
          const add=(x,y)=>pairs.push({p1:x,p2:y,repeticiones:counts.get(pairId(x,y))||0,mixta:x[0]!==y[0]});
          for(const x of a)for(const y of j)add(x,y);
          for(const group of [a,j])for(let x=0;x<group.length;x++)for(let y=x+1;y<group.length;y++)add(group[x],group[y]);
          if(!pairs.length)fail('No hay dos jugadores libres disponibles.');
          // Desempate del liderato durante las partidas normales, por categoría y con la clasificación compartida.
          const pj=k=>{const s=d.stats[k];return s.v+s.t+s.d;};
          // Participación de esta tanda: empieza en cero para todos, incluidos los jubilados.
          // Se reconstruye del historial para conservar compatibilidad con las copias guardadas.
          const gamesThisShift=new Map();
          for(const h of d.historial)if(h.tanda===d.tanda){
            for(const k of pairKeys(h))gamesThisShift.set(k,(gamesThisShift.get(k)||0)+1);
          }
          const pjTanda=k=>gamesThisShift.get(k)||0;
          const points=k=>3*d.stats[k].v+d.stats[k].t;
          const leaders=new Map();
          for(const group of ['A','J']){
            const ranked=players.filter(q=>q.grupo===group&&(group==='J'||d.asignados.includes(q.id))).map(q=>pid(group,q.id)).filter(k=>!d.ausentes.includes(k)||pj(k)>0);
            const top=Math.max(0,...ranked.map(points));
            leaders.set(group,new Set(top>0?ranked.filter(k=>points(k)===top):[]));
          }
          // Un jugador disputa el liderato si comparte el primer puesto de su categoría.
          const title=k=>leaders.get(k[0]).size>1&&leaders.get(k[0]).has(k);
          const isTie=pair=>!pair.mixta&&title(pair.p1)&&title(pair.p2);
          const lastByPlayer=new Map();
          for(const h of d.historial)for(const k of pairKeys(h))lastByPlayer.set(k,h);
          const recentlyDrew=pair=>{
            const last=lastByPlayer.get(pair.p1);
            return !!(last&&last===lastByPlayer.get(pair.p2)&&last.resultado==='3');
          };
          const priority=pair=>{
            const x=pjTanda(pair.p1),y=pjTanda(pair.p2);
            const t1=title(pair.p1),t2=title(pair.p2);
            // No repetir inmediatamente unas tablas si existen alternativas.
            const contest=recentlyDrew(pair)?3:
              pair.mixta&&t1&&t2?0:isTie(pair)?1:pair.mixta&&(t1||t2)?2:3;
            // Primera partida intergeneracional, participación, lucha por liderato,
            // preferencia mixta, evitar repeticiones y equilibrar participación.
            return [primeraMixta(pair)?0:1,Number(x>0)+Number(y>0),contest,pair.mixta?0:1,pair.repeticiones,Math.max(x,y),Math.min(x,y)];
          };
          let best=null,fair=[];
          for(const pair of pairs){
            const score=priority(pair);
            const cmp=best?score.reduce((diff,v,i)=>diff||v-best[i],0):-1;
            if(cmp<0){best=score;fair=[pair];}
            else if(cmp===0)fair.push(pair);
          }
          const selected=fair[Math.floor(Math.random()*fair.length)];
          const {p1,p2,repeticiones}=selected,desempate=isTie(selected),titulo1=title(p1),titulo2=title(p2);
          d.curso.push({p1,p2,id:++d.numero,desempate,titulo1,titulo2});
          msg='Partida '+d.numero+' generada.'+(desempate?' Desempate directo del liderato.':selected.mixta&&(titulo1||titulo2)?' Enfrentamiento intergeneracional por el liderato.':'')+(repeticiones?' Enfrentamiento repetido.':'');break;
        }
        case 'terminar': {
          const i=d.curso.findIndex(x=>x.id===p.id);if(i<0)fail('La partida ya no está en curso.');if(!['1','2','3'].includes(p.resultado))fail('Resultado no válido.');
          const match=d.curso.splice(i,1)[0], [k1,k2]=pairKeys(match), a=d.stats[k1],j=d.stats[k2];
          if(p.resultado==='1'){a.v++;j.d++;}else if(p.resultado==='2'){j.v++;a.d++;}else{a.t++;j.t++;}
          d.historial.push({...match,resultado:p.resultado,tanda:d.tanda});msg='Resultado registrado. Ambos jugadores quedan libres.';break;
        }
        case 'reiniciar': {
          const saved=archiveCurrent();d=fresh();
          msg=saved?'Torneo reiniciado. La copia anterior está en Historial de torneos.':'Torneo reiniciado.';break;
        }
        case 'restaurar': {
          const entry=archives().find(e=>e.id===p.id);
          if(!entry)fail('No se encuentra el torneo seleccionado.');
          archiveCurrent();
          d=JSON.parse(JSON.stringify(entry.datos));
          msg='Torneo restaurado. Las copias anteriores se conservan.';break;
        }
        default:fail('Acción no válida.');
      }
      try{localStorage.setItem(key,JSON.stringify(d));}catch{fail('No se pudo guardar en este navegador.');}
    }catch(e){d=JSON.parse(before);throw e;}
    return state(msg);
  }
  return {load:()=>state(),action,archivePreview};
})();
