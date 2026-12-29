import {load} from './kome/index.js'
self.onmessage=async({data:{data,text}})=>{
 try{
  const engine=await load(data)
  const samples=engine.speak(text)
  self.postMessage(samples,[samples.buffer])
 }catch{self.postMessage(null)}
}