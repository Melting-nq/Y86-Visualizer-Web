// The Python runtime is pinned. No program data is sent to the CDN.
let runtimePromise, cancelled = new Set(), chain = Promise.resolve();
const runtime = () => runtimePromise ??= (async () => {
  const {loadPyodide} = await import("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.mjs");
  const py = await loadPyodide();
  py.FS.mkdirTree("/y86/visualizer");
  for (const [name,path] of [
    ["cpu.py","/y86/cpu.py"],
    ["collector.py","/y86/visualizer/collector.py"],
    ["web_runtime.py","/y86/visualizer/web_runtime.py"]]) {
    const r = await fetch(new URL("./engine-"+name,self.location.href));
    if (!r.ok) throw Error("读取引擎文件失败："+name);
    py.FS.writeFile(path, new Uint8Array(await r.arrayBuffer()));
  }
  py.runPython("import sys\nsys.path.insert(0, '/y86/visualizer')\nfrom web_runtime import Session");
  return py;
})().catch(e=>{ runtimePromise=null; throw e; });
const yieldWorker = () => new Promise(resolve=>setTimeout(resolve,0));
async function trace({capture,yo}) {
  let py, session, result;
  try {
    py = await runtime();
    py.globals.set("_web_yo",yo);
    session=py.runPython("Session(_web_yo)");
    py.globals.delete("_web_yo");
    while (!session.advance(8,cancelled.has(capture))) await yieldWorker();
    result=JSON.parse(session.result());
    self.postMessage({capture,result});
  } catch(e) {
    const detail=String(e?.message||e);
    self.postMessage({capture,error: detail.includes("ValueError:") ? detail.split("ValueError:").at(-1).trim() : "浏览器 Python 引擎未能运行，请检查网络或机器码后重试。"});
  } finally {
    session?.destroy();
    cancelled.delete(capture);
    if(py)py.globals.delete("_web_yo");
  }
}
self.onmessage=({data})=>{
  if(data.type==="cancel"){cancelled.add(data.capture);return;}
  if(data.type==="trace")chain=chain.then(()=>trace(data),()=>trace(data));
};
