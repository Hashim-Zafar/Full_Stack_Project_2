import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SessionProvider } from '../Bilal/frontend/session';
import { Header } from '../shared/frontend/ui';
import './globals.css';
export const metadata: Metadata = {title:'SkillHarbor — Local professionals',description:'Find local professionals, request quotes and manage services.'};
export default function RootLayout({children}:{children:ReactNode}){
  return <html lang="en"><body><SessionProvider><Header/>{children}<footer><span>SkillHarbor</span><span>Local service marketplace · Lab project</span></footer></SessionProvider></body></html>
}
