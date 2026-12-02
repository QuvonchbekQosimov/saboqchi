import React from 'react';
import {createRoot} from 'react-dom/client';
import {Excalidraw, MainMenu, exportToBlob, CaptureUpdateAction} from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import {localizeBoard} from './uzbek.js';

// The editor gets its role and board state from the classroom page.
if (window.parent === window) {
  location.replace('/students.html?view=board');
} else {
  const lesson=parent.lesson;
  const container=document.getElementById('root');
  const root=createRoot(container);
  localizeBoard(container);
  const initial=lesson.board();
  let api,signature='';
  function key(elements,state,files){
    return JSON.stringify([elements.map(e=>[e.id,e.versionNonce]),state.viewBackgroundColor,state.scrollX,state.scrollY,state.zoom.value,state.width,state.height,Object.keys(files)]);
  }
  window.applyBoard = scene=>{
    if(!api)return;
    api.addFiles(Object.values(scene.files));
    api.updateScene({elements:scene.elements,appState:{viewBackgroundColor:scene.background},captureUpdate:CaptureUpdateAction.NEVER});
    fitView(scene);
  };
  let reading=false;
  function fitView(scene){
    if(!api || lesson.teacher || reading)return;
    const bounds=document.getElementById('root').getBoundingClientRect(),v=scene.viewport;
    if(bounds.width<1 || bounds.height<1)return;
    if(v?.width>0 && v.height>0 && v.zoom>0){
      const scale=Math.min(bounds.width/v.width,bounds.height/v.height)*v.zoom;
      api.updateScene({appState:{zoom:{value:scale},scrollX:v.x+(bounds.width/scale-v.width/v.zoom)/2,scrollY:v.y+(bounds.height/scale-v.height/v.zoom)/2},captureUpdate:CaptureUpdateAction.NEVER});
    }else if(scene.elements.length)api.scrollToContent(scene.elements,{fitToViewport:true,animate:false});
  }
  window.toggleReading=()=>{
    if(!api || lesson.teacher)return false;
    reading=!reading;
    if(reading){
      const s=api.getAppState(),z=s.zoom.value,next=Math.min(8,z*2);
      api.updateScene({appState:{zoom:{value:next},scrollX:s.scrollX+s.width*(1/next-1/z)/2,scrollY:s.scrollY+s.height*(1/next-1/z)/2}});
    }else fitView(lesson.board());
    return reading;
  };
  if(!lesson.teacher){
    let scheduled;
    new ResizeObserver(()=>{cancelAnimationFrame(scheduled);scheduled=requestAnimationFrame(()=>fitView(lesson.board()));}).observe(document.getElementById('root'));
  }

  window.saveBoard=async()=>{
    if(!api)return;
    const elements=api.getSceneElements();
    if(!elements.some(element=>!element.isDeleted))throw new Error("Doska bo‘sh. Saqlashdan oldin yozing yoki chizing.");
    const blob=await exportToBlob({elements,files:api.getFiles(),appState:api.getAppState(),mimeType:'image/png'});
    const a=document.createElement('a');a.download='sinf-doskasi.png';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  root.render(<Excalidraw viewModeEnabled={!lesson.teacher} initialData={{elements:initial.elements,files:initial.files,appState:{viewBackgroundColor:initial.background},scrollToContent:true}}
   excalidrawAPI={instance=>{api=instance;window.applyBoard(lesson.board());}}
   onChange={(elements,state,files)=>{
     const next=key(elements,state,files);if(next===signature)return;
     const first=!signature;signature=next;
     if(!first && lesson.teacher && state.width>0 && state.height>0 && !parent.document.getElementById('board-view').hidden)lesson.change({elements,files,background:state.viewBackgroundColor,viewport:{x:state.scrollX,y:state.scrollY,width:state.width,height:state.height,zoom:state.zoom.value}});
   }}>
   <MainMenu>{lesson.teacher && <MainMenu.DefaultItems.LoadScene/>}{lesson.teacher && <MainMenu.DefaultItems.SaveToActiveFile/>}<MainMenu.DefaultItems.Export/><MainMenu.DefaultItems.SaveAsImage/><MainMenu.DefaultItems.SearchMenu/><MainMenu.DefaultItems.Help/>{lesson.teacher && <MainMenu.DefaultItems.ClearCanvas/>}<MainMenu.DefaultItems.ToggleTheme/>{lesson.teacher && <MainMenu.DefaultItems.ChangeCanvasBackground/>}</MainMenu>
  </Excalidraw>);

}
