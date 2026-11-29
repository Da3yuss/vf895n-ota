// VF895N LineageOS 13.1 OTA: only explicitly described, published GitHub releases.
const REPO = "Da3yuss/vf895n-ota";
const DEVICE = "vf895n";
const VERSION = "13.1";
const MIN_BUILD = 1485037760;
const JSON_HEADERS = {"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
const json = (body,status=200) => new Response(JSON.stringify(body),{status,headers:JSON_HEADERS});
const empty = () => json({response:[],result:[]});
function parseRelease(release) {
  if (!release || release.draft || release.prerelease || !release.published_at) return null;
  try {
    const body = (release.body || "").trim();
    const fenced = body.match(/\x60\x60\x60(?:json)?\s*([\s\S]*?)\x60\x60\x60/i);
    const m = JSON.parse(fenced ? fenced[1] : body);
    if (m.device !== DEVICE || m.version !== VERSION ||
        !Number.isSafeInteger(m.datetime) || m.datetime <= MIN_BUILD ||
        m.datetime > Math.floor(Date.now()/1000)+86400 ||
        !/^[a-zA-Z0-9._-]{1,128}$/.test(m.incremental || "") ||
        !/^(?:lineage|cm)-13\.1-[0-9]{8}-UNOFFICIAL-vf895n(?:-[a-zA-Z0-9_-]+)?\.zip$/i.test(m.filename || "") ||
        !/^[a-f0-9]{32}$/i.test(m.md5sum || "")) return null;
    const asset = (release.assets || []).find(a => a.name === m.filename && a.state === "uploaded" && a.size > 0);
    const expected = "https://github.com/" + REPO + "/releases/download/" + encodeURIComponent(release.tag_name) + "/" + encodeURIComponent(m.filename);
    if (!asset || asset.browser_download_url !== expected) return null;
    return {m,asset,tag:release.tag_name};
  } catch { return null; }
}
async function releases() {
  const response = await fetch("https://api.github.com/repos/"+REPO+"/releases?per_page=30", {
    headers:{"User-Agent":"VF895N-OTA","Accept":"application/vnd.github+json"},
    cf:{cacheEverything:true,cacheTtl:120}
  });
  if (!response.ok) throw new Error("GitHub API "+response.status);
  const items = await response.json();
  if (!Array.isArray(items)) throw new Error("Invalid GitHub response");
  return items.map(parseRelease).filter(Boolean).sort((a,b)=>b.m.datetime-a.m.datetime);
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/,"") || "/";
    if (path === "/health") return json({ok:true,device:DEVICE,source:REPO});
    const download = path.match(/^\/download\/([^/]+)\/([^/]+)$/);
    if (download) {
      if (!["GET","HEAD"].includes(request.method)) return new Response("Method not allowed",{status:405});
      try {
        const tag = decodeURIComponent(download[1]), filename = decodeURIComponent(download[2]);
        const found = (await releases()).find(r=>r.tag===tag && r.m.filename===filename);
        if (!found) return new Response("Not found",{status:404});
        const headers = {"User-Agent":"VF895N-OTA"};
        for (const name of ["Range","If-Range"]) if (request.headers.has(name)) headers[name]=request.headers.get(name);
        const upstream = await fetch(found.asset.browser_download_url,{method:request.method,headers,redirect:"follow"});
        if (![200,206,416].includes(upstream.status)) return new Response("GitHub download unavailable",{status:502});
        const out = new Headers();
        for (const name of ["Content-Type","Content-Length","Content-Range","Accept-Ranges","ETag","Last-Modified"]) {
          if (upstream.headers.has(name)) out.set(name,upstream.headers.get(name));
        }
        out.set("Content-Disposition",'attachment; filename="'+filename+'"');
        return new Response(upstream.body,{status:upstream.status,headers:out});
      } catch { return new Response("GitHub unavailable",{status:503}); }
    }
    const route = path.match(/^(?:\/api)?\/v1\/([^/]+)\/([^/]+)\/([^/]+)$/);
    if (!route && path!=="/" && path!=="/api") return new Response("Not found",{status:404});
    if (!["GET","POST"].includes(request.method)) return new Response("Method not allowed",{status:405,headers:{Allow:"GET, POST"}});
    if (route && (route[1].toLowerCase()!==DEVICE || route[2].toLowerCase()!=="unofficial")) return empty();
    try {
      const items = await releases();
      const installed = route ? route[3] : null;
      const installedDate = items.find(r=>r.m.incremental===installed)?.m.datetime || MIN_BUILD;
      const updates = items.filter(r=>r.m.incremental!==installed && r.m.datetime>installedDate).map(({m,asset,tag})=>{
        const link = url.origin+"/download/"+encodeURIComponent(tag)+"/"+encodeURIComponent(m.filename);
        return {filename:m.filename,url:link,datetime:m.datetime,timestamp:m.datetime,romtype:"unofficial",version:VERSION,id:m.md5sum,md5sum:m.md5sum,size:asset.size};
      });
      return json({response:updates,result:updates});
    } catch { return json({error:"GitHub unavailable",response:[],result:[]},503); }
  }
};
