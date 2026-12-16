'use strict';
const $ = id => document.getElementById(id);
let state = null, preparing = false, busy = false, currentView = 'panel', entryReminderShown = false, attendanceReviewed = false;
const titles = {panel:['Panel de control','Gestiona los enfrentamientos del torneo de ajedrez.'],clasificacion:['Clasificación','Consulta la puntuación general de ambas tandas.'],ausencias:['Asistencia','Registra las personas que no han asistido.'],historial:['Historial','Revisa las partidas y los resultados registrados.']};
function el(tag, text, cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function show(view){currentView=view;document.querySelectorAll('.view').forEach(n=>n.hidden=n.id!==view);document.querySelectorAll('nav button').forEach(n=>n.classList.toggle('active',n.dataset.view===view));$('title').textContent=titles[view][0];$('subtitle').textContent=titles[view][1];if(state)render();}
function notice(text,error=false){$('notice').hidden=!text;$('notice').textContent=text||'';$('notice').classList.toggle('error',error);}
async function load(){try{state=Demo.load();render();if(!entryReminderShown){entryReminderShown=true;if(state.finalizado)showChampions();else showAttendanceReminder(false);}}catch(e){notice(e.message,true);$('saved').textContent='Error de carga';}}
async function action(accion,params={}){if(!state||busy)return false;busy=true;try{state=Demo.action(accion,params);if(accion==='ausencia'&&(state.tanda===0||preparing))attendanceReviewed=false;notice(state.mensaje);return true;}catch(e){notice(e.message,true);await load();return false;}finally{busy=false;render();}}
function norm(x){return x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
function courseFilters(){const courses=[...new Set(state.participantes.map(p=>p.curso))];for(const id of ['rankCourse','attendanceCourse']){const select=$(id),prev=select.value;select.replaceChildren(new Option('Todos los cursos',''),...courses.map(c=>new Option(c,c)));if(courses.includes(prev))select.value=prev;}}
function playerCell(name,course){const box=el('div',undefined,'player-cell');box.append(el('strong',name),el('small',course,'course-label'));return box;}
function empty(container,msg,cols){container.replaceChildren();if(cols){let tr=el('tr'),td=el('td',msg,'table-empty');td.colSpan=cols;tr.append(td);container.append(tr);}else{let box=el('div',undefined,'empty');box.append(el('span','♞','symbol'),el('strong',msg),el('p',state.tanda?'Genera un enfrentamiento para comenzar una partida.':'Activa la primera tanda para empezar.'));container.append(box);}}
function row(container,values){const tr=el('tr');values.forEach(v=>{const td=el('td');if(v instanceof Node)td.append(v);else td.textContent=v;tr.append(td);});container.append(tr);return tr;}
function render(){if(!state)return;const s=state;const setup=s.tanda===0||preparing;$('tanda').textContent=s.finalizado?'Torneo finalizado':s.tanda?'Tanda '+s.tanda+' de 2':'Sin iniciar';$('saved').textContent='Guardado en este navegador';$('setup').hidden=!setup;$('setupTitle').textContent=s.tanda?'Configurar segunda tanda':'Configurar primera tanda';$('setupHint').textContent=`${s.tandaInfo.primera?'1.º y 2.º de ESO':'3.º y cursos superiores'}: ${s.tandaInfo.esperados} alumnos no marcados como ausentes (${s.tandaInfo.inscritos} pendientes inscritos). Otros cursos pendientes: ${s.tandaInfo.otros}.`;updateCourseHint();$('cantidad').max=s.restantes;$('cancelSetup').hidden=!preparing;$('backSetup').hidden=!setup;renderAttendanceGate(setup);$('start').disabled=busy||!s.restantes||!attendanceReviewed;$('draw').disabled=busy||!s.tanda||preparing||s.finalizado;$('next').disabled=busy||s.tanda!==1||!!s.curso.length||!s.restantes||preparing;
$('mAlumnos').textContent=s.alumnos;$('mJubilados').textContent=s.jubilados;$('mCurso').textContent=s.curso.length;$('mHistorial').textContent=s.historial.length;$('matchCount').textContent=s.curso.length;
const steps=$('steps');steps.replaceChildren();for(let i=1;i<=2;i++){const done=s.finalizado||s.tanda>i, active=!s.finalizado&&s.tanda===i;let div=el('div',undefined,'step'+(done?' done':active?' active':''));let icon=el('i',done?'✓':i),label=el('div');label.append(el('strong',`Tanda ${i}`),el('small',done?'Finalizada':active?'Activa':'Pendiente'));div.append(icon,label);steps.append(div);}
const matches=$('matches');matches.replaceChildren();if(!s.curso.length)empty(matches,'No hay partidas en curso');else for(const p of s.curso){const card=el('div',undefined,'match'),meta=el('div',undefined,'match-meta');meta.append(el('span','Partida '+p.id+(p.desempate?' · Desempate del liderato':'')),el('span','En curso','live'));const players=el('div',undefined,'players');for(const [group,name,course] of [[0,p.jugador1,p.curso1],[1,p.jugador2,p.curso2]]){if(group===1)players.append(el('span','VS','vs'));const player=el('div',undefined,'player');player.append(el('small',course),el('strong',name));players.append(player);}const btn=el('button','Terminar partida','secondary');btn.addEventListener('click',()=>openResult(p));card.append(meta,players,btn);matches.append(card);}
courseFilters();renderRank();renderAttendance();renderHistory();renderFinalControl();}
function renderRank(){if(!state)return;const body=$('ranking'),g=$('rankFilter').value,c=$('rankCourse').value;body.replaceChildren();const filas=state.clasificacion.filter(x=>(!g||x.grupo===g)&&(!c||x.curso===c));if(!filas.length)return empty(body,'No hay participantes para mostrar.',8);for(const f of filas){row(body,[f.pos,f.nombre,el('span',f.curso,'pill course-pill'),f.pj,f.v,f.t,f.d,el('span',f.puntos,'points')]);}}
function renderAttendance(){if(!state)return;const body=$('attendance'),q=norm($('search').value.trim()),g=$('groupFilter').value,c=$('attendanceCourse').value,filter=$('attendanceFilter').value;body.replaceChildren();$('absCount').textContent=state.ausentes+' ausentes';const list=state.participantes.filter(p=>(!q||norm(p.nombre+' '+p.curso).includes(q))&&(!g||p.grupo===g)&&(!c||p.curso===c)&&(!filter||(filter==='ausentes')===p.ausente));if(!list.length)return empty(body,'No hay coincidencias.',5);for(const p of list){const status=p.ausente?'Ausente':p.ocupado?'Jugando':'No marcado ausente';const btn=el('button',p.ausente?'Marcar presente':'Marcar ausente','row-action');btn.disabled=busy||p.ocupado||state.finalizado;btn.addEventListener('click',()=>action('ausencia',{grupo:p.grupo,id:p.id,ausente:!p.ausente}));row(body,[p.id,p.nombre,el('span',p.curso,'pill course-pill'),el('span',status,'pill '+(p.ausente?'absent':'present')),btn]);}}
function renderHistory(){if(!state)return;const body=$('history');body.replaceChildren();if(!state.historial.length)return empty(body,'Todavía no hay resultados registrados.',5);for(const h of state.historial)row(body,['#'+h.id,playerCell(h.jugador1,h.curso1),playerCell(h.jugador2,h.curso2),h.resultado==='3'?'Tablas':'Victoria: '+(h.resultado==='1'?h.jugador1:h.jugador2),h.tanda]);}
function openResult(p){const options=$('resultOptions');options.replaceChildren();$('resultTitle').textContent='Terminar partida '+p.id;for(const [r,label,detail] of [['1',p.jugador1,p.curso1+' · Victoria · 3 puntos'],['2',p.jugador2,p.curso2+' · Victoria · 3 puntos'],['3','Tablas','1 punto para cada participante']]){const btn=el('button',undefined,'result-choice');btn.type='button';btn.append(el('strong',label),el('small',detail));btn.onclick=async()=>{if(await action('terminar',{id:p.id,resultado:r}))$('resultDialog').close();};options.append(btn);}$('resultDialog').showModal();}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.view));$('rankFilter').onchange=renderRank;$('rankCourse').onchange=renderRank;for(const id of ['search','groupFilter','attendanceCourse','attendanceFilter'])$(id).addEventListener(id==='search'?'input':'change',renderAttendance);$('setupAttendance').onclick=()=>show('ausencias');$('confirmAttendance').onclick=confirmAttendanceReview;$('backSetup').onclick=()=>show('panel');$('draw').onclick=()=>drawWithAnnouncement();$('next').onclick=()=>{preparing=true;attendanceReviewed=false;$('cantidad').value='';render();showAttendanceReminder(true);};$('cancelSetup').onclick=()=>{preparing=false;attendanceReviewed=false;render();};$('start').onclick=()=>activateShift();$('cantidad').addEventListener('input',updateCourseHint);$('reset').onclick=()=>{$('resetDialog').returnValue='cancel';$('resetDialog').showModal();};$('resetDialog').addEventListener('close',async()=>{if($('resetDialog').returnValue==='confirm'&&await action('reiniciar')){preparing=false;attendanceReviewed=false;$('cantidad').value='';show('panel');showAttendanceReminder(true);}});installFinalControl();load();

// Mostrar únicamente el enfrentamiento que acaba de generarse.
async function drawWithAnnouncement(confirmarExceso=false){
    if(!state || busy || $('newMatchDialog').open || $('boardWarning').open) return;
    if(state.curso.length>=17 && confirmarExceso!==true){
        $('boardWarningCount').textContent=state.curso.length;
        $('boardWarning').returnValue='cancel';
        $('boardWarning').showModal();
        return;
    }
    const previousIds = new Set(state.curso.map(p => p.id));
    if(!await action('sortear',{confirmarExceso:confirmarExceso===true})) return;
    const p = state.curso.find(match => !previousIds.has(match.id));
    if(!p) return;
    $('newMatchTitle').textContent = p.desempate ? 'DESEMPATE · '+(p.grupo1==='A'?'Alumnos':'Jubilados')+' · Partida '+p.id : 'Partida ' + p.id;
    $('newMatchStudent').textContent = p.jugador1;
    $('newMatchStudentCourse').textContent = p.curso1;
    $('newMatchRetiree').textContent = p.jugador2;
    $('newMatchRetireeCourse').textContent = p.curso2;
    const dialog = $('newMatchDialog');
    dialog.showModal();
    setTimeout(() => { if(dialog.open) dialog.close(); }, 5000);
}
$('newMatchDialog').addEventListener('cancel', event => event.preventDefault());

$('boardWarning').addEventListener('close',()=>{if($('boardWarning').returnValue==='confirm')drawWithAnnouncement(true);});

function updateCourseHint(){
  if(!state)return;
  const n=Number($('cantidad').value), info=state.tandaInfo, excess=n-info.esperados;
  const hint=$('courseHint');
  hint.hidden=!(Number.isInteger(n)&&n>0&&excess>0&&n<=state.restantes);
  if(!hint.hidden)hint.textContent='⚠ Se incluirían '+excess+' alumnos de '+(info.primera?'3.º o cursos superiores.':'1.º o 2.º de ESO.');
}
async function activateShift(confirmarCursos=false){
  if(!state||busy||$('courseWarning').open)return;
  if(!attendanceReviewed){notice('Primero revisa las ausencias y confirma la asistencia.',true);show('ausencias');return;}
  const cantidad=Number($('cantidad').value),info=state.tandaInfo;
  if(!Number.isInteger(cantidad)||cantidad<1||cantidad>state.restantes){notice('Introduce entre 1 y '+state.restantes+' alumnos presentes.',true);return;}
  if(cantidad>info.esperados&&confirmarCursos!==true){
    $('courseWarningCount').textContent=cantidad-info.esperados;
    $('courseWarningGroup').textContent=info.primera?'3.º o cursos superiores':'1.º o 2.º de ESO';
    $('courseWarningExpected').textContent='Hay '+info.esperados+' alumnos disponibles de los cursos de esta tanda. Revisa las ausencias y el número de presentes.';
    $('courseWarning').returnValue='cancel';
    $('courseWarning').showModal();return;
  }
  if(await action('configurar',{cantidad,confirmarCursos:confirmarCursos===true})){preparing=false;attendanceReviewed=false;$('cantidad').value='';render();}
}
$('courseWarning').addEventListener('close',()=>{if($('courseWarning').returnValue==='confirm')activateShift(true);});

function showAttendanceReminder(forSetup){
  if(!state)return;
  const dialog=$('attendanceReminder');
  if(dialog.open)return;
  const starting=forSetup||state.tanda===0||preparing;
  $('attendanceReminderTitle').textContent=starting?'Antes de empezar la tanda '+(state.tanda+1):'Recordatorio de asistencia';
  $('attendanceReminderContext').textContent=starting?(state.tanda===0?'Primera tanda: 1.º y 2.º de ESO + jubilados.':'Segunda tanda: 3.º y cursos superiores + jubilados.'):'Hay una tanda activa. Puedes continuar sin reiniciarla. Para preparar una nueva tanda, sigue este orden:';
  $('reminderClose').hidden=starting;dialog.returnValue=starting?'attendance':'close';dialog.showModal();
}
$('attendanceReminder').addEventListener('cancel',e=>{if(state&&(state.tanda===0||preparing))e.preventDefault();});
$('attendanceReminder').addEventListener('close',()=>{if($('attendanceReminder').returnValue==='attendance')show('ausencias');});
function renderAttendanceGate(setup){
  $('attendanceReview').hidden=!setup;
  $('attendanceReviewFinish').hidden=!setup;
  $('confirmAttendance').disabled=busy;
  $('cantidad').disabled=!attendanceReviewed||busy;
  $('cantidad').placeholder=attendanceReviewed?'Ej. '+state.tandaInfo.esperados:'Primero revisa asistencia';
  $('attendanceGate').classList.toggle('reviewed',attendanceReviewed);
  $('attendanceGateTitle').textContent=attendanceReviewed?'✓ PASO 1 COMPLETADO · INTRODUCE LOS ALUMNOS PRESENTES':'PASO 1 OBLIGATORIO: REVISAR ASISTENCIA';
  $('attendanceGateText').textContent=attendanceReviewed?'Asistencia revisada. Introduce el número real de alumnos presentes, sin contar a los jubilados.':'Antes de introducir el número de alumnos, marca a todos los alumnos de esta tanda y jubilados que no hayan venido. Si no falta nadie, también debes confirmar la revisión.';
  $('setupAttendance').textContent=attendanceReviewed?'1. Volver a revisar asistencia':'1. Revisar asistencia';
  $('attendanceReviewContext').textContent=(state.tandaInfo.primera?'Primera tanda: 1.º y 2.º de ESO + jubilados.':'Segunda tanda: 3.º y cursos superiores + jubilados.')+' Alumnos de los cursos de esta tanda no marcados ausentes: '+state.tandaInfo.esperados+'. Jubilados no marcados ausentes: '+state.jubilados+'.';
}
function confirmAttendanceReview(){
  if(!state||busy||!(state.tanda===0||preparing))return;
  attendanceReviewed=true;
  $('cantidad').value=state.tandaInfo.esperados||'';
  show('panel');
  $('cantidad').focus();
}


function installFinalControl(){
  const button=el('button','Finalizar torneo y ver campeones','primary full');
  button.id='finishTournament';button.type='button';button.style.marginTop='12px';
  $('next').after(button);
  const dialog=el('dialog');dialog.id='championsDialog';dialog.setAttribute('aria-label','Resultados del torneo');
  Object.assign(dialog.style,{width:'min(960px, 92vw)',maxHeight:'90vh',overflow:'auto',background:'#171713',color:'#fff5d8',border:'2px solid #cba54a',borderRadius:'14px',padding:'clamp(16px, 3vw, 36px)',textAlign:'center'});
  document.body.append(dialog);
  button.onclick=()=>state.finalizado?showChampions():confirmTournamentEnd();
}
function renderFinalControl(){
  const b=$('finishTournament');
  b.hidden=state.tanda!==2;
  b.disabled=busy||(!state.finalizado&&state.curso.length>0);
  b.textContent=state.finalizado?'Ver campeones del torneo':'Finalizar torneo y ver campeones';
  b.title=state.curso.length?'Registra antes todas las partidas en curso.':'';
}
function confirmTournamentEnd(){
  if(!state||busy||state.tanda!==2||state.curso.length||state.finalizado)return;
  const dialog=$('championsDialog');
  dialog.replaceChildren(el('h2','¿Finalizar el torneo?'),el('p','Se cerrarán las dos tandas. No podrás crear más partidas ni cambiar resultados.'));
  if(state.sinJugar)dialog.append(el('p','ATENCIÓN: '+state.sinJugar+' participantes no han disputado ninguna partida.'));
  const cancel=el('button','Volver al torneo','secondary'),finish=el('button','Sí, finalizar torneo','primary');
  cancel.type=finish.type='button';cancel.onclick=()=>dialog.close();
  finish.onclick=async()=>{if(await action('finalizar'))showChampions();};
  dialog.append(cancel,finish);if(!dialog.open)dialog.showModal();
}
function showChampions(){
  const dialog=$('championsDialog');dialog.replaceChildren();
  const title=el('h2','♛  CAMPEONES DEL TORNEO  ♛');title.style.color='#e5bd65';title.style.fontSize='clamp(24px, 4vw, 44px)';dialog.append(title);
  const grid=el('div');Object.assign(grid.style,{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,270px),1fr))',gap:'18px',margin:'24px 0'});
  for(const [group,label] of [['J','JUBILADOS'],['A','ALUMNOS']]){
    const data=state.campeones[group],box=el('section');
    Object.assign(box.style,{background:'#28251b',border:'1px solid #cba54a',padding:'24px 12px',borderRadius:'10px'});
    const heading=el('h3',data.candidatos.length===1?'GANADOR DE '+label:data.candidatos.length?'EMPATE EN '+label:'SIN GANADOR · '+label);heading.style.color='#e5bd65';box.append(heading);
    for(const p of data.candidatos){const name=el('div',p.nombre);Object.assign(name.style,{fontSize:'clamp(23px,4vw,42px)',fontWeight:'bold',overflowWrap:'anywhere'});box.append(name,el('p',p.puntos+' puntos · '+p.v+' victorias · '+p.pj+' partidas'));}
    box.append(el('p',data.criterio));if(data.candidatos.length>1)box.append(el('p','La organización debe resolver el empate.'));grid.append(box);
  }
  dialog.append(grid,el('p','Proyecto de Álex Valiente Cebrián'));
  const close=el('button','Volver a la clasificación','secondary');close.type='button';close.onclick=()=>{dialog.close();show('clasificacion');};dialog.append(close);if(!dialog.open)dialog.showModal();
}
