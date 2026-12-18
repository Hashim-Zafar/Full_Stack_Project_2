'use client';
import { useEffect,useState } from 'react';
import { Star } from 'lucide-react';
import { api,errorText } from '../../shared/frontend/api';
import { Review } from '../../shared/frontend/types';
import { ErrorBox } from '../../shared/frontend/ui';
import { useSession } from './session';
export function Reviews({providerId,canReply=false}:{providerId:string;canReply?:boolean}){
  const s=useSession();const [reviews,setReviews]=useState<Review[]>([]),[error,setError]=useState(''),[replies,setReplies]=useState<Record<string,string>>({});
  const load=()=>api<Review[]>('/providers/'+providerId+'/reviews').then(setReviews).catch(e=>setError(errorText(e)));
  useEffect(()=>{void load()},[providerId]);
  async function reply(id:string){try{await api('/reviews/'+id+'/reply',{method:'POST',token:s.token,body:{response:replies[id]||''}});await load()}catch(e){setError(errorText(e))}}
  return <section className="panel"><h2>Customer reviews</h2><ErrorBox message={error}/>{reviews.length?reviews.map(r=><article className="review" key={r.id}><div className="row-between"><strong>{r.customerName}</strong><span className="rating"><Star size={15} fill="#D79A38" color="#D79A38"/>{r.rating}/5</span></div><p>{r.body}</p>{r.response&&<div className="response"><strong>Provider response</strong><p>{r.response}</p></div>}{canReply&&<form className="reply-form" onSubmit={e=>{e.preventDefault();void reply(r.id)}}><input required value={replies[r.id]||''} onChange={e=>setReplies(old=>({...old,[r.id]:e.target.value}))} placeholder="Reply to this review"/><button className="button button-small">Reply</button></form>}</article>):<p className="muted">No reviews yet. Only customers with completed requests can leave a review.</p>}</section>
}
export function ReviewForm({requestId,onDone}:{requestId:string;onDone:()=>void}){
  const s=useSession();const [rating,setRating]=useState(5),[body,setBody]=useState(''),[error,setError]=useState(''),[done,setDone]=useState(false);
  async function submit(){try{await api('/requests/'+requestId+'/review',{method:'POST',token:s.token,body:{rating,body}});setDone(true);onDone()}catch(e){setError(errorText(e))}}
  return <section className="panel"><h2>Review the completed service</h2>{done?<p className="success-box">Your review has been submitted.</p>:<form className="form" onSubmit={e=>{e.preventDefault();void submit()}}><div className="star-picker" aria-label="Rating">{[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={n+' stars'} aria-pressed={rating===n} onClick={()=>setRating(n)}><Star size={30} color="#C68A28" fill={n<=rating?'#E2A643':'none'}/></button>)}</div><label>Review<textarea required value={body} onChange={e=>setBody(e.target.value)} placeholder="Tell others about your service experience"/></label><ErrorBox message={error}/><button className="button">Publish review</button></form>}</section>
}
