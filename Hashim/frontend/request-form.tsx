'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api,errorText } from '../../shared/frontend/api';
import { Provider,ServiceRequest } from '../../shared/frontend/types';
import { ErrorBox } from '../../shared/frontend/ui';
import { useSession } from '../../Bilal/frontend/session';
export function RequestForm({provider}:{provider:Provider}){
  const s=useSession(),router=useRouter();
  const [title,setTitle]=useState(''),[description,setDescription]=useState(''),[budget,setBudget]=useState(String(provider.rate)),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(){setBusy(true);setError('');try{const result=await api<ServiceRequest>('/requests',{method:'POST',token:s.token,body:{providerId:provider.id,title,description,budget:Number(budget)}});router.push('/requests/'+result.id)}catch(e){setError(errorText(e))}finally{setBusy(false)}}
  return <section className="panel form request-form"><h2>Request a quotation</h2><p className="muted">Describe your project and your budget. The professional can send you a custom quote.</p>{s.identity?.profile?.role==='customer'?<form className="form" onSubmit={e=>{e.preventDefault();void submit()}}><label>Service title<input required minLength={3} maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Living room lighting repair"/></label><label>Project details<textarea required maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="What do you need help with?"/></label><label>Your budget (PKR)<input required type="number" min="1" max="10000000" value={budget} onChange={e=>setBudget(e.target.value)}/></label><ErrorBox message={error}/><button className="button full" disabled={busy}>{busy?'Sending…':'Send quotation request'}</button></form>:s.identity?.profile?.role==='provider'?<p>Quotation requests are available to customer accounts.</p>:<Link className="button full" href="/account">Sign in to request a quote</Link>}</section>
}
