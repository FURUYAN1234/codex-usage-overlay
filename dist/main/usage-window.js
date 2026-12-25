import {BrowserWindow,screen} from 'electron';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {USAGE_APP_TITLE} from '../monitor/account-usage.js';

const directory=path.dirname(fileURLToPath(import.meta.url));
export const FULL_BOUNDS={width:500,height:760,minWidth:420,minHeight:220};
export const MINI_BOUNDS={width:560,height:72,minWidth:340,minHeight:66};

function workAreaFor(win){
  if(win&&!win.isDestroyed()){
    return screen.getDisplayMatching(win.getBounds()).workArea;
  }
  return screen.getPrimaryDisplay().workArea;
}

export function fitFullWindowHeight(win,contentHeight){
  if(!win||win.isDestroyed())return;
  if(!Number.isFinite(contentHeight)||contentHeight<=0)return;
  const area=workAreaFor(win);
  const current=win.getBounds();
  const maxHeight=Math.max(FULL_BOUNDS.minHeight,area.height-20);
  const targetHeight=Math.max(FULL_BOUNDS.minHeight,Math.min(maxHeight,Math.ceil(contentHeight)));
  const targetWidth=Math.max(FULL_BOUNDS.minWidth,Math.min(area.width,current.width));
  win.setMaximumSize(area.width,Math.max(targetHeight,maxHeight));
  if(Math.abs(current.height-targetHeight)>=4||current.y+targetHeight>area.y+area.height){
    const nextX=Math.max(area.x,Math.min(area.x+area.width-targetWidth,current.x));
    const nextY=Math.max(area.y,Math.min(area.y+area.height-targetHeight,current.y));
    win.setBounds({x:nextX,y:nextY,width:targetWidth,height:targetHeight});
  }
  win.setMaximumSize(area.width,targetHeight);
}

export function miniWidthForCount(visibleCount){
  const count=Math.max(1,Math.min(4,Number.isFinite(visibleCount)?Math.round(visibleCount):4));
  return [270,360,460,560][count-1];
}

export function applyWindowMode(win,miniMode,preferredFullHeight,visibleCount=4){
  if(!win||win.isDestroyed())return;
  const area=workAreaFor(win);
  const current=win.getBounds();
  win.setMaximumSize(area.width,area.height);
  if(miniMode){
    const width=Math.min(miniWidthForCount(visibleCount),area.width);
    const height=Math.min(MINI_BOUNDS.height,area.height);
    win.setMinimumSize(Math.min(240,width),Math.min(MINI_BOUNDS.minHeight,height));
    const rightEdge=current.x+current.width;
    const nextX=Math.max(area.x,Math.min(area.x+area.width-width,rightEdge-width));
    const nextY=Math.max(area.y,Math.min(area.y+area.height-height,current.y));
    win.setBounds({x:nextX,y:nextY,width,height});
    win.setMaximumSize(area.width,height+12);
  }else{
    const width=Math.min(FULL_BOUNDS.width,area.width);
    const maxHeight=Math.max(FULL_BOUNDS.minHeight,area.height-20);
    const desired=Number.isFinite(preferredFullHeight)&&preferredFullHeight>0?preferredFullHeight:FULL_BOUNDS.height;
    const height=Math.max(FULL_BOUNDS.minHeight,Math.min(maxHeight,Math.ceil(desired)));
    win.setMinimumSize(Math.min(FULL_BOUNDS.minWidth,width),Math.min(FULL_BOUNDS.minHeight,height));
    const rightEdge=current.x+current.width;
    const nextX=Math.max(area.x,Math.min(area.x+area.width-width,rightEdge-width));
    const nextY=Math.max(area.y,Math.min(area.y+area.height-height,current.y));
    win.setBounds({x:nextX,y:nextY,width,height});
  }
}

export function createUsageWindow(config){
  const area=screen.getPrimaryDisplay().workArea;
  const mini=Boolean(config.ui?.miniMode);
  const spec=mini?MINI_BOUNDS:FULL_BOUNDS;
  const width=Math.min(spec.width,area.width);
  const height=Math.min(spec.height,area.height);
  const win=new BrowserWindow({
    width,
    height,
    minWidth:Math.min(spec.minWidth,width),
    minHeight:Math.min(spec.minHeight,height),
    frame:false,
    backgroundColor:'#f4f6f9',
    resizable:true,
    title:USAGE_APP_TITLE,
    alwaysOnTop:config.ui.alwaysOnTop!==false,
    show:false,
    hasShadow:true,
    x:area.x+Math.max(0,area.width-width-24),
    y:area.y+Math.min(48,area.height-height),
    webPreferences:{
      preload:path.join(directory,'usage-preload.cjs'),
      contextIsolation:true,
      nodeIntegration:false,
      sandbox:true
    }
  });
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',event=>event.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
  win.loadFile(path.join(directory,'..','renderer','usage.html'));
  win.once('ready-to-show',()=>win.show());
  return win;
}
