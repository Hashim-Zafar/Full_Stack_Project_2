import { RequestDetailPage } from '../../../Hashim/frontend/request-detail';
export default async function Page({params}:{params:Promise<{id:string}>}){return <RequestDetailPage id={(await params).id}/>}
