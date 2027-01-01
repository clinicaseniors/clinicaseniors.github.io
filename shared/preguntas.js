/* ESCALAS CON SUS PREGUNTAS — se carga antes de valoracion.js.
   El médico responde; la suma sale sola y en el expediente queda qué se preguntó y qué se respondió. */
['f_civil','ago_metodo','ago_vph','vac_vph'].forEach(i=>conLibre($id(i)));
['f_sexo','cp_sexo','ic_urg'].forEach(i=>conLibre($id(i),true));

const sumar=v=>Math.round(v.reduce((a,b)=>a+(b||0),0)*100)/100;
/* Las del riesgo cardiovascular. q: [pregunta, puntos, auto(v)→true/false/null según lo ya escrito en la valoración] */
const numVC=x=>parseFloat(String(x==null?'':x).replace(',','.'));
const antVC=x=>v=>(v.ant||[]).includes(x)?true:null;
const imcVC=f=>v=>{ const i=numVC(vcIMC(v)); return i>0? f(i) : null; };
const edadVC=n=>v=>{ const e=numVC(v.edad); return e>0? e>n : null; };
function metsDe(d){ return Math.floor((0.43*d+9.6)/3.5*10+1e-9)/10; }   // hacia abajo: 3.97 no es 4
const claseMax=v=>['I','II','III','IV'][Math.max(1,...v.map(x=>x||0))-1];
const claseGold=t=>t<=5?'Clase I':t<=12?'Clase II':t<=25?'Clase III':'Clase IV';
const ESC_CV={
  mets:{n:'Capacidad funcional (METs)', fuente:'Cuestionario DASI (Duke). ¿Puede el paciente…', q:[
    ['Cuidarse solo: comer, vestirse, bañarse, usar el inodoro',2.75],['Caminar dentro de la casa',1.75],['Caminar 1 o 2 cuadras en terreno plano',2.75],
    ['Subir un piso de escaleras o una cuesta',5.5],['Correr una distancia corta',8],['Oficio liviano: sacudir, lavar platos',2.7],
    ['Oficio moderado: barrer, pasar aspiradora, cargar las compras',3.5],['Oficio pesado: restregar pisos, mover muebles pesados',8],
    ['Trabajo de patio: rastrillar, desyerbar, chapear',4.5],['Tener relaciones sexuales',5.25],
    ['Ejercicio moderado: bailar, boliche, tenis en parejas, lanzar una pelota',6],['Deporte intenso: nadar, fútbol, baloncesto, tenis individual',7.5]],
    cat:v=>metsDe(sumar(v))>=4?'≥ 4 METs':'< 4 METs', num:v=>`DASI ${sumar(v)} ≈ ${metsDe(sumar(v)).toFixed(1)} METs`, ne:'No se puede evaluar (no camina, está en cama…)',
    nota:'Un DASI de 34 o menos se asocia a más riesgo, aunque dé 4 METs o más.'},
  asa:{n:'Estado físico ASA', fuente:'Manda la respuesta Sí de mayor clase. Todo No = ASA I.', q:[
    ['Enfermedad leve y controlada (HTA, diabetes, asma…) sin limitación',2],['Fuma actualmente',2],['Embarazo',2],['IMC entre 30 y 39.9',2,imcVC(i=>i>=30&&i<40)],
    ['HTA o diabetes mal controlada, o EPOC',3],['IMC de 40 o más',3,imcVC(i=>i>=40)],['Hepatitis activa o dependencia del alcohol',3],['Marcapasos, o fracción de eyección moderadamente reducida',3],
    ['Infarto, ACV, AIT o stent hace más de 3 meses',3],['Enfermedad renal terminal en diálisis regular',3],
    ['Infarto, ACV, AIT o stent hace menos de 3 meses',4],['Isquemia cardíaca en curso o valvulopatía severa',4],['Fracción de eyección severamente reducida',4],['Sepsis, choque, o enfermedad renal terminal sin diálisis regular',4]],
    cat:claseMax, num:()=>''},
  stop:{n:'Apnea del sueño (STOP-Bang)', fuente:'1 punto cada Sí. De 3 en adelante: riesgo intermedio-alto.', q:[
    ['¿Ronca fuerte?',1],['¿Cansancio o sueño durante el día?',1],['¿Le han visto dejar de respirar dormido(a)?',1],['¿Tiene o toma tratamiento para presión alta?',1,antVC('HTA')],
    ['IMC mayor de 35',1,imcVC(i=>i>35)],['Edad mayor de 50 años',1,edadVC(50)],['Cuello mayor de 40 cm',1],['Sexo masculino',1,v=>v._sexo==='Masculino'?true:v._sexo==='Femenino'?false:null]],
    cat:v=>sumar(v)<=2?'Bajo riesgo':'Riesgo intermedio-alto', num:v=>sumar(v)+' de 8'},
  rcri:{n:'Índice Cardíaco Revisado (RCRI / Lee)', fuente:'1 punto cada Sí.', q:[
    ['Cirugía de alto riesgo (intraperitoneal, intratorácica, vascular suprainguinal)',1],['Cardiopatía isquémica',1,antVC('Cardiopatía isquémica')],['Insuficiencia cardíaca',1,antVC('Insuf. cardíaca')],['Enfermedad cerebrovascular',1,antVC('ACV/AIT')],
    ['DM tratada con insulina',1,v=>(v.ant||[]).includes('DM')? (v.insulina==='Sí'?true:v.insulina==='No'?false:null) : null],['Creatinina preoperatoria ≥ 2.0 mg/dL',1,v=>{ const c=numVC(v.cr); return c>0? c>=2 : null; }]],
    cat:v=>sumar(v)+' / 6 pts', num:()=>''},
  goldman:{n:'Criterios de Goldman', fuente:'I: 0–5 · II: 6–12 · III: 13–25 · IV: 26 o más puntos.', q:[
    ['Tercer ruido (S3) o ingurgitación yugular',11],['Infarto en los últimos 6 meses',10],['Más de 5 extrasístoles ventriculares por minuto',7],
    ['Ritmo no sinusal, o extrasístoles auriculares, en el último ECG',7,v=>/fibrilaci|flutter|marcapasos|uni[oó]n/i.test(v.ritmo||'')||/extras[ií]stoles auriculares/i.test(v.hallazgos||'')?true:null],
    ['Edad mayor de 70 años',5,edadVC(70)],['Cirugía de emergencia',4],['Cirugía intraperitoneal, intratorácica o de aorta',3],['Estenosis aórtica importante',3],
    ['Mal estado general: PO₂ <60, PCO₂ >50, K <3, HCO₃ <20, creatinina >3, enfermedad hepática o encamado',3,v=>numVC(v.cr)>3?true:null]],
    cat:v=>claseGold(sumar(v)), num:v=>sumar(v)+' puntos'}
};
/* resultado de una escala: queda firme cuando lo que falta ya no lo puede cambiar */
function escCV(k, e){
  const E=ESC_CV[k], r=(e&&e.r)||[], si=E.q.map((q,i)=>r[i]===1?q[1]:0), tope=E.q.map((q,i)=>r[i]===0?0:q[1]);
  const faltan=E.q.filter((q,i)=>r[i]!==0&&r[i]!==1).length;
  if(E.ne && e && e.ne) return {cat:'< 4 METs', faltan:0, txt:'< 4 METs · no evaluable'};
  const a=E.cat(si), firme= faltan===0 || (k!=='rcri' && a===E.cat(tope)), num=faltan?'':E.num(si);
  return {cat:firme?a:'', faltan, parcial:a, txt:firme? [k==='asa'?'ASA '+a:a, num].filter(Boolean).join(' · ') : ''};
}

/* ---------- las mismas, y otras que faltaban, en la biblioteca 📊 Escalas ---------- */
(function(){
  const sn=q=>q.map(x=>[x[0],[['Sí',x[1]],['No',0]]]), c=ESC_CV;
  ESCALAS.push(
   {id:'dasi', n:'DASI — Capacidad funcional (METs)', e:['cardio','interna','geriatria','cirugia','rehab'], d:c.mets.fuente, q2:sn(c.mets.q), total:sumar, unidad:'puntos DASI', r:t=>`≈ ${metsDe(t).toFixed(1)} METs (${metsDe(t)>=4?'≥ 4 METs':'< 4 METs'})`},
   {id:'asa', n:'ASA — Estado físico antes de la anestesia', e:['cirugia','cardio','interna','orto','gineco'], d:c.asa.fuente, q2:sn(c.asa.q), sinPts:true, r:(t,v)=>'ASA '+claseMax(v)},
   {id:'rcri', n:'RCRI / Lee — Riesgo cardíaco en cirugía', e:['cardio','interna','cirugia','geriatria'], d:c.rcri.fuente, q2:sn(c.rcri.q), unidad:'de 6 puntos', r:t=>t===0?'Riesgo más bajo':t===1?'Riesgo bajo':t===2?'Riesgo intermedio':'Riesgo ALTO'},
   {id:'goldman', n:'Goldman — Riesgo cardíaco en cirugía', e:['cardio','interna','cirugia'], d:c.goldman.fuente, q2:sn(c.goldman.q), r:claseGold},
   {id:'mmrc', n:'mMRC — Disnea', e:['neumo','interna','cardio','geriatria'], cl:[['0','Solo con ejercicio intenso'],['1','Al andar rápido en plano o subir una cuesta poco pronunciada'],['2','En plano camina más despacio que los de su edad, o tiene que parar a su propio paso'],['3','Tiene que parar a los 100 metros o a los pocos minutos en plano'],['4','No puede salir de casa, o se ahoga al vestirse']]},
   {id:'ccs', n:'CCS — Clase de angina', e:['cardio','interna'], cl:[['Clase I','Solo con esfuerzo intenso, rápido o prolongado'],['Clase II','Limitación leve: al caminar más de 2 cuadras o subir más de un piso'],['Clase III','Limitación marcada: al caminar 1 o 2 cuadras o subir un piso'],['Clase IV','Con cualquier actividad o en reposo']]},
   {id:'dn4', n:'DN4 — Dolor neuropático', e:['dolor','neuro','diabetes','rehab','interna'], o:SINO, q:['Quemazón','Sensación de frío doloroso','Descargas eléctricas','Hormigueo','Alfileres y agujas','Entumecimiento','Picazón','Examen: siente menos al tacto','Examen: siente menos al pinchazo','Examen: el roce causa o aumenta el dolor'], r:t=>t>=4?'Probable dolor neuropático':'Poco probable dolor neuropático'});
})();

/* ---------- qué se respondió, para guardarlo ---------- */
function escRespuestas(E){
  if(E.calc) return E.calc.map(c=>{ const el=$id('esc_'+E.id+'_'+c.k); return [c.n, c.o? ((el.options[el.selectedIndex]||{}).text||'—') : (el.value.trim()||'—')]; });
  const l=E.cl? [['Clasificación',E.cl.map(x=>[x[0]+(x[1]?' — '+x[1]:'')])]] : E.q2? E.q2 : E.q.map(q=>[q,E.o]);
  return l.map(([q,o],i)=>{ const j=[...document.querySelectorAll(`input[name="esc_${E.id}_${i}"]`)].findIndex(x=>x.checked); return [q, j<0?'Sin responder':o[j][0]]; });
}
function respHTML(resp, nota){
  if(!(resp||[]).length && !nota) return '';
  return `<details class="resp"><summary>Ver preguntas y respuestas</summary>${(resp||[]).map(([q,a])=>`<div class="resp-l"><span>${esc(q)}</span><b>${esc(a)}</b></div>`).join('')}${nota?`<div class="resp-l"><span>Comentario</span><b>${esc(nota)}</b></div>`:''}</details>`;
}

/* ---------- 🧮 en la valoración por especialidad: responder ahí mismo y que se llene el campo ---------- */
const CAMPO_ESCALA={barthel:'barthel',katz:'katz',lawton:'lawton',gds:'gds',mna:'mnasf',fragilidad:'frail',cognicion:'minicog',caidas:'morse',funcion:'barthel',wagner:'wagner',nyha:'nyha',ccs:'ccs',mmrc:'mmrc',act:'act',
  hemorroides:'goligher',incontinencia:'wexner',tfg:'ckdepi',ipss:'ipss',das28:'das28',glasgow:'glasgow',phq9:'phq9',gad7:'gad7',suicida:'cssrs',asa:'asa',abcde:'abcde',dn4:'dn4',ecog:'ecog'};
const CAMPO_CON_NOMBRE=['cognicion','caidas','funcion','suicida'];   // el campo admite varias escalas: se pone cuál fue
const _espCampoP=espCampo;
espCampo=function(k,c,v){
  const h=_espCampoP(k,c,v), id=CAMPO_ESCALA[c.k]; if(!id || !ESCALAS.some(E=>E.id===id)) return h;
  const E=ESCALAS.find(x=>x.id===id);
  return h.replace(/<\/div>$/,`<button type="button" class="btn btn-ghost btn-sm esc-abrir" onclick="escAbrir('${id}','esp_${k}_${c.k}','${c.k}')">🧮 Responder ${esc(E.n.split(' — ')[0])}</button></div>`);
};
let ESC_CAMPO=null;
function escAbrir(id, campo, k){
  const E=ESCALAS.find(x=>x.id===id); escCerrar(); ESC_CAMPO={campo,k};
  $id('listaEscalas').innerHTML='';   // que no haya dos copias de la misma escala
  const m=document.createElement('div'); m.id='escModal'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true'); m.innerHTML=`<div class="esc-caja"><button type="button" class="btn btn-ghost btn-sm" onclick="escCerrar()">✕ Cerrar</button>${escHTML(E,true)}</div>`;
  document.body.appendChild(m); m.querySelector('details').open=true;
}
function escCerrar(){ const m=$id('escModal'); if(m) m.remove(); ESC_CAMPO=null; }
function escUsar(id){
  const E=ESCALAS.find(x=>x.id===id), txt=escCalcular(id); if(!txt) return toast('Primero respondé la escala');
  let r=txt.slice(E.n.length+2); const el=$id(ESC_CAMPO.campo), con=CAMPO_CON_NOMBRE.includes(ESC_CAMPO.k);
  const p=currentPatientId && getPatient(currentPatientId); if(p) escAnotar(p,E,r);
  if(E.cl) r=r.split(' — ')[0].replace(/^(clase|grado|ecog|asa)\s+/i,''); else if(E.id==='asa') r=r.replace(/^ASA /,'');
  el.value=(con? E.n.split(' — ')[0]+': ' : '')+r; el.dispatchEvent(new Event('input',{bubbles:true}));
  escCerrar(); toast(p?'Listo ✓ Las respuestas quedaron en el expediente':'Listo ✓');
}
function escAnotar(p, E, resultado){
  const now=new Date().toISOString(), nota=($id('escNota_'+E.id)||{value:''}).value.trim();
  p.escalas=p.escalas||[];
  p.escalas.push({id:'es'+Date.now().toString(36)+Math.random().toString(36).slice(2,5), escala:E.id, nombre:E.n, resultado, resp:escRespuestas(E), nota, fecha:now, medicoId:YO.id, medicoNombre:YO.nombre, mod:now});
  p.modificado=now; saveDB(DB); registrar('Aplicó la escala '+E.n+' a', p.nombre);
}
