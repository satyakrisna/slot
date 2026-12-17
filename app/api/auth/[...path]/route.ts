import {getAuth,authConfigured} from '@/lib/auth';
type RouteCtx={params:Promise<{path:string[]}>};
async function handle(method:'GET'|'POST'|'PUT'|'DELETE'|'PATCH',request:Request,context:RouteCtx){
 if(!authConfigured())return Response.json({error:{message:'Account services are not configured yet.'}},{status:503});
 const handler=getAuth().handler()[method];
 return handler(request,context);
}
export function GET(r:Request,c:RouteCtx){return handle('GET',r,c)}
export function POST(r:Request,c:RouteCtx){return handle('POST',r,c)}
export function PUT(r:Request,c:RouteCtx){return handle('PUT',r,c)}
export function DELETE(r:Request,c:RouteCtx){return handle('DELETE',r,c)}
export function PATCH(r:Request,c:RouteCtx){return handle('PATCH',r,c)}
