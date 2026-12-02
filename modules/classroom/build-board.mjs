import {build} from 'vite';
import {cp} from 'node:fs/promises';
await build({root:'board-src',base:'/board/',build:{outDir:'../board',emptyOutDir:true,reportCompressedSize:false}});
await cp('node_modules/@excalidraw/excalidraw/dist/prod/fonts','board/fonts',{recursive:true});
