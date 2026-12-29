import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const SRC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    let target = specifier;
    if (specifier.startsWith('@/')) {
      target = path.join(SRC_DIR, specifier.slice(2));
    } else if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
      target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    }

    if (path.isAbsolute(target)) {
      if (target.endsWith('.json') && existsSync(target)) {
        return { url: pathToFileURL(target).href, format: 'module', shortCircuit: true };
      }
      for (const ext of ['', '.ts', '.tsx', '/index.ts']) {
        const candidate = target + ext;
        if (existsSync(candidate) && !candidate.endsWith('/')) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.json') && url.startsWith('file:')) {
      const jsonText = readFileSync(fileURLToPath(url), 'utf8');
      return { format: 'module', source: `export default ${jsonText};`, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});
