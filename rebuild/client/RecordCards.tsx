import {Children,isValidElement,useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {Badge,Money,date} from './ui';
import './record-cards.css';
import './workplan.css';
export function RecordGrid({count,children,label,className='',busy=false,visibleCount=count}:{visibleCount?:number;count:number;children:ReactNode;label:string;className?:string;busy?:boolean}){
 const ref=useRef<HTMLDivElement>(null),[width,setWidth]=useState(1000);
 useEffect(()=>{const node=ref.current;if(!node)return;const observer=new ResizeObserver(([entry])=>setWidth(entry.contentRect.width));observer.observe(node);return()=>observer.disconnect();},[]);
 const tier=visibleCount<=4?'expanded':count<=12?'standard':'compact';
 const minimum=tier==='expanded'?380:tier==='standard'?300:250;
 const columns=Math.max(1,Math.min(visibleCount||1,Math.floor((width+16)/(minimum+16))));
 const cards=Children.toArray(children).filter(isValidElement);
 const rows=Math.ceil(cards.length/columns)||1,base=Math.floor(cards.length/rows),extra=cards.length%rows;
 let offset=0;const slots=Array.from({length:rows},(_,row)=>{const size=base+(row<extra?1:0);const items=cards.slice(offset,offset+size);offset+=size;return items.map(card=><div className="record-card-slot" key={card.key} style={{flexBasis:`${Math.max(0,(width-16*(size-1))/size-.1)}px`}}>{card}</div>);});
 return <div ref={ref} role="region" aria-label={label} aria-busy={busy} className={`record-grid ${className}`} data-density={tier}>{slots}</div>;
}
export function RecordCard({id,title,href,reference,organization,country,status,amount,currency,amountKind,updatedAt,summary,detail,progress,titleClass='',step,source}:{step?:{n:number;title:string;states:string[]};source?:string;id:string;title:string;href:string;reference?:string;organization?:string;country:string;status:string;amount:number|null;currency:string;amountKind:string;updatedAt:string;summary?:string;detail?:string;progress?:number;titleClass?:string}){
 return <article className="record-card" data-grant-case={id}>
  <div className="record-card-top"><span data-label="Country">{country}</span><span data-label="Status"><Badge>{status}</Badge></span></div>
  <a className={`record-card-title ${titleClass}`} href={href}><strong>{title||'Untitled application'}</strong><small>{reference}</small></a>
  {status==='Approved'&&amountKind==='Requested'&&<span className="record-card-next">Awaiting setup</span>}
  {organization&&<p className="record-card-organization">{organization}</p>}
  {summary&&<p className="record-card-summary">{summary}</p>}
  <div className="record-card-extra">{step&&<span className="record-card-step" data-label="Step"><i aria-hidden="true">{step.states.map((state,index)=><b key={index} data-on={state}/>)}</i>Step {step.n} of 7 · {step.title}</span>}{source&&<span><span className="record-card-source" data-label="Source">{source}</span></span>}{detail&&<span>{detail}</span>}{progress!==undefined&&<div className="record-card-progress"><span>Activity progress · {progress}%</span><progress value={progress} max="100" aria-label={`Activity progress for ${title}`}/></div>}</div>
  <footer><div><small>{amountKind} · {currency}</small><strong><Money value={amount} currency={currency}/></strong></div><span className="record-card-updated">Updated {date(updatedAt)}</span><a className="icon-button" href={href} aria-label={`Open ${title||'application'}`}><ArrowUpRight size={18}/></a></footer>
 </article>;
}
