import {xml} from '../../seo/xml'
export async function GET(_:Request,{params}:{params:Promise<{file:string}>}){return xml((await params).file)}
