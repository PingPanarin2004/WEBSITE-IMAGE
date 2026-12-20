const system=matchMedia('(prefers-color-scheme: light)');
export function theme(){return localStorage.getItem('ps.theme')||'dark'}
export function setTheme(value){
  if(value)localStorage.setItem('ps.theme',value);
  document.documentElement.dataset.theme=theme()==='system'?(system.matches?'light':'dark'):theme();
}
system.addEventListener('change',()=>setTheme());
setTheme();
