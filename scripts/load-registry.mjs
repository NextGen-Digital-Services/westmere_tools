import { build } from 'esbuild';

export async function loadRegistry() {
  const res = await build({
    entryPoints: ['src/config/tools.js'],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
  });
  const code = res.outputFiles[0].text;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  const sRes = await build({
    entryPoints: ['src/config/studios.js'],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
  });
  const sMod = await import(`data:text/javascript;base64,${Buffer.from(sRes.outputFiles[0].text).toString('base64')}`);
  return { STUDIOS: sMod.STUDIOS, TOOLS: mod.TOOLS, getCanonicalToolUrl: mod.getCanonicalToolUrl };
}
