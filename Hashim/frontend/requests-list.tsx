'use client';
import { useState,useEffect } from 'react';
import Link from 'next/link';
import { CalendarDays,ArrowRight,Clock,FileText,Plus } from 'lucide-react';
import { api,errorText } from '../../shared/frontend/api';
import { RequestDetail,money,dateTime } from '../../shared/frontend/types';
import { useSession } from '../../Bilal/frontend/session';
import { PageHeader,ErrorBox,SignInNeeded,Empty,Status } from '../../shared/frontend/ui';
export function RequestsList(){
  const s=useSession();const [rows,setRows]=useState<RequestDetail[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[filter,setFilter]=useState('all');
  useEffect(()=>{if(!s.token)return;setLoading(true);api<RequestDetail[]>('/requests',{token:s.token}).then(setRows).catch(e=>setError(errorText(e))).finally(()=>setLoading(false))},[s.token]);
  if(s.loading)return <main className="container"><p>Loading…</p></main>;
  if(!s.identity?.profile)return <main className="container"><SignInNeeded/></main>;
  const role=s.identity.profile.role,filtered=rows.filter(r=>filter==='all'||r.request.status===filter);
  return <main className="container"><PageHeader eyebrow={role==='provider'?'Provider workspace':'Customer workspace'} title={role==='provider'?'Service jobs':'My service requests'} description="Track quotations, bookings, payments and conversations." action={role==='customer'?<Link className="button" href="/"><Plus size={17}/> New request</Link>:<Link className="button button-outline" href="/dashboard">Dashboard</Link>}/>
    <div className="request-filters">{['all','requested','quoted','accepted','scheduled','completed','cancelled'].map(v=><button key={v} className={'filter-pill '+(filter===v?'chosen':'')} onClick={()=>setFilter(v)}>{v==='all'?'All requests':v}</button>)}</div>
    <ErrorBox message={error}/>{loading?<p>Loading service requests…</p>:!filtered.length?<Empty title="No requests here" text="Your service requests and quotations will appear here." action={role==='customer'?<Link className="button button-outline" href="/">Explore professionals</Link>:undefined}/>:<div className="request-list">{filtered.map(({request:r,providerName,customerName,category,payment})=><Link className="request-row" href={'/requests/'+r.id} key={r.id}><div className="request-symbol"><FileText size={22}/></div><div className="request-main"><h3>{r.title}</h3><p>{role==='customer'?providerName:customerName} · {category}</p><div className="meta">{r.startAt?<><CalendarDays size={14}/>{dateTime(r.startAt)}</>:<><Clock size={14}/>Created {dateTime(r.createdAt)}</>}</div></div><div className="request-amount"><strong>{money(r.quoteAmount??r.budget)}</strong><span>{payment?.status==='simulated_paid'?'Simulated paid':r.quoteAmount?'Quoted amount':'Budget'}</span></div><Status status={r.status}/><ArrowRight size={19}/></Link>)}</div>}
  </main>
}
