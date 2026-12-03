// vite.config.js
// 업무 페이지(<repo>/modules/<id>/frontend)는 frontend 폴더 밖에 있다. 그래서
//  1) server.fs.allow 로 상위 폴더 읽기를 허용하고,
//  2) 그 폴더의 파일이 react 같은 패키지를 import 할 때 frontend/node_modules 에서 찾도록 해 주는 작은 플러그인을 둔다,
//  3) "@base" 를 프레임워크 공통 부품(src/framework/index.js)에 연결한다.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const root = path.dirname(fileURLToPath(import.meta.url));
const modulesDir = path.resolve(root, "../modules");

function moduleDeps() {
    return {
        name: "base-module-deps",
        enforce: "pre",
        async resolveId(source, importer, options) {
            if (!importer || !path.resolve(importer).startsWith(modulesDir + path.sep)) return null;
            if (source.startsWith(".") || source.startsWith("/") || source.startsWith("@base") || source.startsWith("\0")) return null;
            return this.resolve(source, path.join(root, "index.html"), { ...options, skipSelf: true });
        },
    };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, root, "");
    return {
        plugins: [moduleDeps(), react()],
        resolve: { alias: { "@base": path.resolve(root, "src/framework/index.js") } },
        server: {
            host: true,
            port: Number(env.BASE_FRONT_PORT || 12171),
            strictPort: true,
            fs: { allow: [root, modulesDir] },
            // 브라우저는 같은 주소의 /api 로만 호출하고, 개발 서버가 백엔드로 넘겨 준다(CORS 불필요).
            proxy: { "/api": { target: env.BASE_API_PROXY || "http://localhost:12181", changeOrigin: true } },
            // Docker 볼륨(특히 Mac)에서는 파일 변경 알림이 안 올 때가 있어 폴링한다.
            watch: { usePolling: env.BASE_POLLING === "1", interval: 300 },
            allowedHosts: true,
        },
    };
});
