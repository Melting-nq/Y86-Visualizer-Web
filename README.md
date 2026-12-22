# Y86-64 数据通路实验室 · Web

基于原 v3.0 的独立网页版本。GitHub Pages 可直接托管，无需安装桌面程序或启动 Python 服务。浏览器通过 Pyodide 0.27.7 在独立 Web Worker 中执行原 Python CPU，机器码文件仅在浏览器内处理，不上传。

## 访问与部署
将本目录内容（包括所有 `engine-*.py` 文件）上传到一个 GitHub 仓库的默认分支根目录。在 Settings → Pages 中选择 Deploy from a branch、main、/(root)，保存。等待 Pages 部署完成。

首次打开需要网络加载固定版本的 Pyodide。首次加载可能较慢；如果 CDN 无法访问，页面会提示检查网络。支持 128 KiB 以内的 .yo，自带执行上限和停止采集。界面、课例及桌面版核心逻辑来自原项目。

## 本地预览
运行 `python3 -m http.server 8000` 后访问 http://localhost:8000/ 。不要直接双击 HTML，因为 Worker 和模块资源需要 HTTP(S)。

## 授权
见 LICENSE 和 COURSE-NOTICE.md。桌面版项目：https://github.com/Melting-nq/Y86-Simulator-visualizer
