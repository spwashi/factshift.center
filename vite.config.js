import {defineConfig} from 'vite';
import path           from 'path';

export default defineConfig(
  {
    root:      path.resolve(__dirname, 'src'),
    base:      '/',
    publicDir: path.resolve(__dirname, 'public'),
    resolve:   {
      alias: {
        'spw-workbench/runtime': path.resolve(__dirname, '.spw/_workbench/src/runtime/index.ts'),
        'spw-workbench/parser': path.resolve(__dirname, '.spw/_workbench/src/seed/parser/index.ts'),
      },
    },
    build:     {
      outDir:        path.resolve(__dirname, 'dist'),
      emptyOutDir:   true,
      sourcemap:     true,
      rollupOptions: {
        input: {
          main:       path.resolve(__dirname, 'src/index.html'),
          // language=file-reference
          'spwashi@': path.resolve(__dirname, 'src/_spwashi@/index.html'),
        }
      }
    },
    server:    {
      host: 'localhost',
      port: 3000,
      open: true,
      fs: {
        allow: [
          path.resolve(__dirname),
          path.resolve(__dirname, '.spw/_workbench'),
        ],
      },
    },
    plugins:   []
  }
);
