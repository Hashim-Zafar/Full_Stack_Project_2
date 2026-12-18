'use client';
import { useState,useEffect } from 'react';
import Link from 'next/link';
import { MapPin,Star,BriefcaseBusiness,ArrowLeft,Clock,CalendarDays } from 'lucide-react';
import { api,errorText } from '../../shared/frontend/api';
import { Provider,money } from '../../shared/frontend/types';
import { ErrorBox } from '../../shared/frontend/ui';
import { useSession } from '../../Bilal/frontend/session';
import { RequestForm } from '../../Hashim/frontend/request-form';
import { Reviews } from '../../Bilal/frontend/reviews';
const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
export function ProviderDetail({id}:{id:string}){
  const s=useSession();const[p,setP]=useState<Provider|null>(null),[error,setError]=useState('');
  useEffect(()=>{api<Provider>('/providers/'+id).then(setP).catch(e=>setError(errorText(e)))},[id]);
  useEffect(()=>{if(s.token&&s.identity?.profile?.role==='customer')void api('/providers/'+id+'/view',{method:'POST',token:s.token}).catch(()=>{})},[id,s.token,s.identity?.profile?.role]);
  return <main className="container"><Link className="back-link" href="/"><ArrowLeft size={17}/> Back to professionals</Link><ErrorBox message={error}/>{p?<><div className="profile-banner"><div className="avatar avatar-large">{p.name.split(' ').map(n=>n[0]).slice(0,2).join('')}</div><div><span className="tag">{p.category}</span><h1>{p.name}</h1><div className="meta"><MapPin size={17}/>{p.city}<span className="dot"/><BriefcaseBusiness size={17}/>{p.experience} years experience<span className="dot"/><Star size={17} color="#D79A38" fill="#D79A38"/>{p.reviewCount?p.rating.toFixed(1)+' ('+p.reviewCount+' reviews)':'New provider'}</div></div><div className="profile-price"><span>Starting rate</span><strong>{money(p.rate)}</strong></div></div><div className="detail-grid"><div className="stack"><section className="panel"><h2>About the professional</h2><p>{p.bio}</p><h3>Skills & expertise</h3><div className="skills">{p.skills.map(k=><span key={k}>{k}</span>)}</div></section><section className="panel"><h2><CalendarDays size={20}/> Working hours</h2><div className="week">{days.map((d,i)=><span key={d} className={p.workingDays.includes(i)?'day available':'day'}>{d}</span>)}</div><p className="meta"><Clock size={17}/>{String(p.startHour).padStart(2,'0')}:00 – {String(p.endHour).padStart(2,'0')}:00 PKT</p></section><Reviews providerId={p.id}/></div><aside><RequestForm provider={p}/></aside></div></>:!error&&<p>Loading professional…</p>}</main>
}
