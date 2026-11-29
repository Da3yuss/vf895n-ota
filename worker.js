// Initial connectivity test only: no installable updates are advertised.
const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
export default {
  async fetch(request) {
    const url=new URL(request.url);
    if(url.pathname!=="/" && url.pathname!=="/api") return new Response("Not found",{status:404});
    if(request.method!=="GET" && request.method!=="POST") return new Response("Method not allowed",{status:405,headers:{Allow:"GET, POST"}});
    return new Response(JSON.stringify({result:[],response:[]}),{headers});
  }
};
