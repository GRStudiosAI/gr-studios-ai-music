export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'value') node.value = value;
    else if (key === 'checked' || key === 'disabled') node[key] = Boolean(value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) if (child !== null && child !== undefined && child !== false) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}
export const link = (text, href, attrs = {}) => el('a', {href, ...attrs}, text);
export const button = (text, action, attrs = {}) => el('button', {type:'button', onclick:action, ...attrs}, text);
export function notice(message, error = false) {
  const box = document.getElementById('notice');
  box.textContent = message; box.className = error ? 'notice error visible' : 'notice visible';
  clearTimeout(notice.timer); notice.timer = setTimeout(() => box.classList.remove('visible'), 7000);
}
export const fail = () => notice('The request could not be completed. Check your connection and configured services, then retry.', true);
export function action(fn) { return async event => { const target = event?.currentTarget; if(target)target.disabled=true; try { await fn(event); } catch { fail(); } finally {if(target)target.disabled=false;} }; }
export function field(label, name, type = 'text', value = '', extra = {}) {
  return el('label', {}, el('span', {}, label), el(type === 'textarea' ? 'textarea' : 'input', {name, type:type === 'textarea' ? undefined : type, value, ...extra}));
}
export function form(fields, submit, label='Save') {
  const node = el('form', {class:'stack', onsubmit:async event => {
    event.preventDefault(); const btn = node.querySelector('[type=submit]'); btn.disabled = true;
    try { await submit(Object.fromEntries(new FormData(node)), node); } catch { fail(); } finally { btn.disabled=false; }
  }}, fields, el('button',{type:'submit',class:'primary'},label)); return node;
}
export function safeUrl(value, fallback='') { try {const u=new URL(value,location.origin); return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:fallback;} catch {return fallback;} }
export function safeReturn(value) {try {const u=new URL(value,location.origin);return value?.startsWith('/')&&u.origin===location.origin?u.pathname+u.search+u.hash:'/';}catch{return '/';}}
export function time(seconds) { if(!Number.isFinite(Number(seconds))) return '0:00'; const n=Math.max(0,Math.floor(seconds));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0'); }
export function date(value) {const d=value?.toDate?.()||new Date(value?.seconds?value.seconds*1000:value||0);return Number.isNaN(+d)?'':d.toLocaleDateString();}
export function store(key,value) {try {if(arguments.length>1)localStorage.setItem(key,JSON.stringify(value));else return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
export function panel(title,...children){return el('section',{class:'panel stack'},el('h2',{},title),children);}
