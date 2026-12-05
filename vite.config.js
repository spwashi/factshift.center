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
        // The runtime is a workspace package that imports seed by its package name; the
        // submodule has no node_modules, so name seed's source here.
        '@spwashi/spw-seed': path.resolve(__dirname, '.spw/_workbench/packages/spw-seed/src/index.ts'),
        // The parser is the workbench reader build in vendor/spw-reader (release.json names its
        // revision); the runtime still compiles the submodule's source until it can run in a browser.
        'spw-workbench/parser': path.resolve(__dirname, 'src/js/vendor/spw-reader/reader.min.js'),
      },
    },
    build:     {
      outDir:        path.resolve(__dirname, 'dist'),
      emptyOutDir:   true,
      sourcemap:     true,
      rollupOptions: {
        treeshake: {
          moduleSideEffects: (id) => !id.includes('/.spw/_workbench/packages/'),
        },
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
