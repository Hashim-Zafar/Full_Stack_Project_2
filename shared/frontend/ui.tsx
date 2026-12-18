'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BriefcaseBusiness, ChevronRight, CircleHelp, Compass, LayoutDashboard, LogOut, UserRound, Menu } from 'lucide-react';
import { useSession } from '../../Bilal/frontend/session';
import type { ReactNode } from 'react';
export function Header(){
  const s=useSession(),path=usePathname(),role=s.identity?.profile?.role;
  return <header className="site-header"><div className="nav-inner"><Link href="/" className="brand"><span className="brand-mark"><BriefcaseBusiness size={21}/></span><span>Skill<span>Harbor</span></span></Link><nav aria-label="Main navigation"><Link className={path==='/'?'active':''} href="/"><Compass size={17}/> Discover</Link>{role&&<Link className={path.startsWith('/requests')?'active':''} href="/requests"><BriefcaseBusiness size={17}/> {role==='provider'?'Jobs':'My requests'}</Link>}{role==='provider'&&<Link className={path==='/dashboard'?'active':''} href="/dashboard"><LayoutDashboard size={17}/> Dashboard</Link>}</nav><div className="nav-account">{s.demo&&<span className="demo-label">Demo</span>}<Link className="button button-small button-outline" href="/account"><UserRound size={17}/>{s.identity?.profile?.name.split(' ')[0]||'Sign in'}</Link>{s.identity&&<button className="icon-button" onClick={()=>void s.logout()} title="Sign out"><LogOut size={19}/></button>}</div></div></header>
}
export function ErrorBox({message}:{message:string}){return message?<div role="alert" className="error-box">{message}</div>:null}
export function Empty({title,text,action}:{title:string;text:string;action?:ReactNode}){return <div className="empty"><CircleHelp size={30}/><h3>{title}</h3><p>{text}</p>{action}</div>}
export function SignInNeeded(){return <Empty title="Sign in to continue" text="Use a customer or provider account to manage service requests." action={<Link className="button" href="/account">Sign in <ChevronRight size={16}/></Link>}/>}
export function Status({status}:{status:string}){return <span className={'status status-'+status}>{status.replaceAll('_',' ')}</span>}
export function PageHeader({title,description,eyebrow,action}:{title:string;description?:string;eyebrow?:string;action?:ReactNode}){return <div className="page-header"><div>{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</div>}
