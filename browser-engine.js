let worker, catalog, pending=new Map();
function failAll(message){
  for(const p of pending.values())p.reject(Error(message));
  pending.clear();
  worker?.terminate();worker=null;
}
function getWorker(){
  if(worker)return worker;
  worker=new Worker(new URL("./worker.js",import.meta.url),{type:"module"});
  worker.onmessage=({data})=>{
    const p=pending.get(data.capture);if(!p)return;
    pending.delete(data.capture);
    data.error?p.reject(Error(data.error)):p.resolve(data.result);
  };
  worker.onerror=()=>failAll("Python 引擎加载失败，请检查网络后刷新重试。");
  worker.onmessageerror=()=>failAll("浏览器无法读取模拟结果，请刷新重试。");
  return worker;
}
export async function getCatalog(){
  const response=await fetch(new URL("./catalog.json",import.meta.url));
  if(!response.ok)throw Error("读取案例目录失败");
  catalog=await response.json();
  return {programs:catalog.programs.map(({yo,...metadata})=>metadata),source:catalog.source};
}
export function runTrace(request){
  const yo="id" in request?catalog?.programs.find(p=>p.id===request.id)?.yo:request.yo;
  if(typeof yo!=="string")return Promise.reject(Error("没有找到该示例。"));
  const w=getWorker();
  return new Promise((resolve,reject)=>{
    pending.set(request.capture,{resolve,reject});
    w.postMessage({type:"trace",capture:request.capture,yo});
  });
}
export function cancelTrace(capture){
  if(worker&&pending.has(capture))worker.postMessage({type:"cancel",capture});
}
