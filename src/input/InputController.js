export class InputController{
 constructor(canvas,handlers){this.canvas=canvas;this.handlers=handlers;this.down=false;this.space=false;this.bind();}
 point(e){const r=this.canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*this.canvas.width/r.width-47,y:(e.clientY-r.top)*this.canvas.height/r.height-47};}
 bind(){
  this.canvas.addEventListener("pointermove",e=>this.handlers.move(this.point(e)));
  this.canvas.addEventListener("pointerdown",e=>{if(e.button!==0)return;this.canvas.setPointerCapture(e.pointerId);this.down=true;this.handlers.down(this.point(e));});
  this.canvas.addEventListener("pointerup",e=>{if(this.down){this.down=false;this.handlers.up(this.point(e));}});
  this.canvas.addEventListener("pointercancel",()=>{this.down=false;this.handlers.cancel();});
  window.addEventListener("keydown",e=>{if(e.key==="Escape"){this.handlers.cancel();return;}if(e.key==="ArrowLeft")this.handlers.rotate(-.025);if(e.key==="ArrowRight")this.handlers.rotate(.025);if(e.code==="Space"&&!this.space){e.preventDefault();this.space=true;this.handlers.down(null);}});
  window.addEventListener("keyup",e=>{if(e.code==="Space"&&this.space){this.space=false;this.handlers.up(null);}});
 }
}