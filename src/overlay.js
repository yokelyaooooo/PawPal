'use strict'
const pet=new Stage(document.querySelector('canvas'),Paw.clean(),false)
window.paw.on('settings',data=>pet.configure(data))
window.paw.on('event',name=>pet.event(name))
window.paw.on('action',name=>pet.action(name))
window.paw.on('point',p=>pet.point(p))
window.paw.on('gardenVisit',spot=>pet.gardenVisit=spot&&{...spot,at:performance.now()})
window.paw.on('reset',()=>pet.reset())
window.paw.on('quiet',quiet=>{pet.flags.quiet=quiet;if(quiet){pet.motion.typingUntil=-Infinity;pet.trail=[];pet.sound?.pause()}})
