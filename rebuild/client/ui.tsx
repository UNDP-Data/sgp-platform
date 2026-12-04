import { motionAllowed } from './motion';
import { useEffect, useRef, useId, isValidElement, cloneElement, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { X, ArrowUpRight, FileText } from 'lucide-react';
export function Button({children,variant='primary',...props}:ButtonHTMLAttributes<HTMLButtonElement>&{variant?:'primary'|'secondary'|'ghost'|'danger'}) {return <button {...props} className={`button ${variant} ${props.className||''}`}>{children}</button>;}
export function Badge({children,tone}:{children:ReactNode;tone?:string}) {const t=tone||(/return|overdue|pending|stale|review|due/i.test(String(children))?'amber':/accept|approv|publish|complete|active/i.test(String(children))?'green':'neutral');return <span className={`badge ${t}`}>{children}</span>;}
export function Field({label,children,hint,error}:{label:string;children:ReactNode;hint?:string;error?:string}) {const id=useId();const direct=isValidElement(children)&&typeof children.type==='string'&&['input','select','textarea'].includes(children.type);return <div className="field">{direct?<label htmlFor={id}>{label}</label>:<span id={`${id}-label`}>{label}</span>}{direct?cloneElement(children as React.ReactElement<any>,{id,'aria-describedby':hint||error?`${id}-help`:undefined}):<div role="group" aria-labelledby={`${id}-label`}>{children}</div>}{(hint||error)&&<small id={`${id}-help`} className={error?'error':undefined}>{error||hint}</small>}</div>;}

export function Empty({title,description,action}:{title:string;description?:string;action?:ReactNode}) {return <div className="empty"><FileText size={26}/><h3>{title}</h3>{description&&<p>{description}</p>}{action}</div>;}
export function SectionTitle({title,children,action}:{title:string;children?:ReactNode;action?:ReactNode}) {return <div className="section-title"><div><h2>{title}</h2>{children}</div>{action}</div>;}
export function Money({value,currency='USD'}:{value:number|null|undefined;currency?:string}) {return <span className="number">{money(value,currency)}</span>;}
export function money(value:number|null|undefined,currency='USD') {if(value==null)return '—';try{return new Intl.NumberFormat('en-US',{style:'currency',currency,maximumFractionDigits:0}).format(value);}catch{return `${currency} ${value.toLocaleString()}`;}}
export function date(value?:string|null) {return value?new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'—';}
export function PageTitle({eyebrow,title,children,actions}:{eyebrow?:string;title:string;children?:ReactNode;actions?:ReactNode}) {return <header className="page-heading"><div>{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{children}</div>{actions&&<div className="actions">{actions}</div>}</header>;}
export function ErrorMessage({error}:{error?:string}) {return error?<div className="inline-error" role="alert">{error}</div>:null;}
export function Modal({title,children,onClose,wide=false,className=''}:{title:string;children:ReactNode;onClose:()=>void;wide?:boolean;className?:string}) {const ref=useRef<HTMLDialogElement>(null);const titleId=useId();
 const closeCallback=useRef(onClose);closeCallback.current=onClose;
 const closing=useRef(false),exitAnimation=useRef<Animation|null>(null),exitTimer=useRef<ReturnType<typeof setTimeout>>();
 function requestClose(){
  if(closing.current)return;
  const dialog=ref.current;
  if(!dialog||!motionAllowed()){closeCallback.current();return;}
  closing.current=true;dialog.dataset.closing='true';
  exitAnimation.current=dialog.animate([{opacity:1,transform:'translateY(0) scale(1)'},{opacity:0,transform:'translateY(7px) scale(.99)'}],{duration:120,easing:'ease-in',fill:'both'});
  exitTimer.current=setTimeout(()=>{exitAnimation.current?.cancel();closing.current=false;delete dialog.dataset.closing;closeCallback.current();},120);
 }
 useEffect(()=>{
 const dialog=ref.current;
 const opener=document.activeElement;
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 const settleClose=()=>{if(!preference.matches||!closing.current)return;clearTimeout(exitTimer.current);exitAnimation.current?.cancel();closing.current=false;if(dialog)delete dialog.dataset.closing;closeCallback.current();};
 preference.addEventListener('change',settleClose);
 dialog?.showModal();
 // Native dialogs contain keyboard focus, but disabling/removing the focused
 // control can send it to body. Recover inside the same dialog after updates.
 const recovery=new MutationObserver(()=>{
  if(!dialog?.open||dialog.contains(document.activeElement))return;
  if(document.activeElement?.closest('dialog[open]'))return;
  dialog.querySelector<HTMLElement>('input:not([disabled]):not([type=hidden]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), a[href], [tabindex="0"]')?.focus();
 });
 if(dialog)recovery.observe(dialog,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
 return()=>{preference.removeEventListener('change',settleClose);clearTimeout(exitTimer.current);exitAnimation.current?.cancel();recovery.disconnect();dialog?.close();if(opener instanceof HTMLElement&&opener.isConnected)opener.focus();};
 },[]);return <dialog ref={ref} aria-labelledby={titleId} className={`modal ${wide?'wide':''} ${className}`} onCancel={e=>{e.preventDefault();requestClose();}} onClick={e=>{if(e.target===ref.current)requestClose();}}><div className="modal-heading"><h2 id={titleId}>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={requestClose}><X size={20}/></button></div>{children}</dialog>;}
export function RowLink({href,children}:{href:string;children:ReactNode}){return <a className="row-link" href={href}>{children}<ArrowUpRight size={17}/></a>;}

/** The colour logo for light surfaces; `white` is the single-colour version for the dark sidebar and the opening screen. */
export function SgpLogo({white=false}:{white?:boolean}){return <img className="sgp-logo" src={`${import.meta.env.BASE_URL}brand/${white?'sgp-logo-white':'sgp-logo-transparent'}.png`} width={500} height={223} alt="GEF Small Grants Programme"/>;}
