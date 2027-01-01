/* Valoración cardiológica (riesgo cardiovascular perioperatorio) y reportes ordenados en PDF — Clínica Seniors.
   Usa lo del expediente (index.html): getPatient, saveDB, DB, YO, FULL, $id, esc, toast, etc. */

/* ================= MOTOR DE PDF: filas con cuadros, casillas y texto que se acomoda solo ================= */
const PDFO = {AZUL:[30,58,138], TINTA:[31,41,55], LINEA:[203,213,225], W:215.9, H:279.4, X:11.4, ANCHO:193.1};
function pdfoFuente(){
  if(window.FUENTE_PDF) return Promise.resolve();
  return new Promise((ok,mal)=>{ const s=document.createElement('script'); s.src='shared/fuente-pdf.js'; s.onload=ok; s.onerror=()=>{ s.remove(); mal(new Error('fuente')); }; document.head.appendChild(s); });
}
async function pdfoNuevo(){
  await pdfoFuente();
  const doc=new window.jspdf.jsPDF({unit:'mm', format:'letter'});
  doc.addFileToVFS('dv.ttf', FUENTE_PDF.normal); doc.addFont('dv.ttf','dv','normal');
  doc.addFileToVFS('dvb.ttf', FUENTE_PDF.bold); doc.addFont('dvb.ttf','dv','bold');
  return doc;
}
/* quita los signos que la letra del PDF no tiene (emojis, etc.) */
function pdfoTxt(v){ return String(v==null?'':v).replace(/\r/g,'').replace(/\t/g,' ').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{260F}\u{2613}-\u{2712}\u{2714}-\u{27BF}\uFE0F\u200B-\u200D]/gu,''); }
/* piezas de una celda: B negrita · T texto · V dato (subrayado; vacío = raya) · C casilla · BR salto */
const B=t=>({k:'t',t,b:1}), T=t=>({k:'t',t}), BR={k:'br'};
const V=(v,min,o)=>Object.assign({k:'v', v:pdfoTxt(v).trim(), min:min||12}, o||{});
const C=(si,l,b)=>({k:'c', si:!!si, l, b});
function pdfoHoja(doc, k){
  const fs=7.55*k, lh=4.58*k, pad=1.75, mm=.352778;
  const H={doc, k, y:32.5, lh, pagina:1, tope:267, seco:false, alSaltar:null};
  const fuente=(b,tam)=>{ doc.setFont('dv', b?'bold':'normal'); doc.setFontSize((tam||1)*fs); };
  const ancho=(t,b,tam)=>{ fuente(b,tam); return doc.getTextWidth(t); };
  // acomoda las piezas en renglones
  function renglones(piezas, w, o){
    const R=[[]]; let x=0;
    const nuevo=()=>{ R.push([]); x=0; };
    const pon=a=>{ if(x+a.w>w+.05 && x>0 && !a.esp) nuevo(); if(a.esp && x===0) return; a.x=x; R[R.length-1].push(a); x+=a.w; };
    piezas.forEach(p=>{
      if(p.k==='br') return nuevo();
      if(p.k==='c'){ const wl=ancho(p.l,p.b); const c=2.45*k; pon({tipo:'c', si:p.si, l:p.l, b:p.b, c, w:c+.55+wl}); pon({esp:1, w:2.5*k}); return; }
      const sub=p.k==='v';
      if(sub && !p.v){ const lleno=p.fill? Math.max(6, w-x) : p.min*k; pon({tipo:'r', w: p.fill&&x<w-6? w-x : lleno}); return; }
      const txt=sub? p.v : pdfoTxt(p.t);
      txt.split('\n').forEach((ln,i)=>{
        if(i) nuevo();
        (ln.match(/ +|[^ ]+/g)||[]).forEach(tk=>{
          const esp=tk[0]===' ', b=p.b, tam=p.tam;
          if(esp) return pon({esp:1, w:ancho(tk,b,tam), sub});
          let wt=ancho(tk,b,tam);
          while(wt>w){ let n=tk.length; while(n>1 && ancho(tk.slice(0,n),b,tam)>w) n--; pon({tipo:'t',t:tk.slice(0,n),b,tam,sub,w:ancho(tk.slice(0,n),b,tam)}); tk=tk.slice(n); wt=ancho(tk,b,tam); }
          if(tk) pon({tipo:'t', t:tk, b, tam, sub, w:wt, col:p.col});
        });
      });
      if(p.fill && x<w-1) pon({tipo:'r', w:w-x});
    });
    while(o && o.min && R.length<o.min) R.push([]);
    return R;
  }
  function pinta(R, x0, y0, color){
    R.forEach((r,i)=>{
      const y=y0+i*lh;                     // línea base del renglón
      r.forEach(a=>{
        const x=x0+a.x;
        if(a.tipo==='r' || a.sub){ doc.setDrawColor(...PDFO.TINTA); doc.setLineWidth(.15); doc.line(x, y+.55*k, x+a.w, y+.55*k); }
        if(a.tipo==='t'){ fuente(a.b,a.tam); doc.setTextColor(...(a.col||color||PDFO.TINTA)); doc.text(a.t, x, y); }
        if(a.tipo==='c'){
          doc.setDrawColor(...PDFO.TINTA); doc.setLineWidth(.24); const ty=y-2.2*k;
          if(a.si){ doc.setFillColor(...PDFO.AZUL); doc.setDrawColor(...PDFO.AZUL); doc.rect(x,ty,a.c,a.c,'FD'); doc.setDrawColor(255,255,255); doc.setLineWidth(.42);
            doc.line(x+.5*k,ty+1.3*k,x+1.05*k,ty+1.85*k); doc.line(x+1.05*k,ty+1.85*k,x+2*k,ty+.6*k); }
          else doc.rect(x,ty,a.c,a.c);
          fuente(a.b); doc.setTextColor(...(color||PDFO.TINTA)); doc.text(a.l, x+a.c+.55, y);
        }
      });
    });
  }
  H.salto=function(){ if(!H.seco){ doc.addPage('letter'); if(H.alSaltar) H.alSaltar(); } H.pagina++; H.y=14; };
  H.barra=function(t, reserva){
    const h=5.05*k; if(H.y+1.75+h+(reserva||12)>H.tope) H.salto(); else H.y+=1.75*k;
    if(!H.seco){ doc.setFillColor(...PDFO.AZUL); doc.rect(PDFO.X,H.y,PDFO.ANCHO,h,'F'); fuente(1,1.02); doc.setTextColor(255,255,255); doc.text(pdfoTxt(t), PDFO.X+pad, H.y+3.45*k); }
    H.y+=h;
  };
  // fila: [{w:mm, p:[piezas], min:renglones, color, fondo, pintar(x,y,w,h)}]
  H.fila=function(celdas){
    const tot=celdas.reduce((a,c)=>a+c.w,0), esc1=PDFO.ANCHO/tot;
    celdas.forEach(c=>{ c.W=c.w*esc1; c.R=renglones(c.p||[], c.W-2*pad, c); });
    let n=Math.max(...celdas.map(c=>c.R.length)), desde=0;
    while(desde<n){
      let cabe=Math.floor((H.tope-H.y-1.05*k)/lh), faltan=n-desde;
      if(cabe<faltan && (celdas.length>1 || cabe<2)){ if(H.y>15){ H.salto(); continue; } cabe=faltan; }
      const m=Math.min(faltan, Math.max(1,cabe)), h=m*lh+1.05*k;
      if(!H.seco){
        let x=PDFO.X;
        celdas.forEach(c=>{
          if(c.fondo){ doc.setFillColor(...c.fondo); doc.rect(x,H.y,c.W,h,'F'); }
          doc.setDrawColor(...PDFO.LINEA); doc.setLineWidth(.25); doc.rect(x,H.y,c.W,h);
          pinta(c.R.slice(desde,desde+m), x+pad, H.y+3.75*k, c.color);
          if(c.pintar) c.pintar(x,H.y,c.W,h);
          x+=c.W;
        });
      }
      H.y+=h; desde+=m; if(desde<n) H.salto();
    }
  };
  H.texto=(t,x,y,o)=>{ if(H.seco) return; o=o||{}; doc.setFont('dv',o.b?'bold':'normal'); doc.setFontSize(o.fs||7.55); doc.setTextColor(...(o.color||PDFO.TINTA)); doc.text(pdfoTxt(t),x,y,{align:o.al||'left'}); };
  return H;
}
function pdfoLogo(doc){ try{ doc.addImage(CL_LOGO,'JPEG',PDFO.X-.6,6.6,62.6,62.6*260/700); }catch(e){} }
function pdfoRaya(doc,y){ doc.setDrawColor(...PDFO.AZUL); doc.setLineWidth(.45); doc.line(PDFO.X,y,PDFO.X+PDFO.ANCHO,y); }
function pdfoPie(H){
  const doc=H.doc, n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){ doc.setPage(i); pdfoRaya(doc,271.8);
    H.texto('Dirección: Tica bus 1/2c. al norte.  |  Teléfono: 2222-3467  |  WhatsApp: (505) 7742-1553 / (505) 8786-3608', PDFO.W/2, 275.3, {b:1,fs:7.5,al:'center',color:PDFO.AZUL});
    if(n>1) H.texto('Página '+i+' de '+n, PDFO.X+PDFO.ANCHO, 278.2, {fs:6,al:'right'}); }
}
function firmaDe(id){
  if(YO && id===YO.id) return firmaMed();
  const f=(FULL.medicos[id]||{}).firma; return f&&f.src? {src:f.src, tipo:f.src.indexOf('image/png')>0?'PNG':'JPEG', w:f.w, h:f.h} : null;
}
function especialistaEn(e, s){
  e=String(e||'').trim(); s=String(s||'').trim(); if(!e) return '';
  const t=(s && norm(e).indexOf(norm(s))<0)? e+' y '+s : e;
  return /^(medicina general|psicolog|fisioterapia|nutrici|enfermer)/i.test(norm(e))? t : 'Especialista en '+t;
}
function pdfoFirma(H, m){
  const doc=H.doc, y=262.2; if(H.seco) return;
  try{ const f=firmaDe(m.id); if(f){ let w=42, h=w*f.h/f.w; if(h>10.5){ h=10.5; w=h*f.w/f.h; } doc.addImage(f.src,f.tipo,64.9-w/2,y-h+1,w,h); } }catch(e){}
  doc.setDrawColor(...PDFO.TINTA); doc.setLineWidth(.2); doc.line(28.2,y,102.2,y); doc.line(131.3,y,187.7,y);
  H.texto(m.nombre||'', 65.2, y+4, {b:1,al:'center'}); H.texto(especialistaEn(m.esp,m.sub), 65.2, y+7.4, {al:'center'});
  H.texto(m.codigo?'Código MINSA '+m.codigo:'Código MINSA ____________', 159.5, y+4, {b:1,al:'center'});
}
function pdfoNombre(p){ return norm(p.nombre||'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,''); }

/* ================= VALORACIÓN CARDIOLÓGICA ================= */
const VC_ANT=['HTA','DM','Cardiopatía isquémica','Insuf. cardíaca','ACV/AIT','ERC','Valvulopatía/Arritmia','Tabaquismo'];
const VC_SINT=['Ninguno','Angina','Disnea de esfuerzo/reposo','Ortopnea','Síncope','Palpitaciones'];
const VC_RCRI=['Cirugía de alto riesgo (intraperitoneal, intratorácica, vascular suprainguinal)','Cardiopatía isquémica','Insuficiencia cardíaca','Enfermedad cerebrovascular','DM tratada con insulina','Creatinina preoperatoria ≥ 2.0 mg/dL'];
const VC_OPC={
  servicio:['Consulta externa','Cirugía general','Ortopedia','Ginecología','Urología','Oftalmología','Cirugía vascular','Neurocirugía','Otorrinolaringología','Cirugía plástica','Coloproctología','Odontología / maxilofacial'],
  cirugia:['Colecistectomía laparoscópica','Colecistectomía abierta','Hernioplastia inguinal','Hernioplastia umbilical / ventral','Apendicectomía','Cirugía de colon','Histerectomía','Cesárea','Cirugía de mama','Resección transuretral de próstata','Prostatectomía','Cirugía de catarata','Prótesis de cadera','Prótesis de rodilla','Osteosíntesis de cadera','Cirugía de columna','Tiroidectomía','Endarterectomía carotídea','Cirugía vascular periférica','Hemorroidectomía','Endoscopía / colonoscopía con sedación'],
  examen:['Sin alteraciones relevantes','Soplo sistólico','Ruidos cardíacos arrítmicos','Ingurgitación yugular','Crépitos bibasales','Edema de miembros inferiores','Pulsos periféricos disminuidos','Sibilancias'],
  ritmo:['Sinusal','Fibrilación auricular','Flutter auricular','Marcapasos','Ritmo de la unión'],
  hallazgos:['Sin alteraciones','Hipertrofia ventricular izquierda','Bloqueo de rama derecha','Bloqueo de rama izquierda','BAV 1° grado','Ondas Q antiguas','Cambios inespecíficos del ST-T','Descenso del ST','Extrasístoles ventriculares','Extrasístoles auriculares'],
  otros:['No se realizaron','Ecocardiograma: FEVI conservada','Ecocardiograma: FEVI reducida','Ecocardiograma: disfunción diastólica','Prueba de esfuerzo negativa para isquemia','Prueba de esfuerzo positiva para isquemia','Rx de tórax sin alteraciones','Rx de tórax con cardiomegalia'],
  continuar:['Betabloqueador que ya toma','Estatina','Amlodipino','Levotiroxina','Inhaladores','Omeprazol','Anticonvulsivantes','Aspirina (si el cirujano está de acuerdo)'],
  suspender:['IECA / ARA-II: 24 horas antes','Diurético: no tomar la mañana de la cirugía','Metformina: no tomar el día de la cirugía','Dapagliflozina / empagliflozina: 3 días antes','Warfarina: 5 días antes, con control de INR','Apixabán / rivaroxabán: ___ días antes','Dabigatrán: ___ días antes, según función renal','Clopidogrel: 5 días antes','Ticagrelor: ___ días antes','Prasugrel: 7 días antes','Aspirina: ___ días antes','Antiinflamatorios (AINE): ___ días antes','Semaglutida / dulaglutida / liraglutida: ___ días antes, según anestesiología','Insulina: ajustar dosis así: ','Productos naturales y suplementos: ___ días antes'],
  recom:['Mantener la presión arterial cerca de la habitual y evitar hipotensión','Monitoreo cardíaco continuo durante la cirugía','ECG después de la cirugía','Troponinas a las 24 y 48 horas','Evitar sobrecarga de líquidos','Control de glucosa durante y después de la cirugía','Prevención de trombosis venosa','Movilizar temprano','Buen control del dolor; evitar AINE','Precaución por apnea del sueño','Vigilancia en cuidados intermedios o intensivos','Ecocardiograma antes de la cirugía','Control de presión arterial antes de la cirugía','Reiniciar anticoagulante cuando el cirujano lo autorice']
};
let VC=null;      // la valoración abierta
function hoyLocal(){ const d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
/* busca enfermedades en los antecedentes, respetando "niega…" */
function vcTiene(txt, re){
  return norm(txt).split(/[.;\n]/).some(fr=>{ const m=fr.match(re); return !!m && !/\b(niega|sin|descarta|descartad[oa]|no)\b/.test(fr.slice(0,m.index)); });
}
function vcNueva(p){
  const enc=(p.encuentros||[]).slice().sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')), u=enc.find(e=>e.pa||e.fc||e.peso)||{};
  const ekg=(enc.find(e=>e.esp&&e.esp.ekg)||{}), k=(ekg.esp||{}).ekg||{}, conMeds=enc.find(e=>e.meds&&e.meds.length);
  const txt=[p.app, p.apnp].concat(enc.map(e=>e.dx)).filter(Boolean).join('\n'), ant=[];
  const medsTxt=conMeds? conMeds.meds.map(m=>[m.nombre,m.dosis].filter(Boolean).join(' ')).join(', ') : '';
  if(vcTiene(txt,/\bhta\b|hipertension arterial|hipertens[oa]\b|hipertension esencial/)) ant.push('HTA');
  if(vcTiene(txt,/\bdm ?[12i]*\b|diabetes (mellitus|tipo)|\bdiabetic[oa]\b|\bdiabetes\b(?! insipida| gestacional)/)) ant.push('DM');
  if(vcTiene(txt,/cardiopatia isquemica|infarto (agudo )?(de|del) miocardio|\biam\b|angina (de pecho|estable|inestable)|enfermedad coronaria/)) ant.push('Cardiopatía isquémica');
  if(vcTiene(txt,/insuficiencia cardiaca|falla cardiaca|\bicc\b/)) ant.push('Insuf. cardíaca');
  if(vcTiene(txt,/\b(acv|ecv|ait|evc)\b|accidente cerebrovascular|infarto cerebral|enfermedad cerebrovascular|isquemi[ac]a? (cerebral )?transitori/)) ant.push('ACV/AIT');
  if(vcTiene(txt,/\berc\b|enfermedad renal cronica|insuficiencia renal cronica/)) ant.push('ERC');
  if(vcTiene(txt,/valvulopatia|fibrilacion auricular|arritmia|estenosis aortica|insuficiencia mitral|flutter/)) ant.push('Valvulopatía/Arritmia');
  if(vcTiene(txt,/tabaquis|fumador|\bfuma\b/)) ant.push('Tabaquismo');
  const insu=ant.includes('DM')? (/insulina/.test(norm(medsTxt))? 'Sí' : '') : '';
  let talla=parseFloat(String(u.talla||'').replace(',','.')); if(talla>3) talla=talla/100;
  const v={fecha:hoyLocal(), servicio:'Consulta externa', ant, insulina:insu, sint:[], rcri:[], meds:medsTxt, telefono:p.telefono||'',
    pa:u.pa||'', fc:u.fc||'', fr:u.fr||'', peso:u.peso||'', talla:talla>0?String(+talla.toFixed(2)):'',
    ecgF:ekg.fecha?String(ekg.fecha).slice(0,10):'', ritmo:k.ritmo||'', ecgFc:k.fc||'', hallazgos:k.conclusion||''};
  v._de = u.fecha||'';
  return v;
}
/* las escalas (shared/preguntas.js): lo que ya se sabe se responde solo; lo que responde el médico manda */
const VC_RQ=[['Bajo (<1%)','Ojos, dental, mama, tiroides, superficial o reconstructiva, ginecológica menor, ortopédica menor, próstata transuretral'],
  ['Intermedio (1–5%)','Vesícula, hernia hiatal, bazo, carótida, cabeza y cuello, neurológica, cadera o columna, ginecológica o urológica mayor, trasplante renal'],
  ['Alto (>5%)','Aorta o vascular mayor, amputación, páncreas o duodeno, hígado, esófago, perforación intestinal, suprarrenal, cistectomía total, neumonectomía, trasplante de hígado o pulmón']];
function vcEscalas(v, p){
  v._sexo=p.sexo||''; if(!v.edad) v.edad=p.edad||'';
  const vieja=!v.esc; v.esc=v.esc||{};
  Object.keys(ESC_CV).forEach(k=>{ if(v.esc[k]) return; const e=v.esc[k]={r:[],m:[]}; if(!vieja || !v.id) return;
    if(k==='rcri') ESC_CV.rcri.q.forEach((q,i)=>{ e.r[i]=(v.rcri||[]).includes(q[0])?1:0; e.m[i]=1; });
    else if(v[k]) e.previo=v[k]; });   // hecha antes de que existieran las preguntas: se respeta lo que se marcó
  vcSumar(v);
}
function vcSumar(v){
  Object.keys(ESC_CV).forEach(k=>{ const E=ESC_CV[k], e=v.esc[k];
    E.q.forEach((q,i)=>{ if(e.m[i]) return; const a=q[2]? q[2](v) : null; e.r[i]= a===true?1:a===false?0:null; e.m[i]=0; });
    const R=escCV(k,e);
    if(k==='rcri') v.rcri=E.q.filter((q,i)=>e.r[i]===1).map(q=>q[0]);
    else v[k]= e.previo && !e.ne && !e.m.some(Boolean) ? e.previo : R.cat; });
}
/* en los registros: RCRI sin terminar no se muestra como si fuera el total */
function vcRCRI(v){ const e=v.esc&&v.esc.rcri; return e && escCV('rcri',e).faltan ? '' : String((v.rcri||[]).length); }
function vcIMC(v){ const p=parseFloat(String(v.peso||'').replace(',','.')); let t=parseFloat(String(v.talla||'').replace(',','.')); if(t>3) t/=100; return p>0&&t>0? (p/(t*t)).toFixed(1) : ''; }

/* ---------- formulario ---------- */
const vcTxt=(k,l)=>`<input id="vc_${k}_txt" data-vc="${k}_txt" value="${vcAtr(VC[k+'_txt'])}" placeholder="…o escribí" aria-label="${l}: escribir" autocomplete="off" style="margin-top:4px">`;
const vcSel=(k,l,o)=>`<div><label for="vc_${k}">${l}</label><select id="vc_${k}" data-vc="${k}"><option value="">— Elegí —</option>${o.map(x=>`<option${VC[k]===x?' selected':''}>${esc(x)}</option>`).join('')}</select>${vcTxt(k,l)}</div>`;
const vcInp=(k,l,o)=>{ o=o||{}; return `<div><label for="vc_${k}">${l}</label><input id="vc_${k}" data-vc="${k}" value="${vcAtr(VC[k])}" ${o.t?`type="${o.t}"`:''} ${o.num?'inputmode="decimal"':''} ${o.ro?'readonly':''} placeholder="${vcAtr(o.ph)}" autocomplete="off"></div>`; };
function vcAtr(s){ return esc(s).replace(/"/g,'&quot;'); }
/* menú + texto libre: lo que se elige se agrega al cuadro y se puede corregir */
const vcLibre=(k,l,o,sep)=>`<div><label for="vc_${k}">${l}</label><select aria-label="Elegir: ${l}" onchange="vcAgregar('${k}',this,'${sep||', '}')"><option value="">➕ Elegí de la lista…</option>${o.map(x=>`<option value="${vcAtr(x)}">${esc(x)}</option>`).join('')}</select>
  <textarea id="vc_${k}" data-vc="${k}" placeholder="…o escribí" style="min-height:${sep?76:48}px;margin-top:-4px">${esc(VC[k])}</textarea></div>`;
/* menú donde se eligen varias: quedan como etiquetas que se quitan con un toque */
const vcVarias=(k,l,o)=>`<div><label for="vcm_${k}">${l}</label><select id="vcm_${k}" onchange="vcMarcar('${k}',this.value,true)"></select><div class="vc-chips" id="vcc_${k}"></div>${vcTxt(k,l)}</div>`;
const VC_MULTI={ant:VC_ANT, sint:VC_SINT};
/* una escala con sus preguntas dentro del formulario */
const vcEsc=k=>`<details class="esp-card vc-esc" id="vce_${k}"${k==='mets'?' open':''}><summary>${ESC_CV[k].n}: <b id="vcer_${k}"></b></summary><div><div class="muted" style="font-size:12.5px">${esc(ESC_CV[k].fuente)}</div><div id="vceq_${k}"></div>
  ${ESC_CV[k].nota?`<div class="muted" style="font-size:12.5px;margin-top:6px">${esc(ESC_CV[k].nota)}</div>`:''}<textarea id="vcen_${k}" aria-label="Comentario" placeholder="Comentario (queda en el expediente, no sale en el PDF)" style="min-height:44px;margin-top:8px" oninput="VC.esc.${k}.nota=this.value;VC._sucio=true">${esc(VC.esc[k].nota)}</textarea></div></details>`;
function vcPintarEsc(){
  vcSumar(VC);
  Object.keys(ESC_CV).forEach(k=>{ const E=ESC_CV[k], e=VC.esc[k], R=escCV(k,e), box=$id('vceq_'+k); if(!box) return;
    const previo=e.previo && VC[k]===e.previo && !e.m.some(Boolean) && !e.ne;
    $id('vcer_'+k).textContent= previo? e.previo+' (marcado antes, sin preguntas)' : R.txt+(R.faltan? (R.txt?' · ':'')+(R.faltan===1?'falta 1 respuesta':'faltan '+R.faltan+' respuestas') : '');
    box.innerHTML=E.q.map((q,i)=>`<div class="vq"><span>${i+1}. ${esc(q[0])}${!e.m[i]&&e.r[i]!=null?'<small>según el expediente</small>':''}</span><span class="vq-b">${[['Sí',1],['No',0]].map(([l,x])=>`<button type="button" aria-pressed="${e.r[i]===x}" aria-label="${l}: ${vcAtr(q[0])}" onclick="vcResp('${k}',${i},${x})">${l}</button>`).join('')}</span></div>`).join('')
      +`<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">${R.faltan?`<button type="button" class="btn btn-ghost btn-sm" onclick="vcRestoNo('${k}')">Las que faltan: No</button>`:''}${E.ne?`<button type="button" class="btn ${e.ne?'btn-primary':'btn-ghost'} btn-sm" aria-pressed="${!!e.ne}" onclick="VC.esc.${k}.ne=!VC.esc.${k}.ne;VC._sucio=true;vcPintarEsc()">${esc(E.ne)}</button>`:''}</div>`; });
}
function vcResp(k,i,x){ const e=VC.esc[k]; if(e.m[i] && e.r[i]===x){ e.m[i]=0; e.r[i]=null; } else { e.m[i]=1; e.r[i]=x; } if(k==='mets') e.ne=false; VC._sucio=true; vcPintarEsc(); }
function vcRestoNo(k){ const e=VC.esc[k]; ESC_CV[k].q.forEach((q,i)=>{ if(e.r[i]==null){ e.r[i]=0; e.m[i]=1; } }); VC._sucio=true; vcPintarEsc(); }
function vcPintarVarias(){
  Object.keys(VC_MULTI).forEach(k=>{
    const el=$id('vcm_'+k); if(!el) return; const ya=VC[k]||[];
    el.innerHTML='<option value="">➕ Agregar…</option>'+VC_MULTI[k].filter(x=>!ya.includes(x)).map(x=>`<option>${esc(x)}</option>`).join('');
    $id('vcc_'+k).innerHTML=VC_MULTI[k].map((x,i)=>ya.includes(x)?`<button type="button" class="vc-chip" onclick="vcMarcar('${k}',VC_MULTI.${k}[${i}],false)" aria-label="Quitar ${vcAtr(x)}">${esc(x)} ✕</button>`:'').join('')||'<span class="muted">Ninguno marcado</span>';
  });
  const ver=(id,si)=>$id(id)&&$id(id).classList.toggle('hidden',!si), a=x=>(VC.ant||[]).includes(x);
  ver('vcx_dm',a('DM')); ver('vcx_ic',a('Insuf. cardíaca')); ver('vcx_erc',a('ERC'));
  vcPintarEsc();
}
function vcMarcar(k,x,si){
  if(!x) return; let l=(VC[k]||[]).filter(y=>y!==x);
  if(si){ if(k==='sint') l= x==='Ninguno'? [] : l.filter(y=>y!=='Ninguno'); l.push(x); }
  VC[k]=l; VC._sucio=true; vcPintarVarias();
}
function vcAgregar(k,sel,sep){
  const v=sel.value; sel.value=''; if(!v) return; const t=$id('vc_'+k), ya=t.value.trim();
  const s=sep===', '? ', ' : '\n'; t.value=(ya? ya+s : '')+v; VC[k]=t.value; VC._sucio=true; if(k==='ritmo'||k==='hallazgos') vcPintarEsc();
}
function vcCambio(ev){
  const k=ev.target.dataset && ev.target.dataset.vc; if(!k || !VC) return;
  VC[k]=ev.target.value; VC._sucio=true;
  if(k==='peso'||k==='talla') $id('vc_imc').value=vcIMC(VC);
  if(['insulina','cr','peso','talla','ritmo','hallazgos'].includes(k)) vcPintarEsc();
}
function abrirValoracion(id){
  const p=getPatient(currentPatientId); if(!p) return toast('Seleccioná un paciente');
  const vieja=id && (p.valoraciones||[]).find(x=>x.id===id);
  if(vieja && vieja.medicoId!==YO.id) return toast('Solo la puede corregir quien la hizo');
  VC= vieja? JSON.parse(JSON.stringify(vieja)) : vcNueva(p);
  VC._pid=p.id; VC._sucio=false; vcEscalas(VC,p);
  const meds=(VC.meds||'').split(/,|\n/).map(x=>x.trim()).filter(Boolean), n=vieja?'':'<div class="alert alert-info" style="font-size:13px">Lo que ya estaba en el expediente salió lleno'+(VC._de?' (signos vitales del '+esc(fmtDate(String(VC._de).slice(0,10)))+')':'')+'. Revisalo y corregí lo que haga falta.</div>';
  $id('view-valoracion').innerHTML=`<button class="btn btn-ghost btn-sm" onclick="vcSalir()">‹ Volver al expediente</button>
  <div class="card" id="vcForm"><h2>❤️ Valoración cardiológica</h2><div class="sub">Riesgo cardiovascular antes de una cirugía · <b>${esc(p.nombre)}</b> · Exp. ${esc(p.expediente||'')}</div>${n}
    <div class="section-title">Cirugía</div>
    <div class="row2">${vcInp('fecha','Fecha de la valoración',{t:'date'})}${vcInp('telefono','Teléfono',{num:0})}</div>
    ${vcLibre('cirugia','Cirugía programada',VC_OPC.cirugia)}
    <div class="row2">${vcInp('fechaCx','Fecha aproximada de la cirugía',{t:'date'})}${vcLibre('servicio','Servicio',VC_OPC.servicio)}</div>
    <div class="row2">${vcSel('modalidad','Modalidad',['Ambulatoria','Hospitalización'])}${vcSel('anestesia','Anestesia prevista',['General','Regional','Sedación','Local'])}</div>
    <div class="section-title">Antecedentes, síntomas y medicación</div>
    ${vcVarias('ant','Antecedentes')}
    <div class="row3"><div id="vcx_dm">${vcSel('insulina','Diabetes: ¿usa insulina?',['Sí','No'])}</div><div id="vcx_ic">${vcInp('fevi','Insuf. cardíaca: FEVI (%)',{num:1})}</div><div id="vcx_erc">${vcInp('tfgErc','ERC: TFG (mL/min)',{num:1})}</div></div>
    ${vcVarias('sint','Síntomas activos')}
    <div><label for="vc_meds">Medicación actual</label><textarea id="vc_meds" data-vc="meds" style="min-height:56px">${esc(VC.meds)}</textarea></div>
    <div class="section-title">Signos vitales y examen físico</div>
    <div class="row4">${vcInp('pa','PA (mmHg)',{ph:'120/80'})}${vcInp('fc','FC (lpm)',{num:1})}${vcInp('fr','FR (rpm)',{num:1})}${vcInp('sat','SatO₂ (%)',{num:1})}</div>
    <div class="row3">${vcInp('peso','Peso (kg)',{num:1})}${vcInp('talla','Talla (m)',{num:1,ph:'1.60'})}<div><label>IMC (se calcula solo)</label><input id="vc_imc" readonly value="${vcIMC(VC)}"></div></div>
    ${vcLibre('examen','Examen físico (cambios o alteraciones relevantes)',VC_OPC.examen)}
    <div class="section-title">Capacidad funcional y tamizaje</div>
    <div class="muted" style="font-size:12.5px;margin-bottom:8px">Respondé las preguntas; el resultado sale solo y se marca en el PDF.</div>
    ${vcEsc('mets')}${vcEsc('asa')}${vcEsc('stop')}
    <div class="section-title">Estratificación del riesgo</div>
    <div><label>¿En qué grupo está la cirugía? (riesgo de la cirugía)</label><div class="esc-cl">${VC_RQ.map(([l,d])=>`<label><input type="radio" name="vc_rq" data-vc="rq" value="${vcAtr(l)}"${VC.rq===l?' checked':''}> <b>${esc(l)}</b> — ${esc(d)}</label>`).join('')}</div>${vcTxt('rq','Riesgo de la cirugía')}</div>
    ${vcEsc('rcri')}${vcEsc('goldman')}
    <div class="section-title">Estudios revisados</div>
    <div class="row3">${vcInp('ecgF','Fecha del ECG',{t:'date'})}${vcInp('ecgFc','FC del ECG (lpm)',{num:1})}<div></div></div>
    <div class="row2">${vcLibre('ritmo','Ritmo',VC_OPC.ritmo)}${vcLibre('hallazgos','Hallazgos del ECG',VC_OPC.hallazgos)}</div>
    <div class="row4">${vcInp('labF','Fecha de laboratorio',{t:'date'})}${vcInp('hb','Hb (g/dL)',{num:1})}${vcInp('plaq','Plaquetas (/mcL)',{num:1})}${vcInp('cr','Creatinina (mg/dL)',{num:1})}</div>
    <div class="row4">${vcInp('glu','Glucosa (mg/dL)',{num:1})}${vcInp('tfg','TFG (mL/min/1.73m²)',{num:1})}${vcInp('tp','TP (seg)',{num:1})}${vcInp('tpt','TPT (seg)',{num:1})}</div>
    ${vcLibre('otros','Otros estudios (ecocardiograma, prueba de esfuerzo, Rx de tórax)',VC_OPC.otros)}
    <div class="section-title">Medicación en casa</div>
    ${vcLibre('continuar','Continuar incluso el día de la cirugía (con un sorbo de agua)',meds.concat(VC_OPC.continuar),'|')}
    ${vcLibre('suspender','Suspender antes de la cirugía (fármaco y días exactos)',VC_OPC.suspender,'|')}
    <div class="muted" style="font-size:12.5px;margin:-4px 0 10px">Los tiempos de la lista son los habituales: ajustalos al paciente y al riesgo de sangrado. Donde hay una raya, escribí los días.</div>
    <div class="section-title">Dictamen y plan</div>
    <div class="row2">${vcSel('rcv','Riesgo cardiovascular global',['Bajo','Intermedio','Alto'])}${vcSel('dictamen','Dictamen',['APTO','APTO tras optimización','DIFERIR'])}</div>
    ${vcLibre('recom','Recomendaciones para anestesiología y cirugía',VC_OPC.recom,'|')}
    <div class="actions"><button class="btn btn-primary" onclick="vcGuardar(true)">📄 Guardar y generar PDF</button><button class="btn btn-secondary" onclick="vcGuardar(false)">💾 Solo guardar</button></div>
  </div>`;
  const f=$id('vcForm'); f.addEventListener('input',vcCambio); f.addEventListener('change',vcCambio);
  vcPintarVarias(); showView('valoracion');
}
function vcSalir(){ if(VC && VC._sucio && !confirm('Hay cambios sin guardar en la valoración. ¿Salir sin guardar?')) return; const id=VC&&VC._pid; VC=null; if(id) abrirDetalle(id); else showView('pacientes'); }
async function vcGuardar(conPdf){
  const p=VC && getPatient(VC._pid); if(!p) return;
  if(/_{2,}/.test(VC.suspender||'')) return alert('En "Suspender antes de la cirugía" quedó una raya sin llenar. Escribí cuántos días antes, o borrá ese renglón.');
  const sin=Object.keys(ESC_CV).filter(k=>k==='rcri'? escCV(k,VC.esc[k]).faltan : !VC[k]);
  if(conPdf && sin.length && !confirm('Falta responder en: '+sin.map(k=>ESC_CV[k].n).join(', ')+'.\n\nEn el PDF eso sale en blanco. ¿Generarlo así?')) return;
  Object.keys(ESC_CV).forEach(k=>{ const e=VC.esc[k]; e.res=e.previo&&VC[k]===e.previo&&!e.m.some(Boolean)? e.previo : (escCV(k,e).txt||'Sin terminar'); e.det=ESC_CV[k].q.map((q,i)=>[q[0], e.r[i]===1?'Sí':e.r[i]===0?'No':'Sin responder']); });
  const now=new Date().toISOString(), v={}; Object.keys(VC).forEach(k=>{ if(k[0]!=='_') v[k]=VC[k]; });
  if(!v.id){ v.id='vc'+Date.now().toString(36)+Math.random().toString(36).slice(2,5); v.creado=now; }
  const m=FULL.medicos[YO.id]||YO;
  Object.assign(v,{imc:vcIMC(v), edad:p.edad||v.edad||'', medicoId:YO.id, medicoNombre:m.nombre, medicoEsp:m.especialidad||'', medicoSub:m.subespecialidad||'', medicoCod:m.codigo||'', mod:now});
  p.valoraciones=(p.valoraciones||[]).filter(x=>x.id!==v.id).concat([v]); p.modificado=now; saveDB(DB);
  registrar('Hizo valoración cardiológica a', p.nombre+(v.dictamen?' — '+v.dictamen:''));
  VC.id=v.id; VC.creado=v.creado; VC._sucio=false;
  if(conPdf) await pdfValoracion(p.id, v.id); else toast('Valoración guardada en el expediente ✓');
  VC=null; abrirDetalle(p.id);
}
function valoracionesDelPaciente(p){
  const l=(p.valoraciones||[]).slice().sort((a,b)=>(b.creado||'').localeCompare(a.creado||''));
  if(!l.length || esRecep()) return '';
  return `<div class="adj-box"><div class="adj-cab"><b>❤️ Valoraciones cardiológicas (${l.length})</b></div>${l.map(v=>`<div class="adj-item"><span class="adj-txt"><b>${esc(v.cirugia||'Valoración cardiológica')}</b>${v.dictamen||v.dictamen_txt?' · '+esc([v.dictamen,v.dictamen_txt].filter(Boolean).join(' — ')):''}<br><small class="muted">${esc(fmtDate(v.fecha))} · RCRI ${vcRCRI(v)?vcRCRI(v)+'/6':'sin terminar'}${v.rcv?' · Riesgo '+esc(v.rcv.toLowerCase()):''} · ${esc(v.medicoNombre||'')}</small></span>
    ${v.medicoId===YO.id?`<button class="btn btn-ghost btn-sm" onclick="abrirValoracion('${v.id}')">✏️</button>`:''}<button class="btn btn-secondary btn-sm" onclick="pdfValoracion('${p.id}','${v.id}')">📄 PDF</button></div>${v.esc?`<details class="resp"><summary>Ver preguntas y respuestas</summary>${Object.keys(ESC_CV).filter(k=>v.esc[k]&&v.esc[k].det).map(k=>{ const e=v.esc[k]; return `<div style="margin-top:8px;font-size:13px"><b>${esc(ESC_CV[k].n)}: ${esc(e.res)}</b></div>${e.det.filter(x=>x[1]!=='Sin responder'||!e.ne).map(([q,a])=>`<div class="resp-l"><span>${esc(q)}</span><b>${esc(a)}</b></div>`).join('')}${e.nota?`<div class="resp-l"><span>Comentario</span><b>${esc(e.nota)}</b></div>`:''}`; }).join('')}</details>`:''}`).join('')}</div>`;
}

/* ---------- el PDF, igual al formato de la clínica ---------- */
function vcDibujar(H, p, v){
  const a=x=>(v.ant||[]).includes(x), s=x=>(v.sint||[]).includes(x), q=i=>(v.rcri||[]).includes(VC_RCRI[i]), fc=f=>{ const m=String(f||'').match(/^(\d{4})-(\d\d)-(\d\d)/); return m? m[3]+'/'+m[2]+'/'+m[1] : ''; };
  const lib=k=>v[k+'_txt']? [T(' '+String(v[k+'_txt']).trim())] : [], op=(k,o,b)=>o.map(x=>C(v[k]===x,x,b)).concat(lib(k));
  H.y=32.5;
  H.fila([{w:136,p:[B('Paciente: '),V(p.nombre,0,{fill:1})]},{w:57,p:[B('Expediente / ID: '),V(p.expediente,0,{fill:1})]}]);
  H.fila([{w:70.5,p:[B('Edad: '),V(v.edad||p.edad,7),T(' años  |  '),B('Sexo: '),C(p.sexo==='Masculino','M'),C(p.sexo==='Femenino','F')]},{w:65.5,p:[B('Teléfono: '),V(v.telefono||p.telefono,32)]},{w:57,p:[B('Servicio: '),V(v.servicio,0,{fill:1})]}]);
  H.fila([{w:136,p:[B('Cirugía programada: '),V(v.cirugia,0,{fill:1})]},{w:57,p:[B('Fecha aprox.: '),V(fc(v.fechaCx),0,{fill:1})]}]);
  H.fila([{w:70.5,p:[B('Modalidad: ')].concat(op('modalidad',['Ambulatoria','Hospitalización']))},{w:122.5,p:[B('Anestesia prevista: ')].concat(op('anestesia',['General','Regional','Sedación','Local']))}]);
  H.barra('ANTECEDENTES, SÍNTOMAS ACTUALES Y MEDICACIÓN');
  H.fila([{w:1,p:[B('Antecedentes: '),C(a('HTA'),'HTA'),C(a('DM'),'DM (Insulina:'),C(a('DM')&&v.insulina==='Sí','Sí'),C(a('DM')&&v.insulina==='No','No)'),C(a('Cardiopatía isquémica'),'Cardiopatía isquémica'),C(a('Insuf. cardíaca'),'Insuf. cardíaca (FEVI:'),V(a('Insuf. cardíaca')?v.fevi:'',5),T('%)'),BR,
    C(a('ACV/AIT'),'ACV/AIT'),C(a('ERC'),'ERC (TFG:'),V(a('ERC')?v.tfgErc:'',5),T(' mL/min)   '),C(a('Valvulopatía/Arritmia'),'Valvulopatía/Arritmia'),C(a('Tabaquismo'),'Tabaquismo')].concat(lib('ant'),v.insulina_txt?[T(' Insulina: '+v.insulina_txt)]:[])}]);
  H.fila([{w:1,p:[B('Síntomas activos: ')].concat(VC_SINT.map(x=>C(s(x),x)),lib('sint'))}]);
  H.fila([{w:1,p:[B('Medicación actual: '),V(String(v.meds||'').replace(/\n+/g,', '),0,{fill:1})]}]);
  H.barra('SIGNOS VITALES, ANTROPOMETRÍA Y EXAMEN FÍSICO');
  const pa=String(v.pa||'').split('/');
  H.fila([{w:34.3,p:pa[0]?[B('PA: '),V(v.pa),T(' mmHg')]:[B('PA: '),V('',6),T('/'),V('',6),T(' mmHg')]},{w:23,p:[B('FC: '),V(v.fc,6),T(' lpm')]},{w:23.6,p:[B('FR: '),V(v.fr,6),T(' rpm')]},{w:25,p:[B('SatO₂: '),V(v.sat,6),T('%')]},{w:25,p:[B('Peso: '),V(v.peso,6),T(' kg')]},{w:25,p:[B('Talla: '),V(v.talla,6),T(' m')]},{w:37,p:[B('IMC: '),V(vcIMC(v),6),T(' kg/m²')]}]);
  H.fila([{w:1,p:[B('Examen físico (cambios o alteraciones relevantes): '),V(v.examen,0,{fill:1})]}]);
  H.barra('CAPACIDAD FUNCIONAL Y TAMIZAJE');
  H.fila([{w:1,p:[B('Capacidad funcional (METs): '),C(v.mets==='≥ 4 METs','≥ 4 METs',1),T('(sube 1 piso de escaleras o camina rápido sin síntomas)'),BR,C(v.mets==='< 4 METs','< 4 METs',1),T('(limitada o no evaluable)')]}]);
  H.fila([{w:70.5,p:[B('Estado físico ASA: ')].concat(op('asa',['I','II','III','IV']))},{w:122.5,p:[B('Tamizaje AOS (STOP-Bang): ')].concat(op('stop',['Bajo riesgo','Riesgo intermedio-alto']))}]);
  H.barra('ESTRATIFICACIÓN DEL RIESGO (MACE A 30 DÍAS)');
  H.fila([{w:1,p:[B('Riesgo intrínseco quirúrgico: ')].concat(op('rq',['Bajo (<1%)','Intermedio (1–5%)','Alto (>5%)']))}]);
  H.fila([{w:146.5,p:[B('Índice Cardíaco Revisado (RCRI / Lee — 1 pt c/u):'),BR,C(q(0),VC_RCRI[0]),BR,C(q(1),VC_RCRI[1]),C(q(2),VC_RCRI[2]),C(q(3),VC_RCRI[3]),BR,C(q(4),VC_RCRI[4]),C(q(5),VC_RCRI[5])]},
    {w:46.5,p:[],pintar:(x,y,w,h)=>{ H.texto('TOTAL RCRI',x+w/2,y+h/2-2,{b:1,fs:7.55*H.k,al:'center'}); H.texto((vcRCRI(v)||'___')+' / 6 pts',x+w/2,y+h/2+4.4,{b:1,fs:10.6*H.k,al:'center'}); }}]);
  H.fila([{w:1,p:[B('Criterios de Goldman: ')].concat(op('goldman',['Clase I','Clase II','Clase III','Clase IV']))}]);
  H.barra('ESTUDIOS PARACLÍNICOS REVISADOS');
  H.fila([{w:1,p:[B('ECG ('+(fc(v.ecgF)||'____/____')+'): '),T('Ritmo: '),V(v.ritmo,20),T('  |  FC: '),V(v.ecgFc,6),T(' lpm  |  Hallazgos: '),V(String(v.hallazgos||'').replace(/\n+/g,', '),0,{fill:1})]}]);
  H.fila([{w:1,p:[B('Labs ('+(fc(v.labF)||'____/____')+'): '),T('Hb (g/dL): '),V(v.hb,7),T(' | Plaq (/mcL): '),V(v.plaq,12),T(' | Cr (mg/dL): '),V(v.cr,7),T(' | Glu (mg/dL): '),V(v.glu,7),BR,T('TFG (mL/min/1.73m²): '),V(v.tfg,7),T(' | TP (seg): '),V(v.tp,7),T(' | TPT (seg): '),V(v.tpt,7)]}]);
  H.fila([{w:1,p:[B('Otros estudios (Ecocardiograma / Prueba de esfuerzo / Rx Tórax): '),V(v.otros,0,{fill:1})]}]);
  // listas: con varios fármacos van seguidos, separados por punto y coma, para no gastar hojas
  const lista=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean).join('; ');
  H.barra('INDICACIONES DE MEDICACIÓN EN CASA');
  H.fila([{w:1,min:2,p:[B('Continuar incluso el día de la cirugía (con un sorbo de agua):'),BR,T(lista(v.continuar))]}]);
  H.fila([{w:1,min:2,p:[B('Suspender antes de la cirugía (indicar fármacos y días previos exactos):'),BR,T(lista(v.suspender))]}]);
  H.barra('DICTAMEN Y PLAN PERIOPERATORIO');
  H.fila([{w:81,p:[B('Riesgo CV global: ')].concat(op('rcv',['Bajo','Intermedio','Alto']))},{w:112,p:[B('Dictamen: ')].concat(op('dictamen',['APTO','APTO tras optimización','DIFERIR'],1))}]);
  H.fila([{w:1,min:3,p:[B('Recomendaciones para anestesiología y cirugía:'),BR,T(lista(v.recom))]}]);
  H.fila([{w:1,fondo:[254,242,242],color:[127,29,29],p:[B('Signos de alarma (acudir a urgencias antes de la cirugía):'),BR,T('Dolor torácico, falta de aire súbita, palpitaciones sostenidas o desmayo.')]}]);
}
const PDFO_FIN=253.8;   // hasta aquí llega el cuadro para que quepa la firma
async function pdfValoracion(pid, id){
  const p=getPatient(pid), v=p && (p.valoraciones||[]).find(x=>x.id===id); if(!v) return;
  try{
    const doc=await pdfoNuevo();
    // si lo escrito es largo, la letra baja un poquito para que todo quede en una hoja; si ni así, usa otra hoja
    let k=.94; for(const x of [1,.97,.94,.91,.88,.85]){ const S=pdfoHoja(doc,x); S.seco=true; S.tope=PDFO_FIN; vcDibujar(S,p,v); if(S.pagina===1){ k=x; break; } }
    const H=pdfoHoja(doc,k); H.tope=PDFO_FIN;
    pdfoLogo(doc);
    H.texto('VALORACIÓN MÉDICA Y ESTRATIFICACIÓN DEL RIESGO',PDFO.X+PDFO.ANCHO,16.9,{b:1,fs:10.6,al:'right',color:PDFO.AZUL});
    H.texto('CARDIOVASCULAR PERIOPERATORIO',PDFO.X+PDFO.ANCHO,21.6,{b:1,fs:10.6,al:'right',color:PDFO.AZUL});
    const f=String(v.fecha||'').split('-');
    H.texto('Consulta Externa  |  Fecha: '+(f.length===3?f[2]+'/'+f[1]+'/'+f[0]:'____/____/______')+'  |  Vigencia: 30 días',PDFO.X+PDFO.ANCHO,26.6,{fs:7.9,al:'right'});
    pdfoRaya(doc,30.3);
    H.alSaltar=()=>H.texto('Valoración cardiovascular perioperatoria  |  '+(p.nombre||'')+'  |  Exp. '+(p.expediente||''),PDFO.X,10.5,{b:1,color:PDFO.AZUL});
    vcDibujar(H,p,v);
    pdfoFirma(H,{id:v.medicoId,nombre:v.medicoNombre,esp:v.medicoEsp,sub:v.medicoSub,codigo:v.medicoCod});
    pdfoPie(H);
    doc.save('Valoracion_Riesgo_CV_'+pdfoNombre(p)+'_'+(v.fecha||hoyLocal())+'.pdf');
    toast('PDF generado ✓ La valoración está en el expediente');
  }catch(e){ console.error(e); alert('La valoración está guardada, pero no se pudo generar el PDF. Revisá el internet y tocá 📄 PDF en el expediente.'); }
}

/* ================= REPORTE DEL EXPEDIENTE, ORDENADO Y EN PDF ================= */
function repDibujar(H, p){
  const fila=(t,x)=>{ x=String(x==null?'':x).trim(); if(x) H.fila([{w:1,p:[B(t+': '),T(x)]}]); };
  const bloque=(t,x)=>{ x=String(x==null?'':x).trim(); if(x) H.fila([{w:1,p:[B(t),BR,T(x)]}]); };
  const enc=(p.encuentros||[]).slice().sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||''));
  H.fila([{w:136,p:[B('Paciente: '),T(p.nombre||'')]},{w:57,p:[B('Expediente: '),T(p.expediente||'')]}]);
  H.fila([{w:45,p:[B('Edad: '),T(p.edad?p.edad+' años':'—')]},{w:45,p:[B('Sexo: '),T(p.sexo||'—')]},{w:46,p:[B('Teléfono: '),T(p.telefono||'—')]},{w:57,p:[B('Cédula: '),T(p.cedula||'—')]}]);
  H.fila([{w:136,p:[B('Médico tratante: '),T(nombreMedico(p.medicoId))]},{w:57,p:[B('Consultas: '),T(String(enc.length))]}]);
  H.barra('ANTECEDENTES');
  fila('Alergias',p.alergias||'No registradas'); fila('Personales patológicos',p.app||'—'); fila('No patológicos',p.apnp||'—'); fila('Familiares',p.afam||'—'); fila('Quirúrgicos',p.aqx||'—');
  fila('Gineco-obstétricos',agoTexto(p)); fila('Vacunas',vacTexto(p)||'—');
  enc.forEach((e,i)=>{
    H.barra('CONSULTA '+(i+1)+' DE '+enc.length+' · '+fmtDateTime(e.fecha), 20);
    H.fila([{w:1,p:[B('Atendió: '),T(e.medicoNombre||'—'),T('   |   '),B('Tipo: '),T([e.tipo,e.via==='WhatsApp'?'a distancia':''].filter(Boolean).join(' · '))]}]);
    bloque('Motivo de consulta',e.mc); bloque('Historia de la enfermedad actual',e.hea);
    fila('Signos vitales',[e.pa&&'PA '+e.pa,e.fc&&'FC '+e.fc,e.fr&&'FR '+e.fr,e.temp&&'T° '+e.temp,e.peso&&'Peso '+e.peso+' kg',e.talla&&'Talla '+e.talla,e.imc&&'IMC '+e.imc].filter(Boolean).join('  ·  '));
    bloque('Examen físico',e.examen);
    espBloques(e).forEach(([t,x])=>bloque((t.charAt(0)+t.slice(1).toLowerCase()).replace(/\bekg\b/,'EKG'),x));
    bloque('Análisis',e.analisis); bloque('Impresión diagnóstica',e.dx); bloque('Plan e indicaciones',e.plan);
    bloque('Medicamentos',(e.meds||[]).map((m,j)=>(j+1)+'. '+[m.nombre,m.dosis].filter(Boolean).join(' ')+(m.indicacion?' — '+m.indicacion:'')).join('\n'));
    bloque('Exámenes indicados',e.lab); bloque('Educación al paciente',e.educ);
  });
  const orden=(l,k)=>(l||[]).slice().sort((a,b)=>(a[k]||'').localeCompare(b[k]||''));
  const ic=orden(p.interconsultas,'fecha'); if(ic.length){ H.barra('INTERCONSULTAS'); ic.forEach(x=>H.fila([{w:1,p:[B(fmtDateTime(x.fecha)+' · '+(x.deNombre||'')+' a '+(x.paraNombre||'')),BR,B('Motivo: '),T(x.motivo||'—')].concat(x.pide?[BR,B('Qué necesita que valore: '),T(x.pide)]:[], [BR,B(x.estado==='rechazada'?'No aceptada: ':'Respuesta: '),T(x.respuesta||'pendiente')])}])); }
  const va=orden(p.valoraciones,'creado'); if(va.length){ H.barra('VALORACIONES CARDIOLÓGICAS'); va.forEach(x=>fila(fmtDate(x.fecha),[x.cirugia,'RCRI '+(x.rcri||[]).length+'/6',x.rcv&&'Riesgo CV global: '+x.rcv,x.dictamen&&'Dictamen: '+x.dictamen,x.medicoNombre].filter(Boolean).join('  ·  '))); }
  const es=orden(p.escalas,'fecha'); if(es.length){ H.barra('ESCALAS APLICADAS'); es.forEach(x=>fila(fmtDateTime(x.fecha),x.nombre+': '+x.resultado)); }
  const ad=orden(p.adjuntos,'fecha'); if(ad.length){ H.barra('ESTUDIOS Y DOCUMENTOS EN EL EXPEDIENTE'); ad.forEach(x=>fila(fmtDateTime(x.fecha),x.desc||x.nombre)); }
}
reporteCronologico=async function(){
  const p=getPatient(currentPatientId); if(!p) return;
  try{
    const doc=await pdfoNuevo(), H=pdfoHoja(doc,1); H.tope=268;
    pdfoLogo(doc);
    H.texto('REPORTE DEL EXPEDIENTE CLÍNICO',PDFO.X+PDFO.ANCHO,19,{b:1,fs:11.5,al:'right',color:PDFO.AZUL});
    H.texto('Generado: '+fmtDateTime(new Date().toISOString())+'  |  '+(YO.nombre||''),PDFO.X+PDFO.ANCHO,25,{fs:7.9,al:'right'});
    H.alSaltar=()=>H.texto('Reporte del expediente  |  '+(p.nombre||'')+'  |  Exp. '+(p.expediente||''),PDFO.X,10.5,{b:1,color:PDFO.AZUL});
    pdfoRaya(doc,30.3); repDibujar(H,p);
    if(H.y>PDFO_FIN-4) H.salto();
    pdfoFirma(H,{id:YO.id,nombre:YO.nombre,esp:YO.especialidad,sub:YO.subespecialidad,codigo:YO.codigo}); pdfoPie(H);
    doc.save('Reporte_'+pdfoNombre(p)+'_'+hoyLocal()+'.pdf'); registrar('Generó el reporte de',p.nombre); toast('Reporte generado ✓');
  }catch(e){ console.error(e); alert('No se pudo generar el reporte. Revisá el internet y probá de nuevo.'); }
};
(function(){ const st=document.createElement('style'); st.textContent=`
  .vc-chips{display:flex;flex-wrap:wrap;gap:7px;margin:-4px 0 14px;font-size:13px}
  .vc-chip{border:1.5px solid var(--teal-light);background:#e8f0fa;color:var(--teal-deep);border-radius:18px;padding:8px 13px;font:600 13px 'Helvetica Neue',Arial,sans-serif;cursor:pointer;text-align:left}
  .vc-total{background:#e8f0fa;border-radius:10px;padding:10px 13px;margin:0 0 14px;font-size:14px} .vc-total b{font-size:18px;color:var(--teal-deep)} .vc-total span{display:block;font-size:12.5px}`; document.head.appendChild(st); })();
