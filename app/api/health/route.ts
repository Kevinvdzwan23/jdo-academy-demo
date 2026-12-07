export const dynamic='force-dynamic';
// Render sets RENDER_GIT_COMMIT on every deploy. Exposing it lets the team
// check which GitHub commit is live (backlog TK01) without a staff login.
export function GET(){
  const commit=process.env.RENDER_GIT_COMMIT?.slice(0,12)??null;
  return Response.json({status:'ok',commit},{headers:{'Cache-Control':'no-store'}});
}
