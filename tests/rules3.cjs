const a=require('assert');for(const f of['format','fishing','market','gear','bond','quests','haggle','state','secretRules'])require('../game/core/'+f+'.js');
const C=Cozy,T=C.trade;let s=C.freshState();s.stacks={river_trout:30,silver_perch:4};s.gold=600;let d=null;
const say=t=>{const r=T.respond(s,t,d);if(r)d=r.deal;console.log('>',t,'\n   ',r?r.kind+': '+r.say:'(chat)');return r};
for(const t of['Hi, how are you?','What do you sell?','Can I sell you 20 trout?','how about 220','come on, a bit more please','ok deal','I want to sell all my fish for 5000 gold','no thanks','sell my perch at 30 each','deal','how much is the copper rod?','350?','400 gold','I can pay 450','deal','buy two lanterns','too expensive','yes','sell you an eel','I placed the bench','buy the arcane rod','yes','no','Will you buy my trout for 90?'])say(t);
console.log(s.gold,s.stacks,s.rods,s.props);
for(let i=0;i<3000;i++){const st=C.freshState();st.clock.day=i;st.stacks.river_trout=50;const x=T.open(st,'sell','river_trout',0).deal;let k,n=0;while((k=T.counter(x,T.nudge(x)))!=='yes'&&n++<9);a(x.ask<=x.limit&&x.ask>=x.list)}
console.log('ok');
