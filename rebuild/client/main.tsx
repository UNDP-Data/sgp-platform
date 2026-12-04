import { resolveLegacyRoute } from '../shared/routes';
import { installBase } from './base';
import { isPreview, startPreview } from './preview';
// On GitHub Pages a reload or a pasted link inside the preview lands on the site's not-found page, which notes the address and
// sends the browser here. Put the address back before anything reads it.
try{const kept=sessionStorage.getItem('sgp-deep-link');if(kept){sessionStorage.removeItem('sgp-deep-link');if(kept.startsWith(import.meta.env.BASE_URL))history.replaceState(null,'',kept);}}catch{}
installBase();
const base=import.meta.env.BASE_URL.replace(/\/$/,'');
let path=location.pathname.slice(base.length)||'/';
const legacy=resolveLegacyRoute(path+location.search+location.hash);
if(legacy){history.replaceState({},'',base+legacy);path=legacy.split('?')[0];}
// The site address is the sign-in page. /core goes to it as well.
const signIn=(path==='/'&&import.meta.env.VITE_SGP_PUBLIC_ONLY!=='true')||path==='/core'||path==='/core/';if(signIn&&path!=='/'){history.replaceState({},'',base+'/');path='/';}
if(path.startsWith('/workspace')||path.startsWith('/platform-admin')||path.startsWith('/admin')||path.startsWith('/it-admin')){history.replaceState({},'',base+'/core/unavailable');path='/core/unavailable';}
// The static preview answers the service's requests in this browser, so it starts before the pages do.
const service=isPreview()&&(signIn||path==='/updates'||path.startsWith('/core/'))?startPreview():Promise.resolve();
const unavailable=(error:unknown)=>{const root=document.getElementById('root')!;root.innerHTML='<main style="max-width:34rem;margin:18vh auto;padding:0 1.5rem;font:16px/1.5 system-ui,sans-serif"><h1 style="font-size:1.4rem">The preview could not start</h1><p></p><p>It runs entirely in your browser and needs a current version of Chrome, Edge, Firefox or Safari with site storage allowed.</p></main>';root.querySelector('p')!.textContent=error instanceof Error?error.message:'';};
if(signIn){
 service.then(()=>Promise.all([import('react'),import('react-dom/client'),import('./SignIn'),import('./styles.css').then(()=>import('./foundation.css'))])).then(([React,ReactDOM,{SignIn}])=>ReactDOM.createRoot(document.getElementById('root')!).render(React.createElement(SignIn)),unavailable);
}else if(path==='/updates'){
 service.then(()=>Promise.all([import('react'),import('react-dom/client'),import('./PublicUpdates'),import('./styles.css').then(()=>import('./foundation.css'))])).then(([React,ReactDOM,{PublicUpdates}])=>ReactDOM.createRoot(document.getElementById('root')!).render(React.createElement(PublicUpdates)),unavailable);
}else if(path.startsWith('/core/')){
 service.then(()=>Promise.all([import('react'),import('react-dom/client'),import('./App'),import('./styles.css').then(()=>import('./foundation.css'))])).then(([React,ReactDOM,{App}])=>ReactDOM.createRoot(document.getElementById('root')!).render(React.createElement(React.StrictMode,null,React.createElement(App))),unavailable);
}else{import('../../src/main');}
