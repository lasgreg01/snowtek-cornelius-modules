// Réutilise les ressources de la version servie sans modifier le document officiel.
async function start(){
  const response=await fetch('/',{redirect:'error',cache:'no-store',credentials:'same-origin'});
  if(!response.ok) throw Error();
  const native=new DOMParser().parseFromString(await response.text(),'text/html');
  const js=native.querySelector('script[type="module"][src]')?.getAttribute('src');
  const css=native.querySelector('link[rel="stylesheet"]')?.getAttribute('href');
  if(!/^\/assets\/index-[\w-]+\.js$/.test(js)||!/^\/assets\/index-[\w-]+\.css$/.test(css)) throw Error();
  await new Promise((ok,fail)=>{
    const sheet=document.createElement('link');
    sheet.rel='stylesheet';sheet.href=css;sheet.onload=ok;sheet.onerror=fail;
    document.head.append(sheet);
  });
  await import(js);
  await import('./windows.js');
}
start().catch(()=>{document.getElementById('fallback').hidden=false;});
