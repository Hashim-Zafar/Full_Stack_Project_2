import { ProviderDetail } from '../../../Shahab/frontend/provider-detail';
export default async function Page({params}:{params:Promise<{id:string}>}){return <ProviderDetail id={(await params).id}/>}
