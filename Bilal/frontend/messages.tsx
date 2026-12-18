'use client';
import {useState,useEffect,useCallback} from 'react';
import {Send,MessageCircle} from 'lucide-react';
import {api,errorText} from '../../shared/frontend/api';
import {dateTime,Message} from '../../shared/frontend/types';
import {ErrorBox} from '../../shared/frontend/ui';
import {useSession} from './session';
export function Messages({id}:{id:string}){
  const s=useSession();const [messages,setMessages]=useState<Message[]>([]),[body,setBody]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const load=useCallback(async()=>{if(!s.token)return;try{setMessages(await api<Message[]>('/requests/'+id+'/messages',{token:s.token}))}catch(e){setError(errorText(e))}},[id,s.token]);
  useEffect(()=>{void load();const timer=setInterval(()=>void load(),4000);return ()=>clearInterval(timer)},[load]);
  async function send(){setBusy(true);setError('');try{await api('/requests/'+id+'/messages',{method:'POST',token:s.token,body:{body}});setBody('');await load()}catch(e){setError(errorText(e))}finally{setBusy(false)}}
  return <section className="panel message-panel"><h2><MessageCircle size={20}/> Messages</h2><p className="muted">Discuss the quotation and appointment with the other participant.</p><div className="messages" aria-live="polite">{messages.length?messages.map(m=><article className={'message '+(m.senderId===s.identity?.id?'mine':'')} key={m.id}><div className="message-meta">{m.senderName} · {dateTime(m.createdAt)}</div><p>{m.body}</p></article>):<div className="empty-message">No messages yet. Start the conversation.</div>}</div><ErrorBox message={error}/><form className="send-message" onSubmit={e=>{e.preventDefault();void send()}}><input required maxLength={2000} value={body} onChange={e=>setBody(e.target.value)} placeholder="Write a message"/><button className="button" disabled={busy} aria-label="Send message"><Send size={17}/></button></form></section>
}
