/* Todo menú lleva un espacio para escribir. El menú sigue leyéndose y llenándose con .value, como siempre:
   - normal: lo escrito se suma a lo elegido ("Soltero/a — vive con su hija");
   - solo:   lo escrito reemplaza lo elegido (donde el programa necesita el valor limpio, p. ej. Sexo). */
function conLibre(sel, solo){
  if(!sel || sel._libre) return; sel._libre=true;
  const d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value'), SEP=' — ';
  const t=document.createElement('input'); let previo='', avisando=false;
  t.id=sel.id+'_lib'; t.className='libre-txt'; t.placeholder='…o escribí'; t.autocomplete='off'; t.style.marginTop='4px';
  const lb=sel.parentNode.querySelector('label'); t.setAttribute('aria-label',(lb?lb.textContent.trim():'')+': escribir');
  sel.insertAdjacentElement('afterend',t);
  const hay=v=>[...sel.options].some(o=>o.value===v);
  Object.defineProperty(sel,'value',{configurable:true,
    get(){ const o=d.get.call(sel), x=t.value.trim(); return solo? (x||o) : [o,x].filter(Boolean).join(SEP); },
    set(v){ v=v==null?'':String(v); t.value='';
      if(hay(v)) return d.set.call(sel,v);
      const o=solo? null : [...sel.options].map(x=>x.value).filter(x=>x && v.indexOf(x+SEP)===0).sort((a,b)=>b.length-a.length)[0];
      d.set.call(sel,o||''); t.value= o? v.slice((o+SEP).length) : v; }});
  sel.addEventListener('change',()=>{ if(solo && !avisando) t.value=''; });
  t.addEventListener('input',()=>{
    if(solo){ if(t.value.trim()){ if(d.get.call(sel)) previo=d.get.call(sel); d.set.call(sel,''); } else d.set.call(sel,hay('')?'':previo); }
    avisando=true; sel.dispatchEvent(new Event('change',{bubbles:true})); avisando=false;
  });
}
