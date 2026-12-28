(()=>{var A="openchamber.sdk",b=1;var Sr=`
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [data-oc-scrolling] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [data-oc-scrolling] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [data-oc-scrolling]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [data-oc-scrolling] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;function cn(e){let t=e.documentElement;if(t.hasAttribute("data-oc-scrollbar-activity"))return;t.setAttribute("data-oc-scrollbar-activity","");let r=new WeakMap;e.addEventListener("scroll",(o)=>{let n=o.target===e?t:o.target;if(!(n instanceof Element))return;if(!n.hasAttribute("data-oc-scrolling"))n.setAttribute("data-oc-scrolling","");let i=r.get(n);if(i!==void 0)clearTimeout(i);r.set(n,setTimeout(()=>{r.delete(n),n.removeAttribute("data-oc-scrolling")},1000))},{capture:!0,passive:!0})}var qi=`(${cn.toString()})(document);`;var Tr=128,gr=65536;var Ot=128;var Ct=65536;var Re=1024;var st=1024;class m extends Error{code;constructor(e,t){super(t);this.name="HostRequestError",this.code=e}}var H=(e,t=1024)=>{if(!e.trim()||e.length>t)throw new m("HOST_REJECTED",`Identity must contain 1 to ${t} characters.`)};var ln=8000,dn=192000,un=120000;var Yi=(e)=>{let t=[],r=0,o=0;return{push:(n)=>{t.push(n),o+=n.length;while(o-r>e&&t.length>1){let i=t.shift();o-=i?.length??0,r=0}},pull:(n)=>{let i=0;while(i<n.length&&t.length>0){let c=t[0],l=Math.min(n.length-i,c.length-r);if(n.set(c.subarray(r,r+l),i),i+=l,r+=l,r>=c.length)t.shift(),o-=c.length,r=0}n.fill(0,i)},clear:()=>{t.length=0,r=0,o=0},get size(){return o-r}}},pn=({isEnabled:e,envelope:t,nextId:r,send:o,postClose:n})=>{let i=null;return{open:async()=>{if(i)throw new m("HOST_REJECTED","The microphone is already open in this frame.");if(!e())throw new m("UNSUPPORTED","This OpenChamber cannot share the microphone with extensions.");let p=globalThis.AudioContext;if(!(p instanceof Function))throw new m("UNSUPPORTED","This frame has no Web Audio.");let E=new p;if(E.sampleRate<ln||E.sampleRate>dn)throw E.close().catch(()=>{return}),new m("UNSUPPORTED",`Audio at ${E.sampleRate} Hz is not supported.`);let x=E.state==="suspended"?E.resume().catch(()=>{return}):void 0,M=Yi(Math.round(E.sampleRate/4)),I=E.createScriptProcessor(1024,1,1);I.onaudioprocess=(k)=>M.pull(k.outputBuffer.getChannelData(0));let K=E.createMediaStreamDestination();I.connect(K);let u=new Set,S={queue:M,endedListeners:u,release:()=>{I.onaudioprocess=null,I.disconnect(),M.clear();for(let k of K.stream.getTracks())k.stop();E.close().catch(()=>{return})}};i=S;try{let k=await o({...t,type:"microphone-open",id:r(),payload:{sampleRate:E.sampleRate}},un);if(!k||!("opened"in k)||k.opened!==!0)throw new m("HOST_REJECTED","Host did not open the microphone.");if(await x,i!==S)throw new m("DISCONNECTED","The microphone closed while it was opening.")}catch(k){if(i===S)i=null;throw S.release(),n(),k}return{stream:K.stream,close:()=>{if(i!==S)return;i=null,S.release(),n()},onEnded:(k)=>(u.add(k),()=>{u.delete(k)})}},handleMessage:(p)=>{if(p.type==="microphone-audio"){i?.queue.push(p.payload.samples);return}let E=i;if(!E)return;i=null,E.release();for(let x of E.endedListeners)try{x(p.payload.reason)}catch(M){console.error(M)}},release:()=>{if(!i)return;n(),i.release(),i=null}}};var mn=/^[a-z][a-z0-9-]{0,39}$/;var fn=(e)=>Object(e)===e&&!Array.isArray(e),Ar=(e,t)=>Object.keys(e).every((r)=>t.includes(r)),En=(e)=>String(e)===e&&e.length>=1&&e.length<=60,_n=(e)=>String(e)===e&&e.length>=1&&e.length<=80,hn=(e)=>{if(!Array.isArray(e)||e.length>4)return!1;let t=new Set;for(let r of e){if(!fn(r)||!mn.test(r.id)||!En(r.label))return!1;if(r.disabled!==void 0&&r.disabled!==!0&&r.disabled!==!1)return!1;if(t.has(r.id))return!1;if(t.add(r.id),r.kind==="button"){if(!Ar(r,["kind","id","label","disabled"]))return!1;continue}if(r.kind!=="select"||!Ar(r,["kind","id","label","value","options","disabled"]))return!1;if(!_n(r.value)||!Array.isArray(r.options)||r.options.length<1||r.options.length>16)return!1;let o=new Set;for(let n of r.options){if(!fn(n)||!Ar(n,["value","label"])||!_n(n.value)||!En(n.label)||o.has(n.value))return!1;o.add(n.value)}if(!o.has(r.value))return!1}return!0};var Rt=60,Sn=(e)=>{if(e===null||e===void 0)return{ok:!0,summary:null};if(typeof e!=="string")return{ok:!1,message:`Status summary must be a string of 1 to ${Rt} characters, or null.`};let t=e.trim();if(t.length===0)return{ok:!0,summary:null};if(t.length>Rt)return{ok:!1,message:`Status summary must be at most ${Rt} characters.`};return{ok:!0,summary:t}},Tn=(e,t,r,o)=>({setStatusSummary:(n)=>{let i=o();if(i===void 0)return r("UNSUPPORTED","This host does not support status summaries.");let c=Sn(n);if(!c.ok)return r("HOST_REJECTED",c.message);return e({channel:A,v:b,type:"status-summary",id:t(),payload:{summary:c.summary,scope:i}})}});var gn=["{id}","{segment}","{segments+}"];var Wl=new Set(gn);var An=["turn-finished","turn-failed","permission-asked","question-asked","turn-started","session-created","session-archived","session-deleted"];var ed=new Set(An);var xt=20000000,yt=256;var br=(e)=>("bytes"in e)?e.bytes.byteLength:e.content.length,bn=(e,t)=>{if(e.path!==t.path||e.readOnly!==t.readOnly)return!1;if(e.encoding==="text"||t.encoding==="text")return e.encoding==="text"&&t.encoding==="text"&&e.content===t.content;if(e.bytes.byteLength!==t.bytes.byteLength)return!1;for(let r=0;r<e.bytes.byteLength;r+=1)if(e.bytes[r]!==t.bytes[r])return!1;return!0};var Cn=128,Rn=256,xn=86400000,On=(e,t)=>String(e)===e&&e.length>0&&e.length<=t,Or=(e)=>e!==null&&e!==void 0&&Object(e)===e&&On(e.providerID,Cn)&&On(e.modelID,Rn),la=(e)=>Boolean(e&&"model"in e&&(e.model===null||Or(e.model))),yn=(e,t,r,o)=>({pickModel:async(n={})=>{if(!o())return r("UNSUPPORTED","This OpenChamber cannot show its model picker to extensions.");let i=n.current;if(i!==void 0&&!Or(i))return r("HOST_REJECTED","current needs a providerID and a modelID.");let c=await e({channel:A,v:b,type:"pick-model",id:t(),payload:i?{current:{providerID:i.providerID,modelID:i.modelID}}:{}},xn);if(!la(c))return r("HOST_REJECTED","Host did not return a model choice.");return c.model}});var Cr=120,Rr=500,xr=128,kn=(e)=>Boolean(e&&"delivered"in e&&(e.delivered===!0||e.delivered===!1&&("reason"in e)&&e.reason==="extension-disabled")),vn=(e,t,r,o)=>({notify:async(n)=>{if(!o())return r("UNSUPPORTED","This host does not support extension notifications.");let i=n.title.trim();if(!i||i.length>Cr)return r("HOST_REJECTED",`Notification title must contain 1 to ${Cr} characters.`);let c={title:i};if(n.body!==void 0){let d=n.body.trim();if(!d||d.length>Rr)return r("HOST_REJECTED",`Notification body must contain 1 to ${Rr} characters.`);c.body=d}if(n.tag!==void 0){let d=n.tag.trim();if(!d||d.length>xr)return r("HOST_REJECTED",`Notification tag must contain 1 to ${xr} characters.`);c.tag=d}if(n.showWhenFocused!==void 0)c.showWhenFocused=n.showWhenFocused;let l=await e({channel:A,v:b,type:"notify",id:t(),payload:c});if(!kn(l))return r("HOST_REJECTED","Host did not return a notification result.");return l}});var Mn=/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;var da=new Set(["prototype","constructor"]),kt=(e)=>e!==null&&e!==void 0&&Object(e)!==e&&String(e)===e,yr=(e)=>e===!0||e===!1,ua=(e)=>kt(e)||Number.isFinite(e)||yr(e);var je=(e)=>kt(e)&&Mn.test(e)&&!da.has(e);var wn=(e)=>{if(e===null||e===void 0||Array.isArray(e)||Object(e)!==e)return!1;let t=Object.getPrototypeOf(e);return t===null||t===Object.prototype},Ke=(e)=>{if(!wn(e))return!1;let t=Object.entries(Object.getOwnPropertyDescriptors(e)).filter(([,r])=>r.enumerable);if(t.length>32)return!1;if(!t.every(([r,o])=>("value"in o)&&je(r)&&ua(o.value)))return!1;return new TextEncoder().encode(JSON.stringify(e)).byteLength<=65536},kr=(e)=>{if(!wn(e))return!1;let t=Object.entries(Object.getOwnPropertyDescriptors(e)).filter(([,r])=>r.enumerable);for(let[r,o]of t){if(!("value"in o))return!1;if(r==="options"){if(o.value!==void 0&&!Ke(o.value))return!1}else if(r==="unset"){if(o.value!==void 0){if(!Array.isArray(o.value)||o.value.length>32)return!1;if(!o.value.every((n)=>kt(n)&&je(n)))return!1}}else if(r==="replace"){if(o.value!==void 0&&!yr(o.value))return!1}else return!1}return!0},pa=(e)=>Array.isArray(e)&&e.length<=32&&e.every((t)=>kt(t)&&je(t)),vt=(e)=>Boolean(e&&"kind"in e&&e.kind==="opencode-plugin-options"&&Ke(e.options)&&pa(e.secretsSet)&&(e.applied===void 0||yr(e.applied)));var In={channel:A,v:b},Ln=(e)=>e.applied===void 0?{options:e.options,secretsSet:e.secretsSet}:{options:e.options,secretsSet:e.secretsSet,applied:e.applied},fa=(e)=>{if(Array.isArray(e))return!1;let t=Object.getPrototypeOf(e);return t===null||t===Object.prototype},Ea=(e)=>Object(e)!==e&&String(e)===e,Un=({send:e,nextId:t,refuse:r,hostSupportsOptions:o,emit:n})=>{let i=new Set,c=null;return{calls:{getOpenCodePluginOptions:async()=>{if(!o())return r("UNSUPPORTED","This OpenChamber does not support OpenCode plugin options.");let d=await e({...In,type:"opencode-plugin-options-get",id:t()});if(!vt(d))return r("HOST_REJECTED","Host did not return OpenCode plugin options.");return Ln(d)},setOpenCodePluginOptions:async(d,p)=>{if(!o())return r("UNSUPPORTED","This OpenChamber does not support OpenCode plugin options.");if(!Ke(d))return r("HOST_REJECTED","Plugin options must be a bounded JSON object with safe keys.");let E={options:d};if(p!==void 0){if(p===null||Object(p)!==p||!fa(p))return r("HOST_REJECTED","Plugin options update settings must be a plain object.");let M=Object.entries(Object.getOwnPropertyDescriptors(p)).filter(([,I])=>I.enumerable);for(let[I,K]of M)if(!("value"in K)||I!=="unset"&&I!=="replace")return r("HOST_REJECTED","Plugin options update only supports unset and replace.");if(p.unset!==void 0)E.unset=p.unset;if(p.replace!==void 0)E.replace=p.replace}if(!kr(E))return r("HOST_REJECTED","Plugin options update is invalid.");let x=await e({...In,type:"opencode-plugin-options-set",id:t(),payload:E});if(!vt(x))return r("HOST_REJECTED","Host did not return updated OpenCode plugin options.");return Ln(x)},onOpenCodePluginOptions:(d)=>{if(i.add(d),c)d(c);return()=>{i.delete(d)}}},push:({payload:d})=>{if(!Ke(d.options)||!Array.isArray(d.secretsSet)||!d.secretsSet.every((E)=>Ea(E)&&je(E)))return;let p=d.applied===void 0?{options:d.options,secretsSet:d.secretsSet}:{options:d.options,secretsSet:d.secretsSet,applied:d.applied};c=p,n(i,p)},dispose:()=>{i.clear(),c=null}}};var Nn=(e,t)=>{let r=(n)=>{e.add(n);let i=t();if(i)n(i);return()=>{e.delete(n)}};return{onReady:r,onLocale:(n)=>{let i=null;return r((c)=>{if(c.locale===i)return;i=c.locale,n(c.locale)})}}};var Pn=/^[A-Za-z0-9_-]{1,80}$/;var Hn=["left","right","top","bottom"];var Gn=(e,t=0,r={remaining:16000})=>{if(--r.remaining<0||t>=32)return!1;if(e===null)return!0;let o=Array.isArray(e)?e:Object(e)===e?Object.values(e):[];for(let n of o)if(!Gn(n,t+1,r))return!1;return!0},vr=(e)=>{if(e===null||e===!0||e===!1)return!0;if(Array.isArray(e))return Object.keys(e).every((t)=>/^(0|[1-9]\d*)$/.test(t)&&Number(t)<e.length)&&e.every(vr);if(Object(e)===e){let t=Object.getPrototypeOf(e);return(t===null||t===Object.prototype)&&Object.values(e).every(vr)}return String(e)===e||Number.isFinite(e)},Mr=(e)=>{try{if(String(e.id)!==e.id||!Pn.test(e.id)||!Number.isFinite(e.anchor.x)||Math.abs(e.anchor.x)>1e5||!Number.isFinite(e.anchor.y)||Math.abs(e.anchor.y)>1e5||!Number.isFinite(e.anchor.width)||!Number.isFinite(e.anchor.height)||e.anchor.width<=0||e.anchor.height<=0||e.anchor.width>1e5||e.anchor.height>1e5||!Number.isInteger(e.width)||e.width<160||e.width>640||!Number.isInteger(e.height)||e.height<48||e.height>480||e.side!==void 0&&!Hn.includes(e.side)||e.focus!==void 0&&e.focus!==!0&&e.focus!==!1||!Gn(e.data)||!vr(e.data))return!1;return JSON.stringify(e.data).length<=16000}catch{return!1}},wr=(e)=>e?.surface==="block"&&e.block?.placement==="popover"?e.block.name:null,Dn=(e,t)=>(r)=>{if(!("key"in r)||r.key!=="Escape")return;let o=e(),n=o?.surface==="popover"?o.popover?.id:wr(o);if(!n)return;r.preventDefault(),t(n)};var $n=/^[0-9a-f]{7,64}$/i,Vn=(e)=>$n.test(e),Ir=255,Xn=(e,t,r)=>({openSurface:(o,n)=>e({channel:A,v:b,type:"open-surface",id:t(),payload:n===void 0?{surfaceId:o}:{surfaceId:o,options:n}}),openCommit:(o)=>Vn(o)?e({channel:A,v:b,type:"open-commit",id:t(),payload:{sha:o}}):r("Commit id must be 7 to 64 hex characters."),openWalkthrough:({base:o})=>{let n=o.trim();if(!n||n.length>Ir)return r(`Base must contain 1 to ${Ir} characters.`);return e({channel:A,v:b,type:"open-walkthrough",id:t(),payload:{base:n}})}});var _a=(e)=>e<=31||e>=127&&e<=159||e===1564||e===8206||e===8207||e>=8234&&e<=8238||e>=8294&&e<=8297,Bn=(e)=>{if(e===void 0||String(e)!==e)return;let t="";for(let o=0;o<e.length;o+=1){let n=e.charCodeAt(o);t+=_a(n)?" ":e[o]}let r=t.replace(/\s+/g," ").trim().slice(0,200).trim();return r.length>0?r:void 0},Fn=(e)=>{if(!e.dirty)return{dirty:!1};let t=Bn(e.reason);return t?{dirty:!0,reason:t}:{dirty:!0}},jn=(e)=>{let t=null,r=null,o=(n)=>{if(!e.canPost()||!e.isSupported())return;if(r&&r.dirty===n.dirty&&r.reason===n.reason)return;r={dirty:n.dirty,reason:n.reason},e.post({...e.envelope,type:"page-dirty",payload:n})};return{report:(n)=>{if(!e.canPost()||!n||n.dirty!==!0&&n.dirty!==!1)return;let i=Fn(n);if(!e.hasReady()){t=i;return}o(i)},onReady:(n)=>{if(!n){t=null,r=null;return}if(t!==null){let i=t;t=null,o(i)}},dispose:()=>{t=null,r=null}}};var Ur=2000;var zn=["file","directory","other","missing"],Nr=(e)=>Boolean(e&&"sessionId"in e),Pr=(e)=>Boolean(e&&"sent"in e&&!("sessionId"in e));var Mt=500,wt=32000,Wn=16000,Zn=128,qn=200,It=2000,Yn=16000,Jn=80,Qn=200,es=16000;var ts=2000;var Hr=20000,Lt=1024,Ut=2000000;var Nt=64000,Pt=8000,Gr=4000;var Dr=960000;var rs=999,os=1e4,it=500,Ht=1024,$r=512,Gt=2048,at=32,Vr=120000,ns=["HOST_UNAVAILABLE","HOST_TIMEOUT","HOST_REJECTED","DISCONNECTED","DISABLED","BAD_PATH","NO_INTEGRATION","NO_SERVICE","SERVICE_FAILED","REQUEST_FAILED","RESPONSE_TOO_LARGE","NO_SESSION","SESSION_BUSY","NOT_GRANTED","NO_DIRECTORY","NOT_FOUND","FILE_TOO_LARGE","DENIED","NO_MODEL","MODEL_FAILED","TOO_MANY_NOTIFICATIONS","UNSUPPORTED"],ss=["stopped","starting","ready","failed"],ma=new Set(ns),is=(e)=>ma.has(e),as=(e)=>e&&is(e)?e:"HOST_REJECTED",ze=(e)=>{if(e===void 0)return!1;if(e===null||e===!0||e===!1)return!0;if(String(e)===e)return!0;if(Number(e)===e)return Number.isFinite(e);if(Array.isArray(e))return e.every(ze);if(Object(e)===e)return Object.values(e).every(ze);return!1},cs=(e)=>ze(e)&&JSON.stringify(e).length<=es,Kn=(e)=>e?.trim().slice(0,Qn)??"",Me=(e)=>{let t=e.id.trim().slice(0,Zn),r=e.title.trim().slice(0,qn),o=e.url.trim().slice(0,It),n=e.text?.trim().slice(0,Yn),i=e.author?.trim().slice(0,Jn),c=e.kind==="pull"?"pull":"issue",l={providerId:e.providerId.trim(),id:t,title:r||t,url:o,kind:c};if(n)l.text=n;if(i)l.author=i;if(c==="pull"){let d=Kn(e.branches?.head),p=Kn(e.branches?.base);if(d&&p)l.branches={head:d,base:p}}if(cs(e.data))l.data=e.data;return l},Xr=(e)=>{let t=Me(e);if(e.projectId)t.projectId=e.projectId;if(e.navigation)t.navigation=e.navigation;if(e.worktree)t.worktree=e.worktree;return t},Br=(e)=>{let t={text:e.text.trim().slice(0,Wn)};if(e.send)t.send=!0;return t},Fr=(e)=>{if(e===null||!Number.isFinite(e))return null;return Math.min(rs,Math.max(0,Math.round(e)))},jr=(e)=>{if(!Number.isFinite(e))return 0;return Math.min(os,Math.max(0,Math.ceil(e)))};var We=(e)=>e.length>0&&e.length<=Lt&&!e.includes("\x00")&&!e.includes("\\");var ct=(e)=>{if(!e.startsWith("/")||e.includes("\x00")||e.includes("\\")||e.includes("://"))return!1;if(e.length>ts)return!1;return!e.split("/").some((r)=>r==="."||r==="..")},ha=new Set(ss),Kr=(e)=>Boolean(e&&"status"in e&&ha.has(String(e.status))&&!("body"in e)),zr=(e)=>Boolean(e&&"content"in e&&String(e.content)===e.content),Wr=(e)=>Boolean(e&&"written"in e&&e.written===!0),Zr=(e)=>Boolean(e&&"entries"in e&&Array.isArray(e.entries)),Sa=new Set(zn),qr=(e)=>Boolean(e&&"kind"in e&&"size"in e&&Sa.has(String(e.kind))&&Number.isFinite(e.size)),Yr=(e)=>Boolean(e&&"text"in e&&String(e.text)===e.text&&!("status"in e)),Ta=new Set(["workspace","shells","knowledge","workflow-runs","ready","directory","session","connection","settings","opencode-plugin-options","session-lifecycle","item","resolve","action","service-event","status-control-event","popover-closed","file-open","file-snapshot","file-saved","generate-late","microphone-audio","microphone-ended"]),ga=(e)=>Object(e)===e?e:null,Lr=(e)=>String(e)===e&&e.length>0,Aa=(e)=>{if(!Lr(e.id))return null;if(e.ok===!0){let t={channel:A,v:b,type:"result",id:e.id,ok:!0};if(Object(e.payload)===e.payload)t.payload=e.payload;return t}if(e.ok===!1&&Lr(e.error))return{channel:A,v:b,type:"result",id:e.id,ok:!1,error:e.error,code:as(Lr(e.code)?e.code:void 0)};return null},Jr=(e)=>{let t=ga(e);if(!t||t.channel!==A||t.v!==b)return null;if(t.type==="result")return Aa(t);if(!Ta.has(String(t.type))||Object(t.payload)!==t.payload)return null;return t};var ls=(e,t,r,o)=>{let n={channel:A,v:b},i=(l)=>l!==void 0&&(!l.trim()||l.length>1024),c=()=>r("UNSUPPORTED","This OpenChamber cannot target a session or remove a link.");return{sessionLink:(l)=>{if(i(l.sessionId))return r("HOST_REJECTED","Identity must contain 1 to 1024 characters.");if(l.sessionId!==void 0&&!o())return c();return e({...n,type:"session-link",id:t(),payload:{...Me(l),sessionId:l.sessionId}})},sessionUnlink:({url:l,sessionId:d})=>{if(i(d))return r("HOST_REJECTED","Identity must contain 1 to 1024 characters.");if(!o())return c();let p=l.trim().slice(0,It);if(!p)return r("BAD_PATH","A link URL is required.");return e({...n,type:"session-unlink",id:t(),payload:{url:p,sessionId:d}})}}};var Qr=67108864,ds=300000,Dt=(e)=>Boolean(e&&"status"in e&&"body"in e&&Number.isInteger(e.status)),us=(e)=>Boolean(e&&"status"in e&&"bytes"in e&&Number.isInteger(e.status)&&e.bytes instanceof Uint8Array),ps=(e,t,r,o,n)=>{async function i(c){if(!ct(c.path))return o();let l=c.responseType==="bytes",d=c.bytes!==void 0||l;if(d&&!n())return r("UNSUPPORTED","This OpenChamber cannot move bytes between a panel and its service.");if(c.bytes!==void 0){if(!(c.bytes instanceof Uint8Array)||c.body!==void 0||c.method==="GET")return r("HOST_REJECTED","Send bytes as a Uint8Array, without a body, on a method other than GET.");if(c.bytes.byteLength>Qr)return r("FILE_TOO_LARGE",`Bytes are over ${Qr}.`)}let p={channel:A,v:b,type:"service-request",id:t(),payload:c},E=await(d?e(p,ds):e(p));if(l){if(us(E))return E}else if(Dt(E))return E;return r("HOST_REJECTED","Host service request result was empty.")}return i};var fs=(e)=>{if(!e||Object(e)!==e)return!1;let t=e;if(t.kind==="image"){let r=String(t.mime),o=String(t.dataUrl),n=t.background===null?null:String(t.background);return r===t.mime&&r.length>0&&o===t.dataUrl&&o.startsWith("data:")&&(n===null||n===t.background)}if(t.kind==="symbol"){let r=String(t.symbol),o=t.color===null?null:String(t.color);return r===t.symbol&&r.length>0&&(o===null||o===t.color)}return!1};var Es=(e,t,r,o)=>{let n={channel:A,v:b},i=async(c)=>{if(c.kind!=="projects")r(c.projectId);let l=await e({...n,type:"workspace-read",id:t(),payload:c});if(!l||!("kind"in l)||!("state"in l)||l.kind!==c.kind)return o("Host did not return workspace data.");return l};return{listProjects:async()=>{let c=await i({kind:"projects"});if(c.kind!=="projects")return o("Expected projects.");return c},getProjectIcon:async(c)=>{r(c);let l=await e({...n,type:"project-icon",id:t(),payload:{projectId:c}});if(!fs(l))return o("Host did not return a project icon.");return l},listWorktrees:async(c)=>{let l=await i({kind:"worktrees",projectId:c});if(l.kind!=="worktrees")return o("Expected worktrees.");return l},listSessions:async(c)=>{let l=await i({kind:"sessions",projectId:c});if(l.kind!=="sessions")return o("Expected sessions.");return l}}};var Ze={channel:A,v:b},eo=(e)=>Number.isSafeInteger(e)&&e>=0,_s=(e)=>Array.isArray(e.plans)&&Array.isArray(e.todos)&&eo(e.plansTotal)&&eo(e.todosTotal)&&(e.complete===!0||e.complete===!1)&&["ready","loading","error"].includes(e.state),ms=({send:e,post:t,nextId:r,isDisposed:o,emit:n})=>{let i=new Map;return{calls:{listKnowledge:async(l,d)=>{H(l,Re);let{plansOffset:p,todosOffset:E}=d??{};if([p,E].some((M)=>M!==void 0&&!eo(M)))throw new m("HOST_REJECTED","Knowledge offsets must be non-negative safe integers.");let x=await e({...Ze,type:"knowledge-list",id:r(),payload:{projectId:l,plansOffset:p,todosOffset:E}});if(!x||!("kind"in x)||x.kind!=="knowledge"||x.projectId!==l||!_s(x))throw new m("HOST_REJECTED","Host did not return project knowledge.");return x},onKnowledge:async(l,d)=>{H(l,Re);let p=r(),E=()=>{if(!i.delete(p)||o())return;t({...Ze,type:"knowledge-unsubscribe",id:r(),payload:{subscriptionId:p}})};i.set(p,(x)=>{if(x?.kind==="knowledge"&&x.projectId===l&&_s(x))d(x)});try{await e({...Ze,type:"knowledge-subscribe",id:r(),payload:{subscriptionId:p,projectId:l}})}catch(x){throw E(),x}return E},readKnowledgePlan:async(l,d)=>{H(l,Re),H(d,Re);let p=await e({...Ze,type:"knowledge-read-plan",id:r(),payload:{projectId:l,planId:d}});if(!p||!("id"in p)||p.id!==d||!("title"in p)||String(p.title)!==p.title||!("body"in p)||String(p.body)!==p.body)throw new m("HOST_REJECTED","Host did not return a project plan.");return{id:p.id,title:p.title,body:p.body}},openKnowledgePlan:async(l,d)=>{H(l,Re),H(d,Re),await e({...Ze,type:"knowledge-open-plan",id:r(),payload:{projectId:l,planId:d}})}},push:({payload:l})=>{let d=i.get(l.subscriptionId);if(d)n([d],l.snapshot)},dispose:()=>{for(let l of i.keys())t({...Ze,type:"knowledge-unsubscribe",id:r(),payload:{subscriptionId:l}});i.clear()}}};var $t={channel:A,v:b},hs=(e,t)=>Boolean(e&&"kind"in e&&e.kind==="workflow-runs"&&e.sessionId===t&&Array.isArray(e.runs)&&Number.isSafeInteger(e.runsTotal)&&e.runsTotal>=0&&(e.complete===!0||e.complete===!1)&&["loading","ready","error","unavailable"].includes(e.state)),Ss=({send:e,post:t,nextId:r,isDisposed:o,emit:n})=>{let i=new Map,c=(d)=>t({...$t,type:"workflow-runs-unsubscribe",id:r(),payload:{subscriptionId:d}});return{calls:{listWorkflowRuns:async(d,p)=>{H(d,st);let{runsOffset:E}=p??{};if(E!==void 0&&(!Number.isSafeInteger(E)||E<0))throw new m("HOST_REJECTED","Workflow run offset must be a non-negative safe integer.");let x=await e({...$t,type:"workflow-runs-list",id:r(),payload:{sessionId:d,runsOffset:E}});if(!hs(x,d))throw new m("HOST_REJECTED","Host did not return workflow runs for that session.");return x},onWorkflowRuns:async(d,p)=>{H(d,st);let E=r(),x=()=>{if(i.delete(E)&&!o())c(E)};i.set(E,{sessionId:d,listener:p});try{await e({...$t,type:"workflow-runs-subscribe",id:r(),payload:{subscriptionId:E,sessionId:d}})}catch(M){throw x(),M}return x},openWorkflowRun:async(d,p)=>{H(d,st),H(p,st),await e({...$t,type:"workflow-run-open",id:r(),payload:{sessionId:d,runId:p}})}},push:({payload:d})=>{let p=i.get(d.subscriptionId);if(!p||!hs(d.snapshot,p.sessionId))return;if(d.terminal===!0)i.delete(d.subscriptionId);n([p.listener],d.snapshot)},dispose:()=>{for(let d of i.keys())c(d);i.clear()}}};var Ts=(e)=>{let t=ms(e),r=Ss(e);return{calls:{...t.calls,...r.calls},push:(o)=>{if(o.type==="knowledge")t.push(o);else r.push(o)},dispose:()=>{t.dispose(),r.dispose()}}};var we=100,gs=20,As=128,bs=1024;var ba=(e)=>e==="any"||e==="me"||e==="created",Oa=(e)=>e==="all"||e==="none"||e==="urgent"||e==="high"||e==="medium"||e==="low",ro=(e,t,r)=>{let o=e.trim();if(!o||o.length>t)throw new m("HOST_REJECTED",`${r} must contain 1 to ${t} characters.`);return o},to=(e,t,r)=>e===void 0?void 0:ro(e,t,r),Ca=(e)=>{let t={},r=to(e.query,$r,"Query");if(r!==void 0)t.query=r;let o=to(e.cursor,Gt,"Cursor");if(o!==void 0)t.cursor=o;let n=to(e.state,at,"State filter");if(n!==void 0)t.state=n;if(e.people!==void 0){if(!ba(e.people))throw new m("HOST_REJECTED",`Unknown people filter: ${String(e.people)}`);t.people=e.people}if(e.priority!==void 0){if(!Oa(e.priority))throw new m("HOST_REJECTED",`Unknown priority filter: ${String(e.priority)}`);t.priority=e.priority}if(e.containerId===null)t.containerId=null;else if(e.containerId!==void 0)t.containerId=ro(e.containerId,Ht,"Container id");return t},Ra=(e)=>e==="triage"||e==="backlog"||e==="todo"||e==="in-progress"||e==="done"||e==="canceled",xa=(e)=>e==="none"||e==="urgent"||e==="high"||e==="medium"||e==="low",ya=(e)=>e==="project"||e==="board"||e==="sprint",z=(e,t)=>String(e)===e&&e.length>=1&&e.length<=t,lt=(e,t)=>String(e)===e&&e.length<=t,fe=(e,t)=>e===null||e===void 0||lt(e,t),ka=(e)=>z(e,2048)&&/^https?:\/\//i.test(e)&&URL.canParse(e),Os=(e)=>Object(e)===e&&!Array.isArray(e)&&fe(e.name,256)&&fe(e.avatarUrl,2048),va=(e)=>Object(e)===e&&!Array.isArray(e)&&(e.id===null||z(e.id,1024))&&lt(e.name,256)&&(e.category===null||Ra(e.category)),Ma=(e)=>Object(e)===e&&!Array.isArray(e)&&z(e.id,1024)&&z(e.name,256)&&fe(e.color,32),wa=(e)=>Object(e)===e&&!Array.isArray(e)&&z(e.id,1024)&&z(e.label,As)&&lt(e.value,bs),Ia=(e)=>Object(e)===e&&!Array.isArray(e)&&Number.isInteger(e.total)&&e.total>=0&&Number.isInteger(e.done)&&e.done>=0&&(e.more===!0||e.more===!1),La=(e)=>Object(e)===e&&!Array.isArray(e)&&z(e.id,1024)&&fe(e.key,64)&&z(e.name,256),Ua=(e)=>Object(e)===e&&!Array.isArray(e)&&z(e.id,1024)&&fe(e.key,64)&&z(e.name,256)&&(e.kind===void 0||ya(e.kind))&&(e.parent===void 0||e.parent===null||La(e.parent)),Vt=(e)=>Object(e)===e&&!Array.isArray(e)&&z(e.provider,256)&&z(e.id,1024)&&z(e.identifier,128)&&lt(e.title,4096)&&ka(e.url)&&(e.state===null||va(e.state))&&(e.priority===void 0||e.priority===null||xa(e.priority))&&(e.labels===void 0||Array.isArray(e.labels)&&e.labels.length<=we&&e.labels.every(Ma))&&(e.fields===void 0||Array.isArray(e.fields)&&e.fields.length<=gs&&e.fields.every(wa))&&(e.assignee===void 0||e.assignee===null||Os(e.assignee))&&(e.container===void 0||e.container===null||Ua(e.container))&&(e.progress===void 0||e.progress===null||Ia(e.progress))&&fe(e.updatedAt,64)&&(e.parent===void 0||e.parent===null||Vt(e.parent)),Na=(e)=>Object(e)===e&&!Array.isArray(e)&&z(e.id,1024)&&lt(e.body,65536)&&fe(e.createdAt,64)&&(e.author===null||Os(e.author)),Pa=(e)=>Vt(e)&&fe(e.description,262144)&&(e.comments===void 0||Array.isArray(e.comments)&&e.comments.length<=we&&e.comments.every(Na))&&(e.children===void 0||Array.isArray(e.children)&&e.children.length<=we&&e.children.every(Vt))&&(e.childrenMore===void 0||e.childrenMore===!0||e.childrenMore===!1),Ha=(e)=>{if(Object(e)!==e||Array.isArray(e))return!1;if(e.connected===!1)return!0;return e.connected===!0&&Array.isArray(e.items)&&e.items.length<=we&&e.items.every(Vt)&&fe(e.cursor,Gt)&&(e.hasMore===!0||e.hasMore===!1)},Ga=(e)=>{if(Object(e)!==e||Array.isArray(e))return!1;if(e.connected===!1)return!0;return e.connected===!0&&(e.item===null||Pa(e.item))},Da=(e)=>Object(e)===e&&!Array.isArray(e)&&z(e.name,256)&&Array.isArray(e.stateFilters)&&e.stateFilters.length<=at&&e.stateFilters.every((t)=>z(t,at))&&(e.people===!0||e.people===!1)&&(e.priority===!0||e.priority===!1),Cs=(e,t)=>{if(!e||!("op"in e)||!("result"in e)||t!==void 0&&e.op!==t)return!1;if(e.op==="list")return Ha(e.result);if(e.op==="get")return Ga(e.result);if(e.op==="filters")return Da(e.result);return!1},oo=({envelope:e,nextId:t,send:r})=>{let o=async(n)=>{let i=await r({...e,type:"tracker",id:t(),payload:n});if(!Cs(i,n.op))throw new m("HOST_REJECTED","Host did not return tracker data.");return i};return{list:async(n={})=>{let i=await o({op:"list",options:Ca(n)});if(i.op!=="list")throw new m("HOST_REJECTED","Host did not return tracker items.");return i.result},get:async(n)=>{let i=await o({op:"get",id:ro(n,Ht,"Item id")});if(i.op!=="get")throw new m("HOST_REJECTED","Host did not return the tracker item.");return i.result},filters:async()=>{let n=await o({op:"filters"});if(n.op!=="filters")throw new m("HOST_REJECTED","Host did not return tracker filters.");return n.result}}};var $a=(e)=>("key"in e)&&("metaKey"in e)&&("ctrlKey"in e),Va=(e)=>(e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==="s",Rs=()=>Promise.reject(new m("BAD_PATH",'Request path must start with "/" and stay on the declared origin.')),Xt=()=>Promise.reject(new m("BAD_PATH",`File path must be 1 to ${Lt} characters without NUL or backslash.`)),Bt=(e)=>{if(e===void 0)return;if(Object(e)!==e||Array.isArray(e)||e.scope!==void 0&&e.scope!=="instance"&&e.scope!=="device")throw new m("HOST_REJECTED",'Storage scope must be "instance" or "device".');return e.scope==="device"?"device":void 0},R=(e)=>(e.value+=1,`oc-${e.value}`),no=(e={})=>{let t=e.target??("window"in globalThis?window:null);if(!t)throw new m("HOST_UNAVAILABLE","No window. connectHost runs in a browser frame.");let r=e.acceptSource??((s)=>s===t.parent),o=e.requestTimeoutMs??Hr,n=e.trackerTimeoutMs??Vr,i=new Set,c=new Set,l=new Set,d=new Set,p=new Set,E=new Set,x=new Set,M=new Set,I=new Set,K=new Set,u=new Set,S=new Set,k=[],Oe=null,Ce=null,Ve=new Set,St=new Set,tt=null,rt=null,pr=!1,Xe=new Map,Be=new Map,Fe=new Map,ne=!1,C={value:0},h=null,pe=null,ot=!1,nt=!1,Zo=null,qo=(s)=>{if(!s)return null;return{sessionId:s.id,phase:s.busy?"started":"completed"}},W=(s)=>{t.parent.postMessage(s,"*")},Yo=()=>{if(ne||t.parent===t||S.size===0||h?.features?.lateGenerateResults!==!0)return;W({channel:A,v:b,type:"generate-late-listen"})},L=(s,a)=>{for(let T of s)try{T(a)}catch(g){console.error(g)}},Jo=(s)=>{if(!(s instanceof MessageEvent))return;if(!r(s.source))return;let a=Jr(s.data);if(!a)return;if(a.type==="workspace"){let g=Be.get(a.payload.subscriptionId);if(g)L([g],a.payload.snapshot);return}if(a.type==="shells"){let g=Fe.get(a.payload.subscriptionId);if(g)L([g],a.payload.snapshot);return}if(a.type==="knowledge"||a.type==="workflow-runs")return mr.push(a);if(a.type==="opencode-plugin-options")return hr.push(a);if(a.type==="microphone-audio"||a.type==="microphone-ended"){Er.handleMessage(a);return}if(a.type==="ready"){if(h=a.payload,pe=qo(a.payload.session),fr.onReady(a.payload.features?.pageDirtyGuard===!0),L(i,a.payload),L(c,a.payload.directory),L(l,a.payload.session),pe)L(d,pe);if(L(p,a.payload.connection),L(E,a.payload.settings),L(x,a.payload.item),a.payload.block)L(M,a.payload.block);Yo();return}if(a.type==="service-event"){L(I,a.payload);return}if(a.type==="generate-late"){if(S.size===0)k.push(a.payload);else L(S,a.payload);return}if(a.type==="directory"){if(h)h={...h,directory:a.payload.directory};L(c,a.payload.directory);return}if(a.type==="session"){if(h)h={...h,session:a.payload.session};if(!a.payload.session)pe=null;else if(pe?.sessionId!==a.payload.session.id)pe=qo(a.payload.session);L(l,a.payload.session);return}if(a.type==="session-lifecycle"){pe=a.payload,L(d,a.payload);return}if(a.type==="connection"){if(h)h={...h,connection:a.payload.connection};L(p,a.payload.connection);return}if(a.type==="settings"){if(h)h={...h,settings:a.payload.settings};L(E,a.payload.settings);return}if(a.type==="item"){if(h)h={...h,item:a.payload.item};L(x,a.payload.item);let g=s.ports[0];g?.postMessage(null),g?.close();return}if(a.type==="status-control-event"){L(K,a.payload);return}if(a.type==="popover-closed"){L(u,a.payload);return}if(a.type==="action"){let g=(U)=>{if(!ne)W({channel:A,v:b,type:"action-result",id:a.id,payload:U})},P=Ce;if(!P){g({ok:!1,error:"This extension does not handle background actions."});return}Promise.resolve().then(()=>P(a.payload)).then(()=>g({ok:!0}),(U)=>{let j=(U instanceof Error?U.message:String(U)).trim();g({ok:!1,error:(j||"Action failed.").slice(0,it)})});return}if(a.type==="file-open"){let g=a.payload;if(rt&&bn(rt,g))return;rt=g,L(Ve,a.payload);return}if(a.type==="file-saved"){L(St,a.payload.version);return}if(a.type==="file-snapshot"){let g=(j)=>{if(!ne)W({channel:A,v:b,type:"file-snapshot-result",id:a.id,payload:j})},P=(j)=>g({error:(j.trim()||"Could not read the edited file.").slice(0,it)}),U=tt;if(!U){P("This extension does not edit files.");return}Promise.resolve().then(()=>U(a.payload.purpose)).then((j)=>{if(br(j)>xt){P(`The file is over ${xt} ${"bytes"in j?"bytes":"characters"}.`);return}if(j.version.length>yt){P(`The snapshot version is over ${yt} characters.`);return}g({snapshot:"bytes"in j?{bytes:j.bytes,version:j.version}:{content:j.content,version:j.version}})},(j)=>P(j instanceof Error?j.message:String(j)));return}if(a.type==="resolve"){let g=(U)=>{W({channel:A,v:b,type:"resolve-result",id:a.id,payload:U})},P=Oe;if(!P){g({error:"This extension does not resolve commands."});return}Promise.resolve().then(()=>P(a.payload)).then((U)=>g({item:U?Me(U):null}),(U)=>{let j=(U instanceof Error?U.message:String(U)).trim();g({error:(j||"Command failed.").slice(0,it)})});return}let T=Xe.get(a.id);if(!T)return;if(clearTimeout(T.timer),Xe.delete(a.id),a.ok){T.resolve(a.payload);return}T.reject(new m(a.code,a.error))},B=(s,a=o)=>{if(ne||t.parent===t)return Promise.reject(new m("HOST_UNAVAILABLE","No host frame. This page is not in an iframe."));return new Promise((T,g)=>{let P=setTimeout(()=>{Xe.delete(s.id),g(new m("HOST_TIMEOUT","Host did not answer in time."))},a);Xe.set(s.id,{resolve:T,reject:g,timer:P}),W(s)})},F=(s)=>B(s).then(()=>{return}),N={channel:A,v:b},Tt=(s)=>{if(!ne&&t.parent!==t)W(s)},fr=jn({envelope:N,canPost:()=>!ne&&t.parent!==t,hasReady:()=>h!==null,isSupported:()=>h?.features?.pageDirtyGuard===!0,post:Tt}),Qo=()=>Tt({...N,type:"file-save"}),Er=pn({isEnabled:()=>h?.features?.microphone===!0,envelope:N,nextId:()=>R(C),send:B,postClose:()=>{if(!ne&&t.parent!==t)W({...N,type:"microphone-close",id:R(C)})}}),en=(s)=>{if(!$a(s)||!Va(s))return;s.preventDefault(),Qo()},tn=Dn(()=>h,(s)=>{sn(s,"escape").catch(()=>{return})}),gt=()=>{let s=h?.surface==="popover"?h.popover:void 0;if(!s)return;let a=ot||nt;if(Zo===a)return;Zo=a,an(s.id,a).catch(()=>{return})},At=()=>{if(h?.surface!=="popover"||ot)return;ot=!0,gt()},rn=(s)=>{if(h?.surface!=="popover"||s.relatedTarget!==null||!ot)return;ot=!1,gt()},on=()=>{if(h?.surface!=="popover"||nt)return;nt=!0,gt()},nn=()=>{if(h?.surface!=="popover"||!nt)return;nt=!1,gt()},_r=async(s,a)=>{if(s.kind!=="projects")H(s.projectId);let T=R(C);Be.set(T,a);try{await F({...N,type:"workspace-subscribe",id:R(C),payload:{subscriptionId:T,query:s}})}catch(g){if(Be.delete(T),!ne)W({...N,type:"workspace-unsubscribe",id:R(C),payload:{subscriptionId:T}});throw g}return()=>{if(!Be.delete(T)||ne)return;W({...N,type:"workspace-unsubscribe",id:R(C),payload:{subscriptionId:T}})}},Zi=async(s,a)=>{if(s.kind==="session")H(s.sessionId);if(s.kind==="project")H(s.projectId);let T=R(C);Fe.set(T,a);try{await F({...N,type:"shells-subscribe",id:R(C),payload:{subscriptionId:T,scope:s}})}catch(g){if(Fe.delete(T),!ne)W({...N,type:"shells-unsubscribe",id:R(C),payload:{subscriptionId:T}});throw g}return()=>{if(!Fe.delete(T)||ne)return;W({...N,type:"shells-unsubscribe",id:R(C),payload:{subscriptionId:T}})}},bt=async(s)=>{if("key"in s&&(s.key.length===0||s.key.length>Tr))throw new m("HOST_REJECTED","Storage key must contain 1 to 128 characters.");if(s.op==="set"&&!ze(s.value))throw new m("HOST_REJECTED","Storage values must be JSON.");if(s.op==="set"&&new TextEncoder().encode(JSON.stringify(s.value)).length>gr)throw new m("HOST_REJECTED","Storage value exceeds 64 KiB.");if(s.scope==="device"&&h?.features?.deviceStorage!==!0)throw new m("UNSUPPORTED","This host does not support device storage.");let a=await B({...N,type:"storage",id:R(C),payload:s});if(!a||!("storage"in a)||a.op!==s.op)throw new m("HOST_REJECTED","Host did not return storage data.");return a},sn=(s,a)=>h?.features?.popovers!==!0&&!(h?.surface==="popover"&&h.popover?.id===s)&&wr(h)!==s?Promise.reject(new m("UNSUPPORTED","This host does not support popovers.")):F({...N,type:"popover-close",id:R(C),payload:a?{id:s,reason:a}:{id:s}}),an=(s,a)=>h?.features?.popovers!==!0&&!(h?.surface==="popover"&&h.popover?.id===s)?Promise.reject(new m("UNSUPPORTED","This host does not support popovers.")):F({...N,type:"popover-anchor",id:R(C),payload:{id:s,active:a}}),mr=Ts({send:B,post:W,emit:L,nextId:()=>R(C),isDisposed:()=>ne}),hr=Un({send:B,emit:L,nextId:()=>R(C),refuse:(s,a)=>Promise.reject(new m(s,a)),hostSupportsOptions:()=>h?.features?.opencodePluginOptions===!0});return t.addEventListener("message",Jo),W({...N,type:"hello"}),t.addEventListener("keydown",tn,!0),t.addEventListener("pointerover",At),t.addEventListener("pointermove",At),t.addEventListener("pointerout",rn),t.addEventListener("focus",on),t.addEventListener("blur",nn),{onAction:(s)=>(Ce=s,()=>{if(Ce===s)Ce=null}),...Es(B,()=>R(C),H,(s)=>Promise.reject(new m("HOST_REJECTED",s))),onProjects:(s)=>_r({kind:"projects"},(a)=>{if(a.kind==="projects")s(a)}),onWorktrees:(s,a)=>_r({kind:"worktrees",projectId:s},(T)=>{if(T.kind==="worktrees")a(T)}),onSessions:(s,a)=>_r({kind:"sessions",projectId:s},(T)=>{if(T.kind==="sessions")a(T)}),onRunningShells:(s,a)=>Zi(s,a),...mr.calls,readShellOutput:async(s,a)=>{H(s,Ot);let T=a?.cursor;if(T!==void 0&&(!Number.isInteger(T)||T<0))throw new m("HOST_REJECTED","Shell output cursor must be a non-negative integer.");let g=a?.tailBytes;if(g!==void 0&&(!Number.isInteger(g)||g<1||g>Ct))throw new m("HOST_REJECTED",`Shell output tailBytes must be an integer between 1 and ${Ct}.`);let U=await B({...N,type:"shell-output",id:R(C),payload:{shellId:s,cursor:T,tailBytes:g}});if(!U||typeof U.output!=="string"||!Number.isFinite(U.cursor))throw new m("HOST_REJECTED","Host did not return shell output.");return U},stopShell:async(s)=>{if(H(s,Ot),(await B({...N,type:"shell-stop",id:R(C),payload:{shellId:s}}))?.stopped!==!0)throw new m("HOST_REJECTED","Host did not stop the shell.");return{stopped:!0}},openSession:async(s,a)=>{H(s),await F({...N,type:"open-session",id:R(C),payload:{sessionId:s,messageId:a?.messageId}})},storage:{get:async(s,a)=>{let T=Bt(a),g={op:"get",key:s};if(T)g.scope=T;let P=await bt(g);return P.op==="get"&&P.found?P.value:void 0},set:async(s,a,T)=>{let g=Bt(T),P={op:"set",key:s,value:a};if(g)P.scope=g;await bt(P)},delete:async(s,a)=>{let T=Bt(a),g={op:"delete",key:s};if(T)g.scope=T;await bt(g)},keys:async(s)=>{let a=Bt(s),T={op:"keys"};if(a)T.scope=a;let g=await bt(T);if(g.op!=="keys")throw new m("HOST_REJECTED","Expected storage keys.");return g.keys}},...Nn(i,()=>h),onDirectory:(s)=>{if(c.add(s),h)s(h.directory);return()=>{c.delete(s)}},onSession:(s)=>{if(l.add(s),h)s(h.session);return()=>{l.delete(s)}},onSessionLifecycle:(s)=>{if(d.add(s),pe)s(pe);return()=>{d.delete(s)}},onConnection:(s)=>{if(p.add(s),h)s(h.connection);return()=>{p.delete(s)}},onSettings:(s)=>{if(E.add(s),h)s(h.settings);return()=>{E.delete(s)}},onItem:(s)=>{if(x.add(s),h)s(h.item);return()=>{x.delete(s)}},onBlock:(s)=>{if(M.add(s),h?.block)s(h.block);return()=>{M.delete(s)}},onServiceEvent:(s)=>(I.add(s),()=>{I.delete(s)}),onStatusControl:(s)=>(K.add(s),()=>{K.delete(s)}),onPopoverClosed:(s)=>(u.add(s),()=>{u.delete(s)}),setStatusControls:(s)=>{if(h?.features?.statusControls!==!0)return Promise.reject(new m("UNSUPPORTED","This host does not support status controls."));if(!hn(s))return Promise.reject(new m("HOST_REJECTED","Status controls must have unique bounded ids and valid selected options."));return F({...N,type:"status-controls",id:R(C),payload:{controls:s}})},openPopover:(s)=>{if(h?.features?.popovers!==!0)return Promise.reject(new m("UNSUPPORTED","This host does not support popovers."));if(!Mr(s))return Promise.reject(new m("HOST_REJECTED","Popover requests need bounded geometry and JSON data."));return F({...N,type:"popover-open",id:R(C),payload:s})},closePopover:sn,setPopoverAnchorActive:an,onResolve:(s)=>(Oe=s,()=>{if(Oe===s)Oe=null}),toast:(s)=>{let a=s.message.trim();if(!a||a.length>Mt)return Promise.reject(new m("HOST_REJECTED",`Toast message must contain 1 to ${Mt} characters.`));if(s.copy&&s.copy!==!0&&(!s.copy.text.length||s.copy.text.length>wt))return Promise.reject(new m("HOST_REJECTED",`Toast copy text must contain 1 to ${wt} characters.`));return F({channel:A,v:b,type:"toast",id:R(C),payload:{...s,message:a}})},openUrl:(s)=>F({channel:A,v:b,type:"open-url",id:R(C),payload:{url:s}}),...Xn(F,()=>R(C),(s)=>Promise.reject(new m("HOST_REJECTED",s))),answerBlock:(s)=>F({channel:A,v:b,type:"block-answer",id:R(C),payload:{text:s.trim().slice(0,Ur)}}),writeClipboard:(s)=>F({channel:A,v:b,type:"clipboard-write",id:R(C),payload:{text:s}}),compose:(s)=>F({channel:A,v:b,type:"compose",id:R(C),payload:s}),attach:(s)=>F({channel:A,v:b,type:"attach",id:R(C),payload:Me(s)}),startSession:async(s)=>{if(s.projectId!==void 0)H(s.projectId);let a=s.worktree;if(a&&a!==!0)if(a.kind==="existing")H(a.directory);else{if(a.name!==void 0)H(a.name,200);if(a.baseBranch!==void 0)H(a.baseBranch,200)}let T=await B({channel:A,v:b,type:"start-session",id:R(C),payload:Xr(s)},e.requestTimeoutMs??180000);if(!Nr(T))throw new m("HOST_REJECTED","Host did not return a session.");return T},prompt:(s)=>B({channel:A,v:b,type:"prompt",id:R(C),payload:Br(s)}).then((a)=>{if(!Pr(a))throw new m("HOST_REJECTED","Host did not return a prompt result.");return a}),...ls(F,()=>R(C),(s,a)=>Promise.reject(new m(s,a)),()=>h?.features?.sessionLinks===!0),...yn(B,()=>R(C),(s,a)=>Promise.reject(new m(s,a)),()=>h?.features?.modelPicker===!0),...vn(B,()=>R(C),(s,a)=>Promise.reject(new m(s,a)),()=>h?.features?.notify===!0),...Tn(F,()=>R(C),(s,a)=>Promise.reject(new m(s,a)),()=>h?.features?.statusSummary===!0?h.statusScope:void 0),...hr.calls,close:()=>F({channel:A,v:b,type:"close",id:R(C)}),oauthStart:()=>F({channel:A,v:b,type:"oauth-start",id:R(C)}),oauthDisconnect:()=>F({channel:A,v:b,type:"oauth-disconnect",id:R(C)}),request:(s)=>(ct(s.path)?B({channel:A,v:b,type:"request",id:R(C),payload:s}):Rs()).then((a)=>{if(!Dt(a))throw new m("HOST_REJECTED","Host request result was empty.");return a}),serviceRequest:ps(B,()=>R(C),(s,a)=>Promise.reject(new m(s,a)),Rs,()=>h?.features?.serviceBytes===!0),serviceStatus:()=>B({channel:A,v:b,type:"service-status",id:R(C)}).then((s)=>{if(!Kr(s))throw new m("HOST_REJECTED","Host did not return service status.");return s}),tracker:oo({envelope:N,nextId:()=>R(C),send:(s)=>B(s,n)}),readFile:(s)=>(We(s)?B({channel:A,v:b,type:"file-read",id:R(C),payload:{path:s}}):Xt()).then((a)=>{if(!zr(a))throw new m("HOST_REJECTED","Host did not return file content.");return a}),writeFile:(s,a)=>{if(!We(s))return Xt();if(a.length>Ut)return Promise.reject(new m("FILE_TOO_LARGE",`Content is over ${Ut} characters.`));return B({channel:A,v:b,type:"file-write",id:R(C),payload:{path:s,content:a}}).then((T)=>{if(!Wr(T))throw new m("HOST_REJECTED","Host did not confirm the write.");return T})},listDir:(s)=>(We(s)?B({channel:A,v:b,type:"file-list",id:R(C),payload:{path:s}}):Xt()).then((a)=>{if(!Zr(a))throw new m("HOST_REJECTED","Host did not return directory entries.");return a}),stat:(s)=>(We(s)?B({channel:A,v:b,type:"file-stat",id:R(C),payload:{path:s}}):Xt()).then((a)=>{if(!qr(a))throw new m("HOST_REJECTED","Host did not return file status.");return a}),generate:(s)=>{let a=s.prompt.trim(),T=s.system?.trim();if(a.length===0||a.length>Nt)return Promise.reject(new m("HOST_REJECTED",`Prompt must be 1 to ${Nt} characters.`));if(T!==void 0&&(T.length===0||T.length>Pt))return Promise.reject(new m("HOST_REJECTED",`System prompt must be 1 to ${Pt} characters.`));let g=s.maxOutputTokens===void 0?void 0:Math.min(Gr,Math.max(1,Math.floor(s.maxOutputTokens)));if(g!==void 0&&!Number.isFinite(g))return Promise.reject(new m("HOST_REJECTED","maxOutputTokens must be a number."));let P={prompt:a};if(T!==void 0)P.system=T;if(g!==void 0)P.maxOutputTokens=g;return B({channel:A,v:b,type:"generate",id:R(C),payload:P},e.requestTimeoutMs??Dr).then((U)=>{if(!Yr(U))throw new m("HOST_REJECTED","Host did not return generated text.");return U})},onLateGenerateResult:(s)=>{S.add(s);for(let a of k.splice(0))L([s],a);return Yo(),()=>{S.delete(s)}},openMicrophone:Er.open,setBadge:(s)=>F({channel:A,v:b,type:"badge",id:R(C),payload:{count:Fr(s)}}),setHeight:(s)=>F({channel:A,v:b,type:"resize",id:R(C),payload:{height:jr(s)}}),onFileOpen:(s)=>{if(Ve.add(s),!pr)pr=!0,t.addEventListener("keydown",en,!0);if(rt)s(rt);return()=>{Ve.delete(s)}},onFileSnapshot:(s)=>(tt=s,()=>{if(tt===s)tt=null}),onFileSaved:(s)=>(St.add(s),()=>{St.delete(s)}),reportFileChange:(s)=>Tt({...N,type:"file-change",payload:{dirty:s.dirty,edited:s.edited}}),requestFileSave:Qo,reportFileUnsupported:()=>Tt({...N,type:"file-unsupported"}),reportPageDirty:fr.report,dispose:()=>{fr.dispose();for(let s of Be.keys())W({...N,type:"workspace-unsubscribe",id:R(C),payload:{subscriptionId:s}});Be.clear();for(let s of Fe.keys())W({...N,type:"shells-unsubscribe",id:R(C),payload:{subscriptionId:s}});if(Fe.clear(),mr.dispose(),hr.dispose(),Er.release(),ne=!0,Oe=null,Ce=null,tt=null,Ve.clear(),St.clear(),pr)t.removeEventListener("keydown",en,!0);t.removeEventListener("message",Jo),t.removeEventListener("keydown",tn,!0),t.removeEventListener("pointerover",At),t.removeEventListener("pointermove",At),t.removeEventListener("pointerout",rn),t.removeEventListener("focus",on),t.removeEventListener("blur",nn);for(let s of Xe.values())clearTimeout(s.timer),s.reject(new m("HOST_UNAVAILABLE","Host client was disposed."));Xe.clear(),i.clear(),c.clear(),l.clear(),d.clear(),p.clear(),E.clear(),x.clear(),M.clear(),I.clear(),K.clear(),u.clear(),S.clear(),k.length=0}}};var xs=["browser.open","browser.snapshot","browser.click","browser.type","browser.select","browser.scroll","browser.back","browser.forward","browser.inspect","browser.capture","browser.resize","browser.close"];var bu=new Set(xs);var ys=["none","agent","user"];var xu=new Set(ys);var Xa=[["--oc-bg","background"],["--oc-elevated","elevated"],["--oc-fg","foreground"],["--oc-muted","muted"],["--oc-subtle","subtle"],["--oc-border","border"],["--oc-hover","hover"],["--oc-selection","selection"],["--oc-focus","focus"],["--oc-primary","primary"],["--oc-muted-surface","mutedSurface"],["--oc-elevated-fg","elevatedForeground"],["--oc-active","active"],["--oc-selection-fg","selectionForeground"],["--oc-primary-fg","primaryForeground"],["--oc-primary-text","primaryText"],["--oc-success-text","successText"],["--oc-warning-text","warningText"],["--oc-error-text","errorText"],["--oc-info-text","infoText"],["--oc-success","success"],["--oc-warning","warning"],["--oc-error","error"],["--oc-info","info"],["--oc-font","font"],["--oc-mono","mono"],["--oc-radius","radius"],["--surface-background","background"],["--surface-elevated","elevated"],["--surface-foreground","foreground"],["--surface-muted-foreground","muted"],["--surface-subtle","subtle"],["--interactive-border","border"],["--interactive-hover","hover"],["--interactive-selection","selection"],["--interactive-focus-ring","focus"],["--primary","primary"],["--surface-muted","mutedSurface"],["--surface-elevated-foreground","elevatedForeground"],["--interactive-active","active"],["--interactive-selection-foreground","selectionForeground"],["--primary-foreground","primaryForeground"],["--primary-text","primaryText"],["--success-text","successText"],["--warning-text","warningText"],["--error-text","errorText"],["--info-text","infoText"],["--status-success","success"],["--status-warning","warning"],["--status-error","error"],["--status-info","info"],["--font-sans","font"],["--font-mono","mono"],["--radius","radius"]],Ba=[["--oc-syntax-keyword","--syntax-keyword","syntaxKeyword"],["--oc-syntax-string","--syntax-string","syntaxString"],["--oc-syntax-number","--syntax-number","syntaxNumber"],["--oc-syntax-function","--syntax-function","syntaxFunction"],["--oc-syntax-type","--syntax-type","syntaxType"],["--oc-syntax-comment","--syntax-comment","syntaxComment"],["--oc-syntax-variable","--syntax-variable","syntaxVariable"],["--oc-syntax-operator","--syntax-operator","syntaxOperator"]],ks=(e,t)=>{t.style.colorScheme=e.mode;for(let[r,o]of Xa)t.style.setProperty(r,e.tokens[o]);for(let[r,o,n]of Ba){let i=e.tokens[n]??"";t.style.setProperty(r,i),t.style.setProperty(o,i)}t.style.setProperty("font-family",e.tokens.font),t.style.setProperty("font-size",e.tokens.fontSize??"0.875rem"),t.style.setProperty("line-height","1.45"),t.style.setProperty("color",e.tokens.foreground)},so=(e,t)=>{if(ks(e.theme,t),t.dataset)t.dataset.ocSurface=e.surface,t.dataset.ocTheme=e.theme.mode};var Fa={"surface-background":"bg","surface-elevated":"elevated","surface-elevated-foreground":"elevated-fg","surface-foreground":"fg","surface-muted-foreground":"muted","surface-muted":"muted-surface","surface-subtle":"subtle","interactive-border":"border","interactive-hover":"hover","interactive-active":"active","interactive-selection":"selection","interactive-selection-foreground":"selection-fg","interactive-focus-ring":"focus",primary:"primary","primary-foreground":"primary-fg","primary-text":"primary-text","success-text":"success-text","warning-text":"warning-text","error-text":"error-text","info-text":"info-text","status-success":"success","status-warning":"warning","status-error":"error","status-info":"info","font-sans":"font","font-mono":"mono",radius:"radius"},G=(e,t)=>`var(--${e}, var(--oc-${Fa[e]}, ${t}))`,_e=G("surface-background","transparent"),jt=G("surface-elevated","transparent"),qe=G("surface-elevated-foreground","inherit"),se=G("surface-foreground","inherit"),V=G("surface-muted-foreground","gray"),ja=G("surface-muted","transparent"),Ie=G("interactive-border","currentColor"),Y=G("interactive-hover","transparent"),Le=G("interactive-active","transparent"),io=G("interactive-selection","transparent"),ao=G("interactive-selection-foreground","inherit"),Ee=G("primary","currentColor"),co=G("primary-text","inherit"),lo=G("error-text","inherit"),Ka=G("font-sans","inherit"),uo=G("font-mono","monospace"),Is=G("radius","9px"),po=`calc(${Is} - 2px)`,vs=`calc(${Is} - 4px)`,X=(e,t,r="transparent")=>`color-mix(in srgb, ${e} ${t}%, ${r})`,Ms=`background-image: linear-gradient(${Y}, ${Y});`,fo=(e,t="0.5px")=>`box-shadow: inset 0 0 0 ${t} ${e}, var(--oc-sdk-field-lift);`,Eo="border-color: var(--oc-sdk-edge); box-shadow: var(--oc-sdk-raised-lift);",ws="box-shadow: var(--oc-sdk-lit);",_o=`inset 0 0.5px 0 0 ${X(se,8)}, 0 1px 2px 0 rgb(0 0 0 / 0.4)`,za=`
:root {
  --oc-sdk-edge: ${X(se,16)};
  --oc-sdk-field-bg: ${jt};
  --oc-sdk-raised-bg: ${_e};
  --oc-sdk-field-lift: inset 0 1px 2px 0 rgb(0 0 0 / 0.04);
  --oc-sdk-raised-lift: 0 1px 1.5px 0 rgb(0 0 0 / 0.08);
  --oc-sdk-lit: inset 0 1px 0 0 rgb(255 255 255 / 0.2), 0 1px 1.5px 0 rgb(0 0 0 / 0.1);
  --oc-sdk-float-edge: rgb(0 0 0 / 0.14);
  --oc-sdk-float: inset 0 1px 0 0 rgb(255 255 255 / 0.7), 0 1px 2px -0.5px rgb(0 0 0 / 0.06), 0 4px 8px -2px rgb(0 0 0 / 0.08), 0 12px 20px -4px rgb(0 0 0 / 0.06);
}
:root[data-oc-theme="dark"] {
  --oc-sdk-edge: ${X(se,14)};
  --oc-sdk-field-bg: ${X(_e,50,jt)};
  --oc-sdk-raised-bg: ${jt};
  --oc-sdk-field-lift: ${_o};
  --oc-sdk-raised-lift: ${_o};
  --oc-sdk-lit: ${_o};
  --oc-sdk-float-edge: rgb(0 0 0 / 0.55);
  --oc-sdk-float: inset 0 1px 0 0 rgb(255 255 255 / 0.04), inset 0 0 0 0.5px rgb(255 255 255 / 0.08), 0 8px 16px 0 rgb(0 0 0 / 0.25), 0 4px 8px 0 rgb(0 0 0 / 0.25);
}`,Ft=(e)=>{let t=G(`status-${e}`,"currentColor");return`
.oc-sdk[data-tone="${e}"], .oc-sdk [data-tone="${e}"] { --oc-sdk-tone: ${t}; --oc-sdk-tone-text: ${G(`${e}-text`,"inherit")}; }`},f=(e)=>`calc(${e}rem / 14)`,Wa=`
.oc-sdk { box-sizing: border-box; font-size: 0.875rem; line-height: 1.45; }
.oc-sdk *, .oc-sdk *::before, .oc-sdk *::after { box-sizing: border-box; }
/* :where() keeps the reset at zero specificity so every primitive class below overrides it. */
:where(.oc-sdk) :where(button, input, textarea), :where(button.oc-sdk, input.oc-sdk, textarea.oc-sdk) { font: inherit; color: inherit; margin: 0; }
:where(.oc-sdk) :where(button), :where(button.oc-sdk) { cursor: pointer; background: none; border: 0; padding: 0; }
.oc-sdk button:disabled, button.oc-sdk:disabled, .oc-sdk[aria-disabled="true"], .oc-sdk [aria-disabled="true"] { opacity: .5; pointer-events: none; }

.oc-sdk-btn { display: inline-flex; align-items: center; justify-content: center; gap: ${f(8)}; height: ${f(32)}; padding: 0 ${f(12)}; border: 1px solid transparent; font-size: 0.875rem; font-weight: 500; line-height: 1; white-space: nowrap; }
.oc-sdk-btn[data-size="sm"] { gap: ${f(6)}; height: ${f(28)}; padding: 0 ${f(10)}; font-size: 0.8125rem; }
.oc-sdk-btn[data-size="xs"] { gap: ${f(4)}; height: ${f(24)}; padding: 0 ${f(8)}; font-size: 0.75rem; }
.oc-sdk-btn[data-loading="true"] { opacity: .5; pointer-events: none; }
.oc-sdk-btn > .oc-sdk-spinner-ring { width: ${f(14)}; height: ${f(14)}; }

.oc-sdk-field { display: flex; flex-direction: column; gap: ${f(4)}; min-width: 0; }
.oc-sdk-field-label { font-size: 0.8125rem; font-weight: 500; }
.oc-sdk-field-note { font-size: 0.75rem; }
.oc-sdk-input { display: block; width: 100%; min-width: 0; height: ${f(32)}; padding: 0 ${f(10)}; border: 0; font-size: 0.875rem; line-height: 1.45; appearance: none; }
textarea.oc-sdk-input { height: auto; padding: ${f(8)} ${f(10)}; resize: vertical; }

.oc-sdk-search { position: relative; min-width: 0; }
.oc-sdk-search .oc-sdk-input { padding-left: ${f(34)}; padding-right: ${f(34)}; }
.oc-sdk-search-icon { position: absolute; left: ${f(11)}; top: 50%; transform: translateY(-50%); pointer-events: none; }
.oc-sdk-search-clear { position: absolute; right: ${f(6)}; top: 50%; transform: translateY(-50%); display: none; align-items: center; justify-content: center; width: ${f(24)}; height: ${f(24)}; }
.oc-sdk-search[data-active="true"] .oc-sdk-search-clear { display: inline-flex; }

.oc-sdk-select { position: relative; display: flex; flex-direction: column; gap: ${f(4)}; min-width: 0; }
.oc-sdk-trigger { display: inline-flex; align-items: center; gap: ${f(6)}; align-self: flex-start; width: auto; max-width: 100%; min-width: 0; height: ${f(28)}; padding: 0 ${f(10)}; border: 1px solid transparent; font-size: 0.8125rem; text-align: left; }
.oc-sdk-trigger-value { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-sdk-trigger-chevron { flex: 0 0 auto; }
.oc-sdk-popup { position: fixed; z-index: 50; display: flex; flex-direction: column; gap: ${f(2)}; min-width: ${f(160)}; max-width: calc(100vw - ${f(16)}); max-height: min(${f(320)}, calc(100vh - ${f(16)})); overflow: auto; padding: ${f(4)}; border: 1px solid transparent; }
.oc-sdk-popup-search { flex: 0 0 auto; padding: ${f(2)} ${f(2)} ${f(4)}; }
.oc-sdk-popup-search .oc-sdk-input { height: ${f(28)}; font-size: 0.8125rem; }
.oc-sdk-option { display: flex; align-items: center; gap: ${f(8)}; width: 100%; padding: ${f(6)} ${f(8)}; font-size: 0.8125rem; text-align: left; }
.oc-sdk-option-label { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-sdk-option-hint { flex: 0 0 auto; font-size: 0.75rem; }
.oc-sdk-option-check { flex: 0 0 auto; display: inline-flex; width: ${f(14)}; visibility: hidden; }
.oc-sdk-option[aria-selected="true"] > .oc-sdk-option-check { visibility: visible; }
.oc-sdk-popup-empty { padding: ${f(8)}; font-size: 0.8125rem; }

.oc-sdk-check { display: inline-flex; align-items: flex-start; gap: ${f(8)}; width: 100%; text-align: left; }
.oc-sdk-check-box { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: ${f(14)}; height: ${f(14)}; margin-top: ${f(3)}; border: 1px solid transparent; }
.oc-sdk-check-box > svg { display: none; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-box > svg { display: block; }
.oc-sdk-check-thumb { flex: 0 0 auto; position: relative; width: ${f(36)}; height: ${f(20)}; --oc-sdk-thumb-travel: ${f(16)}; }
.oc-sdk-check-thumb::after { content: ""; position: absolute; top: ${f(2)}; left: ${f(2)}; width: ${f(16)}; height: ${f(16)}; }
.oc-sdk-check-text { display: flex; flex-direction: column; min-width: 0; }
.oc-sdk-check-label { font-size: 0.875rem; }
.oc-sdk-check-desc { font-size: 0.75rem; }

.oc-sdk-tabs { display: inline-flex; gap: ${f(2)}; padding: ${f(2)}; max-width: 100%; overflow: auto; }
.oc-sdk-tab { display: inline-flex; align-items: center; gap: ${f(6)}; height: ${f(28)}; padding: 0 ${f(10)}; border: 1px solid transparent; font-size: 0.8125rem; font-weight: 500; white-space: nowrap; }
.oc-sdk-tab-count { font-size: 0.75rem; font-variant-numeric: tabular-nums; }

.oc-sdk-badge { display: inline-flex; align-items: center; padding: ${f(1)} ${f(6)}; font-size: ${f(11)}; font-weight: 500; line-height: ${f(16)}; white-space: nowrap; }

.oc-sdk-list { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.oc-sdk-row { display: flex; align-items: center; gap: ${f(8)}; width: 100%; padding: ${f(6)} ${f(8)}; text-align: left; }
.oc-sdk-row-lead { flex: 0 0 auto; width: ${f(64)}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; }
.oc-sdk-row-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
.oc-sdk-row-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.oc-sdk-row-sub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; }
.oc-sdk-row-meta { flex: 0 0 auto; font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.oc-sdk-list-empty { padding: ${f(16)} ${f(8)}; text-align: center; font-size: 0.8125rem; }

.oc-sdk-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${f(4)}; padding: ${f(40)} ${f(16)}; text-align: center; }
.oc-sdk-empty-title { margin: 0; font-size: 0.8125rem; font-weight: 600; }
.oc-sdk-empty-body { margin: 0; max-width: 32rem; font-size: 0.8125rem; }
.oc-sdk-empty-action { margin-top: ${f(12)}; }

@keyframes oc-sdk-spin { to { transform: rotate(360deg); } }
.oc-sdk-spinner { display: inline-flex; align-items: center; gap: ${f(8)}; font-size: 0.8125rem; }
.oc-sdk-spinner-ring { width: ${f(16)}; height: ${f(16)}; border: 2px solid transparent; animation: oc-sdk-spin .8s linear infinite; }
.oc-sdk-spinner[data-size="sm"] .oc-sdk-spinner-ring { width: ${f(12)}; height: ${f(12)}; }

.oc-sdk-banner { display: flex; align-items: flex-start; gap: ${f(12)}; padding: ${f(8)} ${f(12)}; border: 1px solid transparent; }
.oc-sdk-banner-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: ${f(2)}; }
.oc-sdk-banner-title { font-size: 0.8125rem; font-weight: 500; }
.oc-sdk-banner-body { font-size: 0.8125rem; }
.oc-sdk-banner-action { flex: 0 0 auto; }

.oc-sdk-separator { display: flex; align-items: center; gap: ${f(8)}; width: 100%; margin: ${f(8)} 0; font-size: 0.75rem; }
.oc-sdk-separator::before, .oc-sdk-separator::after { content: ""; flex: 1 1 auto; height: 1px; }
.oc-sdk-separator[data-labeled="false"]::after { display: none; }
.oc-sdk-popup > .oc-sdk-separator { margin: ${f(4)} 0; }

.oc-sdk-progress { display: flex; flex-direction: column; gap: ${f(4)}; min-width: 0; }
.oc-sdk-progress-label { display: flex; justify-content: space-between; font-size: 0.75rem; font-variant-numeric: tabular-nums; }
.oc-sdk-progress-track { height: ${f(6)}; overflow: hidden; }
.oc-sdk-progress-fill { height: 100%; transform-origin: left; transition: transform 200ms ease-out; }
.oc-sdk-progress-value { display: inline-flex; align-items: center; gap: ${f(2)}; }
.oc-sdk-progress[data-done="true"] .oc-sdk-progress-value { font-weight: 600; }

.oc-sdk-menu { position: relative; display: inline-flex; }

.oc-sdk-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.oc-sdk-text img { display: block; max-width: 100%; margin: ${f(8)} 0; }

/* Under a finger the controls reach the app's touch sizes: rows and options 44px like its sheets, every other
   control at least 36px. Inputs keep 16px text, below which iOS zooms the page on focus. */
@media (pointer: coarse) {
  .oc-sdk-btn, .oc-sdk-input { height: ${f(40)}; }
  .oc-sdk-btn[data-size="sm"], .oc-sdk-btn[data-size="xs"], .oc-sdk-trigger, .oc-sdk-tab, .oc-sdk-popup-search .oc-sdk-input { height: ${f(36)}; }
  .oc-sdk-input, .oc-sdk-popup-search .oc-sdk-input { font-size: max(16px, 0.875rem); }
  .oc-sdk-search-clear { width: ${f(36)}; height: ${f(36)}; right: 0; }
  .oc-sdk-row, .oc-sdk-option { min-height: ${f(44)}; }
  .oc-sdk-check { min-height: ${f(36)}; padding: ${f(8)} 0; }
}
`,Ls=`${za}
.oc-sdk { color: ${se}; font-family: ${Ka}; }
.oc-sdk :focus-visible, .oc-sdk:focus-visible { outline: none; }
.oc-sdk :where(button, a[href], [role="button"], [role="tab"], [role="option"]):focus-visible, button.oc-sdk:focus-visible { ${Ms} }
.oc-sdk-mono { font-family: ${uo}; }
.oc-sdk-muted { color: ${V}; }
${Ft("success")}${Ft("warning")}${Ft("error")}${Ft("info")}
.oc-sdk[data-tone="primary"], .oc-sdk [data-tone="primary"] { --oc-sdk-tone: ${Ee}; --oc-sdk-tone-text: ${co}; }

.oc-sdk-btn { border-radius: ${po}; transition: background 150ms ease-out, color 150ms ease-out; }
.oc-sdk-btn[data-size="xs"] { border-radius: ${vs}; }
.oc-sdk-btn[data-variant="default"] { color: ${co}; background: ${X(Ee,10,_e)}; border-color: ${X(Ee,12)}; ${ws} }
.oc-sdk-btn[data-variant="default"]:hover { background: ${X(Ee,16,_e)}; }
.oc-sdk-btn[data-variant="default"]:active { background: ${X(Ee,22,_e)}; box-shadow: none; }
.oc-sdk-btn[data-variant="secondary"] { background: ${ja}; color: var(--oc-fg); }
.oc-sdk-btn[data-variant="secondary"]:hover { background-image: linear-gradient(${Y}, ${Y}); }
.oc-sdk-btn[data-variant="secondary"]:active { background-image: linear-gradient(${Le}, ${Le}); }
.oc-sdk-btn[data-variant="outline"] { background: var(--oc-sdk-raised-bg); color: ${qe}; ${Eo} }
.oc-sdk-btn[data-variant="outline"]:hover { background-image: linear-gradient(${Y}, ${Y}); }
.oc-sdk-btn[data-variant="outline"]:active { background-image: linear-gradient(${Le}, ${Le}); box-shadow: none; }
.oc-sdk-btn[data-variant="ghost"] { background: transparent; }
.oc-sdk-btn[data-variant="ghost"]:hover { background: ${Y}; }
.oc-sdk-btn[data-variant="ghost"]:active { background: ${Le}; }
.oc-sdk-btn[data-variant="destructive"] { --oc-sdk-tone: ${G("status-error","red")}; color: ${lo}; background: ${X("var(--oc-sdk-tone)",7,_e)}; border-color: ${X("var(--oc-sdk-tone)",12)}; ${ws} }
.oc-sdk-btn[data-variant="destructive"]:hover { background: ${X("var(--oc-sdk-tone)",9,_e)}; }
.oc-sdk-btn[data-variant="destructive"]:active { background: ${X("var(--oc-sdk-tone)",11,_e)}; box-shadow: none; }

.oc-sdk-field-note { color: ${V}; }
.oc-sdk-field[data-invalid="true"] .oc-sdk-field-note { color: ${lo}; }
.oc-sdk-input { border-radius: ${po}; background: var(--oc-sdk-field-bg); color: ${qe}; ${fo("var(--oc-sdk-edge)")} transition: background 150ms ease-out; }
.oc-sdk-input::placeholder { color: ${V}; }
.oc-sdk-input:hover:not(:focus) { background-image: linear-gradient(${Y}, ${Y}); }
.oc-sdk-input:focus, .oc-sdk-input:focus-visible { ${fo(X(se,26),"1px")} }
.oc-sdk-field[data-invalid="true"] .oc-sdk-input, .oc-sdk-field[data-invalid="true"] .oc-sdk-input:focus { ${fo(G("status-error","red"),"1px")} }
.oc-sdk-input[data-mono="true"] { font-family: ${uo}; }

.oc-sdk-search-icon { color: ${V}; }
.oc-sdk-search[data-active="true"] .oc-sdk-search-icon { color: ${Ee}; }
.oc-sdk-search-clear { border-radius: ${vs}; color: ${V}; }
.oc-sdk-search-clear:hover { background: ${Y}; color: ${se}; }

.oc-sdk-trigger { border-radius: ${po}; background: var(--oc-sdk-raised-bg); color: ${qe}; ${Eo} transition: background 150ms ease-out; }
.oc-sdk-trigger:hover { background-image: linear-gradient(${Y}, ${Y}); }
.oc-sdk-trigger[aria-expanded="true"] { background-image: linear-gradient(${Le}, ${Le}); }
.oc-sdk-trigger-value[data-empty="true"] { color: ${V}; }
.oc-sdk-trigger-chevron { color: ${V}; }
/* The app's floating level: the glass edge (a hairline ring and a lit top line, dark outside and light inside in dark themes) over soft shadows. The outer ring is the border, over the page like the app's. */
.oc-sdk-popup { --surface-foreground: ${qe}; border-color: var(--oc-sdk-float-edge); border-radius: 12px; background: ${jt}; background-clip: padding-box; color: ${qe}; box-shadow: var(--oc-sdk-float); }
.oc-sdk-option { border-radius: 8px; }
.oc-sdk-option[data-active="true"] { background: ${Y}; }
/* A selected option shows a check mark in the text colour, like the app's own pickers. Options without the mark come
   from bundles built before it existed and keep the selection fill as their only sign of the choice. */
.oc-sdk-option[aria-selected="true"]:not([data-mark]) { background: ${io}; color: ${ao}; }
.oc-sdk-option-check { color: ${se}; }
.oc-sdk-option[data-destructive="true"] { color: ${lo}; }
.oc-sdk-option[data-destructive="true"][data-active="true"] { background: ${X(G("status-error","red"),10)}; }
.oc-sdk-option-hint { color: ${V}; }
.oc-sdk-popup-empty { color: ${V}; }

/* Checked stays neutral: the mark carries the state, and the primary colour stays with primary actions. */
.oc-sdk-check-box { border-color: ${Ie}; border-radius: 4px; color: ${se}; transition: border-color 150ms ease-out; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-box { border-color: ${X(se,60,Ie)}; }
.oc-sdk-check-thumb { border-radius: 9999px; background: ${Ie}; transition: background 150ms ease-out; }
.oc-sdk-check-thumb::after { border-radius: 9999px; background: ${_e}; transition: transform 150ms ease-out; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-thumb { background: ${Ee}; }
.oc-sdk-check[aria-checked="true"] .oc-sdk-check-thumb::after { transform: translateX(var(--oc-sdk-thumb-travel, 16px)); }
.oc-sdk-check:focus-visible { box-shadow: none; }
.oc-sdk-check:focus-visible .oc-sdk-check-box, .oc-sdk-check:focus-visible .oc-sdk-check-thumb { ${Ms} }
.oc-sdk-check-desc { color: ${V}; }

.oc-sdk-tabs { border-radius: 10px; }
.oc-sdk-tabs[data-track="true"] { background: ${X(se,4)}; box-shadow: inset 0 1px 2px 0 rgb(0 0 0 / 0.16); }
.oc-sdk-tab { border-radius: 8px; color: ${V}; transition: color 150ms ease-out, background 150ms ease-out; }
.oc-sdk-tab:hover { color: ${se}; }
.oc-sdk-tab[aria-selected="true"] { color: ${ao}; background: ${io}; border-color: ${Ie}; }
.oc-sdk-tabs[data-track="true"] .oc-sdk-tab[aria-selected="true"] { color: ${qe}; background: var(--oc-sdk-raised-bg); ${Eo} }
.oc-sdk-tab-count { color: ${V}; }

/* The app's neutral badge: a step of the text colour, the same in every theme. */
.oc-sdk-badge { border-radius: 9999px; background: ${X(se,6)}; color: ${V}; }
.oc-sdk-badge[data-tone] { color: var(--oc-sdk-tone-text, var(--oc-sdk-tone)); background: ${X("var(--oc-sdk-tone)",15)}; }

.oc-sdk-row { border-radius: 6px; transition: background 120ms ease-out; }
.oc-sdk-row:hover, .oc-sdk-row[data-active="true"] { background: ${Y}; }
.oc-sdk-row[aria-selected="true"] { background: ${io}; color: ${ao}; }
.oc-sdk-row-lead { font-family: ${uo}; color: ${V}; }
.oc-sdk-row-sub { color: ${V}; }
.oc-sdk-row-meta { color: ${V}; }
.oc-sdk-row[aria-selected="true"] .oc-sdk-row-lead, .oc-sdk-row[aria-selected="true"] .oc-sdk-row-sub, .oc-sdk-row[aria-selected="true"] .oc-sdk-row-meta { color: inherit; opacity: .75; }
.oc-sdk-list-empty { color: ${V}; }

.oc-sdk-empty-body { color: ${V}; }

.oc-sdk-spinner { color: ${V}; }
.oc-sdk-spinner-ring { border-color: ${Ie}; border-top-color: ${Ee}; border-radius: 9999px; }

/* Set apart by its tint alone, like the app's banners. */
.oc-sdk-banner { border-color: transparent; border-radius: 8px; background: ${X("var(--oc-sdk-tone)",10)}; }
.oc-sdk-banner-title { color: var(--oc-sdk-tone-text, var(--oc-sdk-tone)); }
.oc-sdk-banner-body { color: ${V}; }

.oc-sdk-separator { color: ${V}; }
.oc-sdk-separator::before, .oc-sdk-separator::after { background: ${X(Ie,40)}; }

.oc-sdk-progress-label { color: ${V}; }
/* The app's progress: a groove a step of the text colour, green once done. Older bundles mark done only through aria-valuenow. */
.oc-sdk-progress-track { border-radius: 9999px; background: ${X(se,6)}; }
.oc-sdk-progress-fill { border-radius: 9999px; background: var(--oc-sdk-tone, ${Ee}); }
.oc-sdk-progress-track[aria-valuenow="100"] > .oc-sdk-progress-fill:not([data-tone]) { background: ${G("status-success","currentColor")}; }
.oc-sdk-progress[data-done="true"] .oc-sdk-progress-value { color: ${G("success-text","inherit")}; }

.oc-sdk-text a { color: ${co}; text-decoration: underline; text-underline-offset: 2px; }
.oc-sdk-text img { border-radius: 8px; border: 1px solid ${X(Ie,60)}; }
`,Z=`
${Sr}
${Wa}
${Ls}`;var Us=`/* Control Tower kit styles. Colours come from the host theme (applyHostReady) with fallbacks. */

:root {
  --ct-bg: var(--oc-bg, #141210);
  --ct-panel: var(--oc-elevated, #1b1917);
  --ct-card: var(--oc-muted-surface, #23201d);
  --ct-card2: var(--oc-hover, #2a2622);
  --ct-border: var(--oc-border, #322d28);
  --ct-fg: var(--oc-fg, #ece7e1);
  --ct-muted: var(--oc-muted, #9a938b);
  --ct-accent: var(--oc-primary, #d9825b);
  --ct-accent-fg: var(--oc-primary-fg, #1a0f0a);
  --ct-warn: var(--oc-warning-text, #e5b54a);
  --ct-err: var(--oc-error-text, #e5675f);
  --ct-info: var(--oc-info-text, #6ea8fe);
  --ct-ok: var(--oc-success-text, #6cc28a);
  --ct-radius: var(--oc-radius, 0.714286rem);
  --ct-font: var(--oc-font, -apple-system, BlinkMacSystemFont, 'Inter', system-ui, sans-serif);
  --ct-mono: var(--oc-mono, ui-monospace, Menlo, monospace);
}

/* Always keep the scrollbar's width. scrollbar-gutter does not reserve space for the styled
   scrollbars the host injects, so without this the board widens when its content fits. */
html {
  overflow-y: scroll;
  scrollbar-gutter: stable;
}
html,
body {
  margin: 0;
  padding: 0;
  background: var(--ct-bg);
  color: var(--ct-fg);
  font-family: var(--ct-font);
  font-size: 0.928571rem;
  line-height: 1.4;
}
* {
  box-sizing: border-box;
}
button {
  font: inherit;
  color: inherit;
}
input,
textarea {
  font: inherit;
  color: inherit;
}
.ct-app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.ct-i {
  width: 1.071429rem;
  height: 1.071429rem;
  flex: none;
  vertical-align: -0.142857rem;
}
.ct-spin {
  animation: ct-spin 1s linear infinite;
}
@keyframes ct-spin {
  to {
    transform: rotate(360deg);
  }
}
.ct-hidden {
  display: none !important;
}
.ct-muted {
  color: var(--ct-muted);
}
.ct-tone-warning {
  color: var(--ct-warn);
}
.ct-tone-error {
  color: var(--ct-err);
}
.ct-tone-info {
  color: var(--ct-info);
}
.ct-tone-accent {
  color: var(--ct-accent);
}
.ct-tone-muted {
  color: var(--ct-muted);
}
.ct-tone-success {
  color: var(--ct-ok);
}
.ct-tone-neutral {
  color: var(--ct-muted);
}
.ct-t-warning {
  color: var(--ct-warn);
}
.ct-t-error {
  color: var(--ct-err);
}
.ct-t-info {
  color: var(--ct-info);
}
.ct-t-accent {
  color: var(--ct-accent);
}
.ct-t-muted {
  color: var(--ct-muted);
}
.ct-t-success {
  color: var(--ct-ok);
}
.ct-t-neutral {
  color: var(--ct-muted);
}

/* ---- top bar ---- */
.ct-top {
  display: flex;
  align-items: center;
  gap: 0.571429rem;
  padding: 0.714286rem 1rem;
  border-bottom: 0.071429rem solid var(--ct-border);
  flex-wrap: wrap;
}
.ct-brand {
  display: flex;
  align-items: center;
  gap: 0.428571rem;
  font-weight: 600;
  font-size: 1.071429rem;
  margin: 0;
}
.ct-seg {
  display: inline-flex;
  background: var(--ct-panel);
  border: 0.071429rem solid var(--ct-border);
  border-radius: 0.571429rem;
  padding: 0.142857rem;
}
.ct-seg button {
  all: unset;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.285714rem;
  padding: 0.214286rem 0.714286rem;
  border-radius: 0.428571rem;
  color: var(--ct-muted);
  font-size: 0.857143rem;
}
.ct-seg button .ct-i {
  width: 0.928571rem;
  height: 0.928571rem;
}
.ct-seg button[aria-pressed='true'] {
  background: var(--ct-card2);
  color: var(--ct-fg);
}
.ct-sp {
  flex: 1;
}
.ct-live {
  color: var(--ct-muted);
  font-size: 0.821429rem;
  display: inline-flex;
  gap: 0.357143rem;
  align-items: center;
}
.ct-live::before {
  content: '';
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: var(--ct-ok);
}
.ct-bar {
  display: flex;
  gap: 0.571429rem;
  padding: 0.571429rem 1rem;
  align-items: center;
  flex-wrap: wrap;
}
.ct-input {
  background: var(--ct-bg);
  border: 0.071429rem solid var(--ct-border);
  border-radius: 0.571429rem;
  padding: 0.428571rem 0.642857rem;
  font-size: 0.928571rem;
  outline: none;
  min-width: 0;
}
.ct-input:focus {
  border-color: var(--ct-accent);
}
.ct-search {
  flex: 1;
  min-width: 10rem;
}
.ct-sel {
  background: var(--ct-bg);
  border: 0.071429rem solid var(--ct-border);
  border-radius: 0.571429rem;
  padding: 0.357143rem 0.571429rem;
  font-size: 0.857143rem;
}
.ct-lbl {
  display: inline-flex;
  align-items: center;
  gap: 0.428571rem;
  color: var(--ct-muted);
  font-size: 0.857143rem;
  cursor: pointer;
}
.ct-btn {
  all: unset;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.357143rem;
  padding: 0.357143rem 0.785714rem;
  border-radius: 0.571429rem;
  background: var(--ct-card2);
  border: 0.071429rem solid var(--ct-border);
  font-size: 0.892857rem;
  white-space: nowrap;
  box-sizing: border-box;
}
.ct-btn:hover {
  border-color: var(--ct-muted);
}
.ct-btn[disabled] {
  opacity: 0.45;
  pointer-events: none;
}
.ct-primary {
  background: var(--ct-accent);
  border-color: var(--ct-accent);
  color: var(--ct-accent-fg);
  font-weight: 600;
}
.ct-ghost {
  background: transparent;
}
.ct-danger {
  color: var(--ct-err);
}
.ct-btn-sm {
  padding: 0.214286rem 0.571429rem;
  font-size: 0.821429rem;
  border-radius: 0.5rem;
}
.ct-iconbtn {
  padding: 0.214286rem 0.357143rem;
  color: var(--ct-muted);
}
.ct-iconbtn:hover {
  color: var(--ct-fg);
}
.ct-iconbtn .ct-i {
  width: 0.928571rem;
  height: 0.928571rem;
}
.ct-btn.ct-iconbtn.ct-danger {
  background: color-mix(in srgb, var(--ct-err) 14%, transparent);
  border-color: var(--ct-border);
  color: var(--ct-err);
}
.ct-btn.ct-iconbtn.ct-danger:hover {
  background: color-mix(in srgb, var(--ct-err) 22%, transparent);
  border-color: var(--ct-err);
}
.ct-btn.ct-iconbtn.ct-positive {
  background: color-mix(in srgb, var(--ct-ok) 14%, transparent);
  border-color: var(--ct-border);
  color: var(--ct-ok);
}
.ct-btn.ct-iconbtn.ct-positive:hover {
  background: color-mix(in srgb, var(--ct-ok) 22%, transparent);
  border-color: var(--ct-ok);
}
.ct-btn.ct-iconbtn.ct-danger.ct-armed {
  background: var(--ct-err);
  border-color: var(--ct-err);
  color: #fff;
  box-shadow: 0 0 0 0.16rem color-mix(in srgb, var(--ct-err) 28%, transparent);
}
.ct-btn.ct-iconbtn.ct-positive.ct-armed {
  background: var(--ct-ok);
  border-color: var(--ct-ok);
  color: #fff;
  box-shadow: 0 0 0 0.16rem color-mix(in srgb, var(--ct-ok) 28%, transparent);
}
.ct-btn.ct-iconbtn.ct-busy {
  background: color-mix(in srgb, var(--ct-err) 14%, transparent);
  border-color: color-mix(in srgb, var(--ct-err) 55%, var(--ct-border));
  color: var(--ct-err);
  opacity: 1;
  cursor: progress;
}

/* ---- board ---- */
.ct-cols {
  display: grid;
  grid-template-columns: repeat(5, minmax(11.428571rem, 1fr));
  gap: 0.571429rem;
  padding: 0.142857rem 1rem 1.142857rem;
  overflow-x: auto;
  flex: 1;
}
.ct-col {
  min-width: 0;
}
.ct-col-title {
  font-size: 0.785714rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ct-muted);
  margin: 0.285714rem 0.142857rem 0.571429rem;
  display: flex;
  gap: 0.428571rem;
  align-items: center;
  font-weight: 600;
}
.ct-col-ico {
  display: inline-flex;
}
.ct-col-count {
  margin-left: auto;
  font-weight: 500;
}
/* In a column header, the count follows the title: "Working • 1". */
.ct-col-title .ct-col-count {
  margin-left: 0;
}
.ct-col-title .ct-col-count::before {
  content: '•';
  margin-right: 0.428571rem;
  opacity: 0.7;
}
.ct-col-body {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.ct-col-foot {
  color: var(--ct-muted);
  font-size: 0.821429rem;
  margin-top: 0.428571rem;
}
.ct-empty-col {
  color: var(--ct-muted);
  font-size: 0.857143rem;
  padding: 0.571429rem 0.142857rem;
}

.ct-list {
  padding: 0 1rem 1.142857rem;
  display: flex;
  flex-direction: column;
  gap: 0.571429rem;
}
.ct-list-sec .ct-col-title {
  margin: 1rem 0.142857rem 0.428571rem;
}
.ct-list-sec .ct-card {
  margin-bottom: 0.428571rem;
}

/* ---- card ---- */
.ct-card {
  position: relative;
  background: var(--ct-card);
  border: 0.071429rem solid var(--ct-border);
  border-radius: var(--ct-radius);
  padding: 0.571429rem 0.642857rem;
  cursor: pointer;
  outline: none;
}
.ct-card:hover {
  border-color: var(--ct-accent);
}
.ct-card:focus-visible {
  box-shadow: 0 0 0 0.142857rem var(--ct-accent);
}
.ct-card.ct-selected {
  border-color: var(--ct-accent);
}
.ct-card.ct-snoozed {
  opacity: 0.6;
}
.ct-card-top {
  display: flex;
  gap: 0.428571rem;
  align-items: flex-start;
}
.ct-card-ico {
  flex: none;
  display: inline-flex;
  padding-top: 0.071429rem;
}
.ct-card-title {
  font-size: 0.892857rem;
  font-weight: 600;
  line-height: 1.35;
  min-height: 1.35em;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}
.ct-card-zz {
  flex: none;
  display: inline-flex;
  color: var(--ct-muted);
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}
.ct-zzbtn {
  opacity: 0;
  border-radius: 0.357143rem;
  padding: 0.071429rem 0.142857rem;
}
.ct-card:hover .ct-zzbtn,
.ct-card:focus-within .ct-zzbtn {
  opacity: 1;
}
.ct-zzbtn:hover {
  background: var(--ct-card2);
  color: var(--ct-fg);
}
.ct-archivebtn.ct-delete-armed,
.ct-archivebtn.ct-delete-armed:hover {
  color: var(--ct-err);
}
.ct-card-meta {
  color: var(--ct-muted);
  font-size: 0.785714rem;
  margin: 0.214286rem 0 0;
  display: flex;
  align-items: center;
  gap: 0.285714rem;
  min-width: 0;
}
.ct-card-meta-ico {
  display: inline-flex;
  flex: none;
  color: var(--ct-warn);
}
.ct-card-meta-ico .ct-i {
  width: 0.857143rem;
  height: 0.857143rem;
}
.ct-card-meta-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}
.ct-card-reason {
  font-size: 0.821429rem;
  line-height: 1.4;
  min-height: 1.4em;
  margin: 0.357143rem 0 0;
  overflow-wrap: anywhere;
}
.ct-reason-warning {
  color: var(--ct-warn);
}
.ct-reason-error {
  color: var(--ct-err);
}
.ct-reason-muted,
.ct-reason-default {
  color: var(--ct-muted);
}
.ct-ctx {
  display: flex;
  align-items: center;
  gap: 0.428571rem;
  margin: 0.357143rem 0 0;
  font-size: 0.75rem;
  color: var(--ct-muted);
}
.ct-ctx i {
  flex: 1;
  height: 0.214286rem;
  background: var(--ct-card2);
  border-radius: 0.142857rem;
  overflow: hidden;
}
.ct-ctx i b {
  display: block;
  height: 100%;
  background: var(--ct-info);
}
.ct-warn {
  display: flex;
  gap: 0.357143rem;
  align-items: flex-start;
  margin: 0.428571rem 0 0;
  color: var(--ct-warn);
  font-size: 0.785714rem;
}
.ct-kids {
  margin: 0.428571rem 0 0;
  border-left: 0.142857rem solid var(--ct-border);
  padding-left: 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.142857rem;
}
.ct-kid {
  all: unset;
  cursor: pointer;
  display: flex;
  gap: 0.357143rem;
  align-items: center;
  font-size: 0.785714rem;
  padding: 0.142857rem 0;
  color: var(--ct-muted);
  min-height: 1.714286rem;
}
.ct-kid:hover {
  color: var(--ct-fg);
}
.ct-kid-label {
  font-weight: 600;
}
.ct-kid-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ct-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.285714rem;
  margin: 0.428571rem 0 0;
}
.ct-chip {
  all: unset;
  cursor: pointer;
  font-size: 0.75rem;
  padding: 0.071429rem 0.428571rem;
  border-radius: 71.357143rem;
  background: var(--ct-card2);
  border: 0.071429rem solid var(--ct-border);
  color: var(--ct-muted);
  display: inline-flex;
  gap: 0.214286rem;
  align-items: center;
}
.ct-chip .ct-i {
  width: 0.785714rem;
  height: 0.785714rem;
}
button.ct-chip:hover {
  color: var(--ct-fg);
  border-color: var(--ct-muted);
}
.ct-card-actions {
  display: flex;
  align-items: center;
  gap: 0.357143rem;
  margin: 0.5rem 0 0;
  flex-wrap: wrap;
}
.ct-card-chips {
  display: inline-flex;
  align-items: center;
  gap: 0.285714rem;
  margin-left: auto;
}
.ct-card-chips .ct-chip {
  height: 1.5rem;
  padding: 0 0.571429rem;
  box-sizing: border-box;
  border-radius: 0.5rem;
  font-size: 0.785714rem;
}
.ct-card-has-ico .ct-card-meta,
.ct-card-has-ico .ct-card-reason,
.ct-card-has-ico .ct-ctx,
.ct-card-has-ico .ct-warn,
.ct-card-has-ico .ct-kids,
.ct-card-has-ico .ct-chips,
.ct-card-has-ico .ct-card-actions {
  margin-left: 1.5rem;
}

/* ---- next up + phone ---- */
.ct-nextup {
  padding: 0 0.714286rem 0.857143rem;
}
.ct-next-sec .ct-col-title {
  margin: 0.857143rem 0.285714rem 0.428571rem;
}
.ct-next-sec .ct-card {
  margin-bottom: 0.428571rem;
}
.ct-next-sec + .ct-next-sec {
  margin-top: 0.857143rem;
  padding-top: 0.714286rem;
  border-top: 0.071429rem solid var(--ct-border);
}
.ct-next-sec + .ct-next-sec .ct-col-title {
  margin-top: 0;
}
.ct-phone-cols {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.ct-ptabs {
  display: flex;
  gap: 0.285714rem;
  padding: 0.285714rem 0.714286rem 0.571429rem;
  overflow-x: auto;
}
.ct-ptab {
  all: unset;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.285714rem;
  padding: 0.428571rem 0.642857rem;
  border-radius: 71.357143rem;
  border: 0.071429rem solid var(--ct-border);
  font-size: 0.857143rem;
  white-space: nowrap;
  color: var(--ct-muted);
  min-height: 2.285714rem;
}
.ct-ptab-on {
  border-color: var(--ct-accent);
  color: var(--ct-fg);
}
.ct-ptab-count {
  opacity: 0.8;
}
.ct-phone-col {
  padding: 0 0.714286rem 0.857143rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.ct-phone-col .ct-card {
  padding: 0.714286rem;
}

/* ---- panel ---- */
.ct-panel {
  padding: 0.714286rem;
  display: flex;
  flex-direction: column;
  gap: 0.571429rem;
}
.ct-panel-head {
  display: flex;
  align-items: center;
  gap: 0.428571rem;
}
.ct-panel-head h1 {
  margin: 0;
  font-size: 0.928571rem;
  display: flex;
  gap: 0.428571rem;
  align-items: center;
}
.ct-panel-line {
  color: var(--ct-muted);
  font-size: 0.857143rem;
}
.ct-panel .ct-nextup {
  padding: 0;
}

/* ---- status section ---- */
.ct-status {
  padding: 0.428571rem 0.714286rem 0.714286rem;
  display: flex;
  flex-direction: column;
  gap: 0.428571rem;
}
.ct-status-line {
  display: flex;
  align-items: center;
  gap: 0.428571rem;
  font-size: 0.892857rem;
  font-weight: 600;
}
.ct-status-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.428571rem;
}
.ct-stat {
  background: var(--ct-card);
  border: 0.071429rem solid var(--ct-border);
  border-radius: 0.571429rem;
  padding: 0.428571rem 0.571429rem;
}
.ct-stat b {
  display: block;
  font-size: 1.142857rem;
  font-variant-numeric: tabular-nums;
}
.ct-stat span {
  font-size: 0.785714rem;
  color: var(--ct-muted);
}

/* ---- sheets, menus, toasts ---- */
.ct-scrim {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.62);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 40;
}
.ct-sheet {
  width: min(38.571429rem, 100%);
  max-height: 92vh;
  overflow: auto;
  background: var(--ct-panel);
  border: 0.071429rem solid var(--ct-border);
  border-bottom: 0;
  border-radius: 1rem 1rem 0 0;
  padding: 1.285714rem 1.142857rem 1.142857rem;
}
.ct-sheet h2 {
  margin: 0 0 0.428571rem;
  font-size: 1rem;
  display: flex;
  gap: 0.428571rem;
  align-items: center;
}
.ct-sheet-sub {
  color: var(--ct-muted);
  font-size: 0.821429rem;
  line-height: 1.45;
}
.ct-sheet .ct-field-title {
  margin-top: 1rem;
}
.ct-sheet .ct-kidlist {
  margin: 0.428571rem 0 0;
  padding-left: 1.428571rem;
}
.ct-sheet .ct-kidlist li {
  margin-bottom: 0.428571rem;
}
.ct-kv {
  display: grid;
  grid-template-columns: 6rem 1fr;
  gap: 0.285714rem 0.571429rem;
  margin: 0.714286rem 0;
  font-size: 0.857143rem;
}
.ct-kv dt {
  color: var(--ct-muted);
}
.ct-kv dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.ct-pre {
  background: var(--ct-bg);
  border: 0.071429rem solid var(--ct-border);
  border-radius: 0.571429rem;
  padding: 0.571429rem 0.714286rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: 0.821429rem/1.5 var(--ct-mono);
  margin: 0.571429rem 0;
  max-height: 50vh;
  overflow: auto;
}
.ct-row {
  display: flex;
  gap: 0.428571rem;
  justify-content: flex-end;
  margin-top: 0.714286rem;
  flex-wrap: wrap;
}
.ct-row-start {
  justify-content: flex-start;
}
.ct-menu {
  position: fixed;
  z-index: 50;
  background: var(--ct-panel);
  border: 0.071429rem solid var(--ct-border);
  border-radius: 0.642857rem;
  padding: 0.285714rem;
  box-shadow: 0 0.571429rem 1.714286rem rgba(0, 0, 0, 0.5);
  min-width: 10.714286rem;
}
.ct-menu button {
  all: unset;
  display: block;
  width: 100%;
  box-sizing: border-box;
  padding: 0.5rem 0.714286rem;
  border-radius: 0.428571rem;
  cursor: pointer;
  font-size: 0.892857rem;
}
.ct-menu button:hover {
  background: var(--ct-card2);
}
.ct-toast {
  position: fixed;
  left: 50%;
  bottom: 1.142857rem;
  transform: translateX(-50%);
  background: #0b0a09;
  color: #f7f3ee;
  border: 0.071429rem solid var(--ct-border);
  padding: 0.571429rem 0.857143rem;
  border-radius: 0.642857rem;
  font-size: 0.857143rem;
  z-index: 60;
  max-width: 92%;
  text-align: center;
  box-shadow: 0 0.571429rem 1.714286rem rgba(0, 0, 0, 0.5);
}

/* ---- forms ---- */
.ct-form-list {
  display: flex;
  flex-direction: column;
  gap: 0.857143rem;
  margin-top: 0.714286rem;
}
.ct-field-title {
  display: block;
  font-weight: 600;
  font-size: 0.892857rem;
  margin-bottom: 0.142857rem;
}
.ct-req {
  color: var(--ct-err);
  margin-left: 0.214286rem;
}
.ct-field-desc {
  color: var(--ct-muted);
  font-size: 0.821429rem;
  margin-bottom: 0.357143rem;
}
.ct-field-note {
  color: var(--ct-muted);
  font-size: 0.821429rem;
}
.ct-choices {
  display: flex;
  flex-direction: column;
  gap: 0.357143rem;
}
.ct-choice {
  display: flex;
  gap: 0.571429rem;
  align-items: flex-start;
  border: 0.071429rem solid var(--ct-border);
  background: var(--ct-card);
  border-radius: 0.642857rem;
  padding: 0.571429rem 0.714286rem;
  cursor: pointer;
  font-size: 0.892857rem;
  min-height: 2.857143rem;
}
.ct-choice:has(input:checked) {
  border-color: var(--ct-accent);
  background: color-mix(in srgb, var(--ct-accent) 10%, transparent);
}
.ct-choice input {
  margin: 0.142857rem 0 0;
  accent-color: var(--ct-accent);
}
.ct-check {
  display: inline-flex;
  gap: 0.428571rem;
  align-items: center;
  font-size: 0.892857rem;
  cursor: pointer;
}
.ct-field .ct-input {
  width: 100%;
}
.ct-form-problem {
  color: var(--ct-err);
  font-size: 0.857143rem;
  margin-top: 0.571429rem;
}

/* ---- states, misc ---- */
.ct-statechip {
  display: inline-flex;
  gap: 0.285714rem;
  align-items: center;
  font-size: 0.821429rem;
  padding: 0.071429rem 0.5rem;
  border-radius: 71.357143rem;
  border: 0.071429rem solid var(--ct-border);
}
.ct-empty {
  color: var(--ct-muted);
  font-size: 0.892857rem;
  padding: 1.285714rem 0.714286rem;
  text-align: center;
}
.ct-note {
  border: 0.071429rem solid var(--ct-border);
  background: var(--ct-card);
  border-radius: 0.642857rem;
  padding: 0.571429rem 0.714286rem;
  font-size: 0.857143rem;
  color: var(--ct-muted);
  margin: 0.571429rem 1rem;
}
.ct-note-warn {
  border-color: var(--ct-warn);
  color: var(--ct-warn);
}
.ct-issue-row {
  display: flex;
  gap: 0.571429rem;
  align-items: flex-start;
  padding: 0.571429rem 0.642857rem;
  border: 0.071429rem solid var(--ct-border);
  border-radius: 0.642857rem;
  background: var(--ct-card);
  cursor: pointer;
  margin-bottom: 0.357143rem;
}
.ct-issue-row[aria-pressed='true'] {
  border-color: var(--ct-accent);
}
.ct-issue-row[aria-disabled='true'] {
  opacity: 0.5;
  cursor: default;
}
.ct-issue-row .ct-issue-t {
  font-weight: 600;
  font-size: 0.892857rem;
}
.ct-issue-row .ct-issue-s {
  color: var(--ct-muted);
  font-size: 0.821429rem;
}
.ct-issue-box {
  width: 1.071429rem;
  height: 1.071429rem;
  border: 0.107143rem solid var(--ct-muted);
  border-radius: 0.285714rem;
  flex: none;
  margin-top: 0.142857rem;
  display: grid;
  place-items: center;
  font-size: 0.714286rem;
}
.ct-issue-row[aria-pressed='true'] .ct-issue-box {
  background: var(--ct-accent);
  border-color: var(--ct-accent);
  color: var(--ct-accent-fg);
}
.ct-prog {
  display: flex;
  gap: 0.428571rem;
  align-items: center;
  font-size: 0.857143rem;
  padding: 0.214286rem 0;
}

@media (max-width: 600px) {
  .ct-top {
    padding: 0.714286rem 0.714286rem;
  }
  .ct-bar {
    padding: 0.571429rem 0.714286rem;
  }
  .ct-list {
    padding: 0 0.714286rem 1rem;
  }
  .ct-btn {
    min-height: 2.571429rem;
  }
  .ct-card {
    padding: 0.714286rem;
  }
}
/* Touch screens cannot hover, so the card buttons stay visible there. */
@media (hover: none) {
  .ct-zzbtn {
    opacity: 1;
  }
}
.ct-chip.ct-chip-unread,
.ct-chip.ct-chip-unread[aria-pressed] {
  background: color-mix(in srgb, var(--ct-warn) 14%, transparent);
  border-color: var(--ct-border);
  color: var(--ct-warn);
}
/* The Unread filter: the soft yellow chip style at rest, a yellow border on hover, filled while on.
   It stretches to the height of the controls beside it. */
button.ct-chip.ct-chip-unread {
  box-sizing: border-box;
  font-size: 0.857143rem;
  padding: 0 0.714286rem;
  border-radius: 0.571429rem;
}
button.ct-chip.ct-chip-unread:hover {
  background: color-mix(in srgb, var(--ct-warn) 22%, transparent);
  border-color: var(--ct-warn);
}
button.ct-chip.ct-chip-unread[aria-pressed='true'] {
  background: color-mix(in srgb, var(--ct-warn) 26%, transparent);
  border-color: var(--ct-warn);
}
.ct-chip.ct-chip-top {
  flex: none;
  cursor: default;
  line-height: 1.2;
}

button.ct-chip.ct-chip-unread .ct-col-count {
  color: inherit;
  opacity: 0.8;
}
button.ct-chip.ct-chip-unread .ct-col-count {
  min-width: 2ch;
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* A column's bulk button sits at the far right of its header, shown while the header is hovered or while it waits for a second click. */
.ct-col-bulks {
  display: inline-flex;
  gap: 0.142857rem;
  margin: -0.285714rem 0 -0.285714rem auto;
}
.ct-col-bulk {
  all: unset;
  cursor: pointer;
  display: inline-flex;
  visibility: hidden;
  color: var(--ct-muted);
  padding: 0.142857rem;
  border-radius: 0.357143rem;
}
.ct-col-bulk .ct-i {
  width: 1rem;
  height: 1rem;
}
.ct-col-bulk:hover {
  background: var(--ct-card2);
  color: var(--ct-fg);
}
.ct-col-bulk.ct-delete-armed {
  color: var(--ct-err);
}
.ct-col-bulk.ct-armed {
  color: var(--ct-err);
  background: color-mix(in srgb, var(--ct-err) 16%, transparent);
  box-shadow: 0 0 0 0.071429rem var(--ct-err);
}
.ct-col-title:hover .ct-col-bulk,
.ct-col-title:focus-within .ct-col-bulk,
.ct-col-bulk.ct-armed {
  visibility: visible;
}
@media (hover: none) {
  .ct-col-bulk {
    visibility: visible;
  }
}
`;var Ns={"add-line":'<path d="M11 11V5H13V11H19V13H13V19H11V13H5V11H11Z"/>',alert:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 17H3L12 3Z"/><path d="M12 9v5m0 3h.01"/></g>',"alert-line":'<path d="M12.8659 3.00017L22.3922 19.5002C22.6684 19.9785 22.5045 20.5901 22.0262 20.8662C21.8742 20.954 21.7017 21.0002 21.5262 21.0002H2.47363C1.92135 21.0002 1.47363 20.5525 1.47363 20.0002C1.47363 19.8246 1.51984 19.6522 1.60761 19.5002L11.1339 3.00017C11.41 2.52187 12.0216 2.358 12.4999 2.63414C12.6519 2.72191 12.7782 2.84815 12.8659 3.00017ZM4.20568 19.0002H19.7941L11.9999 5.50017L4.20568 19.0002ZM10.9999 16.0002H12.9999V18.0002H10.9999V16.0002ZM10.9999 9.00017H12.9999V14.0002H10.9999V9.00017Z"/>',"archive-line":'<path d="M3 10H2V4.00293C2 3.44903 2.45531 3 2.9918 3H21.0082C21.556 3 22 3.43788 22 4.00293V10H21V20.0015C21 20.553 20.5551 21 20.0066 21H3.9934C3.44476 21 3 20.5525 3 20.0015V10ZM19 10H5V19H19V10ZM4 5V8H20V5H4ZM9 12H15V14H9V12Z"/>',"arrow-left-s-line":'<path d="M10.8284 12.0007L15.7782 16.9504L14.364 18.3646L8 12.0007L14.364 5.63672L15.7782 7.05093L10.8284 12.0007Z"/>',"arrow-right-s-line":'<path d="M13.1717 12.0007L8.22192 7.05093L9.63614 5.63672L16.0001 12.0007L9.63614 18.3646L8.22192 16.9504L13.1717 12.0007Z"/>',bell:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 6 2 8H4c0-2 2-2 2-8Z"/><path d="M10 21h4"/></g>',"bell-off":'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 9.5-4.6M18 12c0 4 2 4 2 6H6"/><path d="M10 21h4M3 3l18 18"/></g>',bolt:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></g>',bot:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4M9 13v1m6-1v1M8 19l-1 2m9-2 1 2"/></g>',box:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16v13H4V7Z"/><path d="M3 4h18v3H3V4Z"/></g>',brain:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5 3 3 0 0 0 2 5 3 3 0 0 0 5 1V8a4 4 0 0 0-3-4Zm6 0a3 3 0 0 1 3 3 3 3 0 0 1 1 5 3 3 0 0 1-2 5 3 3 0 0 1-5 1V8a4 4 0 0 1 3-4Z"/></g>',branch:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 7v10"/><path d="M6 16c0-4 12-1 12-5"/></g>',camera:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h3l1.5-2h7L17 7h3v12H4V7Z"/><circle cx="12" cy="13" r="3.5"/></g>',cap:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/></g>',chat:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5Z"/></g>',"chat-1-line":'<path d="M10 3H14C18.4183 3 22 6.58172 22 11C22 15.4183 18.4183 19 14 19V22.5C9 20.5 2 17.5 2 11C2 6.58172 5.58172 3 10 3ZM12 17H14C17.3137 17 20 14.3137 20 11C20 7.68629 17.3137 5 14 5H10C6.68629 5 4 7.68629 4 11C4 14.61 6.46208 16.9656 12 19.4798V17Z"/>',"check-circle":'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/></g>',"check-line":'<path d="M9.9997 15.1709L19.1921 5.97852L20.6063 7.39273L9.9997 17.9993L3.63574 11.6354L5.04996 10.2212L9.9997 15.1709Z"/>',"checkbox-circle-line":'<path d="M4 12C4 7.58172 7.58172 4 12 4C16.4183 4 20 7.58172 20 12C20 16.4183 16.4183 20 12 20C7.58172 20 4 16.4183 4 12ZM12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2ZM17.4571 9.45711L16.0429 8.04289L11 13.0858L8.20711 10.2929L6.79289 11.7071L11 15.9142L17.4571 9.45711Z"/>',clock:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="7"/><path d="M12 9v4l3 2M5 3 3 5m16-2 2 2"/></g>',"close-line":'<path d="M11.9997 10.5865L16.9495 5.63672L18.3637 7.05093L13.4139 12.0007L18.3637 16.9504L16.9495 18.3646L11.9997 13.4149L7.04996 18.3646L5.63574 16.9504L10.5855 12.0007L5.63574 7.05093L7.04996 5.63672L11.9997 10.5865Z"/>',commit:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M3 12h6m6 0h6"/></g>',"delete-bin-line":'<path d="M17 6H22V8H20V21C20 21.5523 19.5523 22 19 22H5C4.44772 22 4 21.5523 4 21V8H2V6H7V3C7 2.44772 7.44772 2 8 2H16C16.5523 2 17 2.44772 17 3V6ZM18 8H6V20H18V8ZM9 11H11V17H9V11ZM13 11H15V17H13V11ZM9 4V6H15V4H9Z"/>',dna:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3c0 6 10 6 10 12s-10 6-10 6M17 3c0 6-10 6-10 12s10 6 10 6"/><path d="M8.5 6h7M8 9.5h8M8 14.5h8M8.5 18h7"/></g>',door:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4h10v17M5 21h14M9 12h.01"/></g>',"error-warning-line":'<path d="M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM11 15H13V17H11V15ZM11 7H13V13H11V7Z"/>',"external-link-line":'<path d="M10 6V8H5V19H16V14H18V20C18 20.5523 17.5523 21 17 21H4C3.44772 21 3 20.5523 3 20V7C3 6.44772 3.44772 6 4 6H10ZM21 3V11H19L18.9999 6.413L11.2071 14.2071L9.79289 12.7929L17.5849 5H13V3H21Z"/>',"eye-line":'<path d="M12.0003 3C17.3924 3 21.8784 6.87976 22.8189 12C21.8784 17.1202 17.3924 21 12.0003 21C6.60812 21 2.12215 17.1202 1.18164 12C2.12215 6.87976 6.60812 3 12.0003 3ZM12.0003 19C16.2359 19 19.8603 16.052 20.7777 12C19.8603 7.94803 16.2359 5 12.0003 5C7.7646 5 4.14022 7.94803 3.22278 12C4.14022 16.052 7.7646 19 12.0003 19ZM12.0003 16.5C9.51498 16.5 7.50026 14.4853 7.50026 12C7.50026 9.51472 9.51498 7.5 12.0003 7.5C14.4855 7.5 16.5003 9.51472 16.5003 12C16.5003 14.4853 14.4855 16.5 12.0003 16.5ZM12.0003 14.5C13.381 14.5 14.5003 13.3807 14.5003 12C14.5003 10.6193 13.381 9.5 12.0003 9.5C10.6196 9.5 9.50026 10.6193 9.50026 12C9.50026 13.3807 10.6196 14.5 12.0003 14.5Z"/>',file:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></g>',flag:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4m0 0h11l-2 4 2 4H5"/></g>',"flashlight-line":'<path d="M13 9H21L11 24V15H4L13 0V9ZM11 11V7.22063L7.53238 13H13V17.3944L17.263 11H11Z"/>',flask:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6m-5 0v6L5 19a1 1 0 0 0 1 2h12a1 1 0 0 0 1-2l-5-10V3"/><path d="M8 15h8"/></g>',"flask-line":'<path d="M15.9994 2V4H14.9994V7.24291C14.9994 8.40051 15.2506 9.54432 15.7357 10.5954L20.017 19.8714C20.3641 20.6236 20.0358 21.5148 19.2836 21.8619C19.0865 21.9529 18.8721 22 18.655 22H5.34375C4.51532 22 3.84375 21.3284 3.84375 20.5C3.84375 20.2829 3.89085 20.0685 3.98181 19.8714L8.26306 10.5954C8.74816 9.54432 8.99939 8.40051 8.99939 7.24291V4H7.99939V2H15.9994ZM13.3873 10.0012H10.6115C10.5072 10.3644 10.3823 10.7221 10.2371 11.0724L10.079 11.4335L6.12439 20H17.8734L13.9198 11.4335C13.7054 10.9691 13.5276 10.4902 13.3873 10.0012ZM10.9994 7.24291C10.9994 7.49626 10.9898 7.7491 10.9706 8.00087H13.0282C13.0189 7.87982 13.0119 7.75852 13.0072 7.63704L12.9994 7.24291V4H10.9994V7.24291Z"/>',folder:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h7l2 2h9v12H3V6Z"/></g>',"folder-line":'<path d="M3 3H10.4142L12.4142 5H21C21.5523 5 22 5.44772 22 6V20C22 20.5523 21.5523 21 20 21H4C3.44772 21 3 20.5523 3 20V3ZM5 5V19H19V7H11.5858L9.58579 5H5Z"/>',gate:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="8" height="18" rx="4"/><circle cx="12" cy="8" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="16" r="1"/></g>',gear:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/></g>',"git-pull-request-line":'<path d="M15 5H17C18.1046 5 19 5.89543 19 7V15.1707C20.1652 15.5825 21 16.6938 21 18C21 19.6569 19.6569 21 18 21C16.3431 21 15 19.6569 15 18C15 16.6938 15.8348 15.5825 17 15.1707V7H15V10L10.5 6L15 2V5ZM5 8.82929C3.83481 8.41746 3 7.30622 3 6C3 4.34315 4.34315 3 6 3C7.65685 3 9 4.34315 9 6C9 7.30622 8.16519 8.41746 7 8.82929V15.1707C8.16519 15.5825 9 16.6938 9 18C9 19.6569 7.65685 21 6 21C4.34315 21 3 19.6569 3 18C3 16.6938 3.83481 15.5825 5 15.1707V8.82929ZM6 7C6.55228 7 7 6.55228 7 6C7 5.44772 6.55228 5 6 5C5.44772 5 5 5.44772 5 6C5 6.55228 5.44772 7 6 7ZM6 19C6.55228 19 7 18.5523 7 18C7 17.4477 6.55228 17 6 17C5.44772 17 5 17.4477 5 18C5 18.5523 5.44772 19 6 19ZM18 19C18.5523 19 19 18.5523 19 18C19 17.4477 18.5523 17 18 17C17.4477 17 17 17.4477 17 18C17 18.5523 17.4477 19 18 19Z"/>',globe:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18-3-3-3-15 0-18Z"/></g>',hammer:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m14 5 5 5-2 2-2-2-6 6 2 2-2 2-4-4 2-2 6-6-2-2 2-3Z"/></g>',"hammer-line":'<path d="M20 2C20.5523 2 21 2.44772 21 3V8C21 8.55228 20.5523 9 20 9H15V22C15 22.5523 14.5523 23 14 23H10C9.44772 23 9 22.5523 9 22V9H3.5C2.94772 9 2.5 8.55228 2.5 8V5.61803C2.5 5.23926 2.714 4.893 3.05279 4.72361L8.5 2H20ZM15 4H8.97214L4.5 6.23607V7H11V21H13V7H15V4ZM19 4H17V7H19V4Z"/>',help:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.7 2.7 0 1 1 4.4 2.2c-.9.6-1.7 1.1-1.7 2.3"/><circle cx="12" cy="17" r=".5"/></g>',hourglass:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/></g>',image:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="1.5"/><path d="m21 16-5-5-8 8"/></g>',info:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".5"/></g>',institution:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-6 9 6"/><path d="M5 10v8m4-8v8m6-8v8m4-8v8M3 20h18M3 10h18"/></g>',key:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="m11 12 8-8 2 2-2 2 2 2-3 3-2-2-2 2"/></g>',"layout-column-line":'<path d="M11 5H5V19H11V5ZM13 5V19H19V5H13ZM4 3H20C20.5523 3 21 3.44772 21 4V20C21 20.5523 20.5523 21 20 21H4C3.44772 21 3 20.5523 3 20V4C3 3.44772 3.44772 3 4 3Z"/>',letters:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V5h16v2M12 5v14m-4 0h8"/></g>',link:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/></g>',"list-unordered":'<path d="M8 4H21V6H8V4ZM4.5 6.5C3.67157 6.5 3 5.82843 3 5C3 4.17157 3.67157 3.5 4.5 3.5C5.32843 3.5 6 4.17157 6 5C6 5.82843 5.32843 6.5 4.5 6.5ZM4.5 13.5C3.67157 13.5 3 12.8284 3 12C3 11.1716 3.67157 10.5 4.5 10.5C5.32843 10.5 6 11.1716 6 12C6 12.8284 5.32843 13.5 4.5 13.5ZM4.5 20.4C3.67157 20.4 3 19.7284 3 18.9C3 18.0716 3.67157 17.4 4.5 17.4C5.32843 17.4 6 18.0716 6 18.9C6 19.7284 5.32843 20.4 4.5 20.4ZM8 11H21V13H8V11ZM8 18H21V20H8V18Z"/>',"loader-4-line":'<path d="M18.364 5.63604L16.9497 7.05025C15.683 5.7835 13.933 5 12 5C8.13401 5 5 8.13401 5 12C5 15.866 8.13401 19 12 19C15.866 19 19 15.866 19 12H21C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C14.4853 3 16.7353 4.00736 18.364 5.63604Z"/>',map:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6Z"/><path d="M9 4v14m6-12v14"/></g>',"map-2-line":'<path d="M2 5L9 2L15 5L21.303 2.2987C21.5569 2.18992 21.8508 2.30749 21.9596 2.56131C21.9862 2.62355 22 2.69056 22 2.75827V19L15 22L9 19L2.69696 21.7013C2.44314 21.8101 2.14921 21.6925 2.04043 21.4387C2.01375 21.3765 2 21.3094 2 21.2417V5ZM16 19.3955L20 17.6812V5.03308L16 6.74736V19.3955ZM14 19.2639V6.73607L10 4.73607V17.2639L14 19.2639ZM8 17.2526V4.60451L4 6.31879V18.9669L8 17.2526Z"/>',mirror:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18"/><path d="M8 7 4 12l4 5V7Zm8 0 4 5-4 5V7Z"/></g>',money:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9h.01M18 15h.01"/></g>',note:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14v16H5V4Z"/><path d="M8 8h8M8 12h8M8 16h5"/></g>',package:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></g>',"pause-circle-line":'<path d="M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM9 9H11V15H9V9ZM13 9H15V15H13V9Z"/>',pencil:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L20 8l-4-4L4 16v4Z"/><path d="m14 6 4 4"/></g>',pin:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7Z"/></g>',"play-circle-line":'<path d="M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM10.6219 8.41459L15.5008 11.6672C15.6846 11.7897 15.7343 12.0381 15.6117 12.2219C15.5824 12.2658 15.5447 12.3035 15.5008 12.3328L10.6219 15.5854C10.4381 15.708 10.1897 15.6583 10.0672 15.4745C10.0234 15.4088 10 15.3316 10 15.2526V8.74741C10 8.52649 10.1791 8.34741 10.4 8.34741C10.479 8.34741 10.5562 8.37078 10.6219 8.41459Z"/>',puzzle:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h3v3a2 2 0 1 0 4 0h2v5a2 2 0 1 1 0 4v4h-4a2 2 0 1 0-4 0H5v-5a2 2 0 1 0 0-4V3h4Z"/></g>',question:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5Z"/><path d="M9.7 9.5a2.4 2.4 0 1 1 3.8 2c-.8.5-1.5 1-1.5 2"/><circle cx="12" cy="16" r=".5"/></g>',"question-line":'<path d="M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM11 15H13V17H11V15ZM13 13.3551V14H11V12.5C11 11.9477 11.4477 11.5 12 11.5C12.8284 11.5 13.5 10.8284 13.5 10C13.5 9.17157 12.8284 8.5 12 8.5C11.2723 8.5 10.6656 9.01823 10.5288 9.70577L8.56731 9.31346C8.88637 7.70919 10.302 6.5 12 6.5C13.933 6.5 15.5 8.067 15.5 10C15.5 11.5855 14.4457 12.9248 13 13.3551Z"/>',"radar-line":'<path d="M12.5065 3.62326L11.4835 5.39501C8.57378 4.51629 5.96968 4.94531 5.07207 6.50001C3.89477 8.53915 5.86239 12.1524 9.75027 14.3971C13.6382 16.6418 17.7512 16.5392 18.9285 14.5C19.8261 12.9453 18.8956 10.4756 16.6797 8.39501L17.7026 6.62326C20.7847 9.33196 22.1654 12.8934 20.6605 15.5C18.8003 18.7221 13.4717 18.8551 8.75027 16.1292C4.0289 13.4033 1.47976 8.72208 3.34002 5.50001C4.84492 2.89344 8.61964 2.30849 12.5065 3.62326ZM15.8842 1.77277L17.6163 2.77277L12.6163 11.433L10.8842 10.433L15.8842 1.77277ZM6.73233 20H17.0003V22H5.01761C4.94008 22.0014 4.86194 21.9938 4.78481 21.9768C4.77025 21.9735 4.7558 21.97 4.74147 21.9662C4.6589 21.944 4.57784 21.9108 4.50028 21.866C4.47106 21.8492 4.44301 21.831 4.41616 21.8118C4.30161 21.7292 4.20524 21.623 4.1342 21.5003C4.06328 21.3772 4.01939 21.2404 4.00518 21.0997C4.00446 21.0924 4.00381 21.085 4.00325 21.0777C3.98786 20.883 4.02924 20.6819 4.13425 20.5L6.38425 16.6029L8.1163 17.6029L6.73233 20Z"/>',receipt:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/></g>',"record-circle-line":'<path d="M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM12 15C10.3431 15 9 13.6569 9 12C9 10.3431 10.3431 9 12 9C13.6569 9 15 10.3431 15 12C15 13.6569 13.6569 15 12 15Z"/>',"refresh-line":'<path d="M5.46257 4.43262C7.21556 2.91688 9.5007 2 12 2C17.5228 2 22 6.47715 22 12C22 14.1361 21.3302 16.1158 20.1892 17.7406L17 12H20C20 7.58172 16.4183 4 12 4C9.84982 4 7.89777 4.84827 6.46023 6.22842L5.46257 4.43262ZM18.5374 19.5674C16.7844 21.0831 14.4993 22 12 22C6.47715 22 2 17.5228 2 12C2 9.86386 2.66979 7.88416 3.8108 6.25944L7 12H4C4 16.4183 7.58172 20 12 20C14.1502 20 16.1022 19.1517 17.5398 17.7716L18.5374 19.5674Z"/>',repeat:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 13-6l3 3m0-5v5h-5M20 12a8 8 0 0 1-13 6l-3-3m0 5v-5h5"/></g>',"repeat-one":'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 13-6l3 3m0-5v5h-5M20 12a8 8 0 0 1-13 6l-3-3m0 5v-5h5"/><path d="M12 10v4m-1.5-3 1.5-1v4"/></g>',replies:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v10H9l-5 4V5Z"/><path d="m8 10 3 3 5-5"/></g>',rocket:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c1-4 4-7 8-9 2-1 4-2 6-2 0 2-1 4-2 6-2 4-5 7-9 8l-3-3Z"/><path d="M9 15c-2 0-4 1-5 4 3 1 5-1 5-4Z"/><circle cx="15" cy="9" r="1.5"/></g>',scales:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M7 21h10M5 7h14M5 7l-2 6h4L5 7Zm14 0-2 6h4l-2-6Z"/></g>',scopes:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h6l1.5 2H20v11H4V7Z"/><path d="M8 4h9l1.5 2H8V4Z"/></g>',screen:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></g>',search:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></g>',"search-eye-line":'<path d="M18.031 16.6168L22.3137 20.8995L20.8995 22.3137L16.6168 18.031C15.0769 19.263 13.124 20 11 20C6.032 20 2 15.968 2 11C2 6.032 6.032 2 11 2C15.968 2 20 6.032 20 11C20 13.124 19.263 15.0769 18.031 16.6168ZM16.0247 15.8748C17.2475 14.6146 18 12.8956 18 11C18 7.1325 14.8675 4 11 4C7.1325 4 4 7.1325 4 11C4 14.8675 7.1325 18 11 18C12.8956 18 14.6146 17.2475 15.8748 16.0247L16.0247 15.8748ZM12.1779 7.17624C11.4834 7.48982 11 8.18846 11 9C11 10.1046 11.8954 11 13 11C13.8115 11 14.5102 10.5166 14.8238 9.82212C14.9383 10.1945 15 10.59 15 11C15 13.2091 13.2091 15 11 15C8.79086 15 7 13.2091 7 11C7 8.79086 8.79086 7 11 7C11.41 7 11.8055 7.06167 12.1779 7.17624Z"/>',"search-line":'<path d="M18.031 16.6168L22.3137 20.8995L20.8995 22.3137L16.6168 18.031C15.0769 19.263 13.124 20 11 20C6.032 20 2 15.968 2 11C2 6.032 6.032 2 11 2C15.968 2 20 6.032 20 11C20 13.124 19.263 15.0769 18.031 16.6168ZM16.0247 15.8748C17.2475 14.6146 18 12.8956 18 11C18 7.1325 14.8675 4 11 4C7.1325 4 4 7.1325 4 11C4 14.8675 7.1325 18 11 18C12.8956 18 14.6146 17.2475 15.8748 16.0247L16.0247 15.8748Z"/>',shield:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 5 6v6c0 5 3 8 7 9 4-1 7-4 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></g>',"shield-keyhole-line":'<path d="M12 1L20.2169 2.82598C20.6745 2.92766 21 3.33347 21 3.80217V13.7889C21 15.795 19.9974 17.6684 18.3282 18.7812L12 23L5.6718 18.7812C4.00261 17.6684 3 15.795 3 13.7889V3.80217C3 3.33347 3.32553 2.92766 3.78307 2.82598L12 1ZM12 3.04879L5 4.60434V13.7889C5 15.1263 5.6684 16.3752 6.7812 17.1171L12 20.5963L17.2188 17.1171C18.3316 16.3752 19 15.1263 19 13.7889V4.60434L12 3.04879ZM12 7C13.1046 7 14 7.89543 14 9C14 9.73984 13.5983 10.3858 13.0011 10.7318L13 15H11L10.9999 10.7324C10.4022 10.3866 10 9.74025 10 9C10 7.89543 10.8954 7 12 7Z"/>',signal:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.5"/><path d="M8.5 8.5a5 5 0 0 0 0 7m7-7a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13m13-13a9 9 0 0 1 0 13"/></g>',skip:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5v14l9-7-9-7Z"/><path d="M19 5v14"/></g>',sparkles:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></g>',"stop-circle-line":'<path d="M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM9 9H15V15H9V9Z"/>',tag:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="8.5" r="1.4"/></g>',target:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/></g>',"terminal-box-line":'<path d="M3 3H21C21.5523 3 22 3.44772 22 4V20C22 20.5523 21.5523 21 21 21H3C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3ZM4 5V19H20V5H4ZM12 15H18V17H12V15ZM8.66685 12L5.83842 9.17157L7.25264 7.75736L11.4953 12L7.25264 16.2426L5.83842 14.8284L8.66685 12Z"/>',"time-line":'<path d="M12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22ZM12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C7.58172 4 4 7.58172 4 12C4 16.4183 7.58172 20 12 20ZM13 12H17V14H11V7H13V12Z"/>',toolbox:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="11" rx="2"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18M10 13v2h4v-2"/></g>',tree:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 6 10h4l-4 5h12l-4-5h4l-6-7Z"/><path d="M12 15v6"/></g>',upload:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0-4 4m4-4 4 4M5 20h14"/></g>',"user-line":'<path d="M4 22C4 17.5817 7.58172 14 12 14C16.4183 14 20 17.5817 20 22H18C18 18.6863 15.3137 16 12 16C8.68629 16 6 18.6863 6 22H4ZM12 13C8.685 13 6 10.315 6 7C6 3.685 8.685 1 12 1C15.315 1 18 3.685 18 7C18 10.315 15.315 13 12 13ZM12 11C14.21 11 16 9.21 16 7C16 4.79 14.21 3 12 3C9.79 3 8 4.79 8 7C8 9.21 9.79 11 12 11Z"/>',users:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 2.5-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 15c3 0 5 2 5 5"/></g>',worker:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15a8 8 0 0 1 16 0H4Z"/><path d="M9 8V5h6v3M12 3v3"/></g>',wrench:'<g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6a4 4 0 0 0-5 5L4 16a2 2 0 1 0 3 3l5-5a4 4 0 0 0 5-5l-2.5 2.5-2-2L15 7l-1-1Z"/></g>',"zzz-line":'<path d="M11 11V13L5.67257 19H11V21H3V19L8.32557 13H3V11H11ZM21 3V5L15.6726 11H21V13H13V11L18.3256 5H13V3H21Z"/>'};function _(e){return String(e??"").replace(/[&<>"']/g,(t)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t])}function v(e,t=""){let r=Ns[e];if(!r)return"";return`<svg class="ct-i${t?" "+t:""}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${r}</svg>`}var Ps={order:["needs","failed","working","turn","quiet"],states:{needs:{label:"Needs you",icon:"question-line",tone:"warning"},failed:{label:"Failed",icon:"error-warning-line",tone:"error"},working:{label:"Working",icon:"loader-4-line",tone:"info"},turn:{label:"Your turn",icon:"chat-1-line",tone:"accent"},quiet:{label:"Quiet",icon:"pause-circle-line",tone:"muted"}},aux:{permission:"shield-keyhole-line",snoozed:"zzz-line",issue:"record-circle-line",change:"git-pull-request-line",shell:"terminal-box-line",warning:"alert-line",peek:"eye-line",add:"add-line",close:"close-line",check:"check-line",board:"layout-column-line",list:"list-unordered",logo:"radar-line",refresh:"refresh-line",search:"search-line",open:"external-link-line"}};var tc=Ps;function Hs(e){return tc.states[e]??{label:e,icon:"question-line",tone:"muted"}}function he(e){return`ct-t-${e}`}function Je(e,t={}){let r=!!t.compact,o=t.snooze!==!1,n=t.showIcon===!0,i=e.state==="working"?" ct-spin":"",c=[];if(n)c.push(`<span class="ct-card-ico ${he(e.tone)}">${v(e.icon,i)}</span>`);c.push(`<span class="ct-card-title">${_(e.title||"Untitled chat")}</span>`);let d=(e.archive?(()=>{let u=e.archive.armed?e.archive.deleteLabel:e.archive.label;return`<button type="button" class="ct-card-zz ct-zzbtn ct-archivebtn${e.archive.armed?" ct-delete-armed":""}" data-act="${_(e.archive.act??"archive-run")}" data-id="${_(e.id)}" title="${_(u)}" aria-label="${_(u)}">${v(e.archive.armed?"delete-bin-line":"archive-line")}</button>`})():null)??(e.snoozed?'<span class="ct-card-zz" title="Snoozed">'+v("zzz-line")+"</span>":o?`<button type="button" class="ct-card-zz ct-zzbtn" data-act="snooze" data-id="${_(e.id)}" title="Snooze" aria-label="Snooze ${_(e.title)}">${v("zzz-line")}</button>`:""),p=!!e.chips?.length&&e.chips.every((u)=>u.kind==="unread");if(p)c.push(`<span class="ct-chip ct-chip-unread ct-chip-top">${v("sparkles")}<span>Unread</span></span>`);c.push(d);let E=`<article class="ct-card${n?" ct-card-has-ico":""}${t.selected?" ct-selected":""}${e.snoozed?" ct-snoozed":""}" data-card-id="${_(e.id)}" tabindex="0" role="button" aria-label="${_(e.title)}, ${_(e.stateLabel??Hs(e.state).label)}"><div class="ct-card-top">${c.join("")}</div>`,x=e.metaIconColor?` style="color:${_(e.metaIconColor)}"`:"";if(E+=`<div class="ct-card-meta">${e.metaIcon?`<span class="ct-card-meta-ico"${x}>${v(e.metaIcon)}</span>`:""}<span class="ct-card-meta-text">${_(e.meta)}</span></div>`,e.reason!==void 0)E+=`<div class="ct-card-reason ct-reason-${e.reasonTone}">${_(e.reason)}</div>`;if(!r&&e.contextPct!=null){let u=Math.max(0,Math.min(100,e.contextPct)),S=e.contextLabel===void 0?"context":e.contextLabel,k=S?`<span class="ct-ctx-label">${_(S)}</span>`:"";E+=`<div class="ct-ctx">${k}<i><b style="width:${u}%"></b></i><span class="ct-ctx-val">${_(e.live??u+"%")}</span></div>`}else if(!r&&e.live)E+=`<div class="ct-ctx"><span class="ct-ctx-val">${_(e.live)}</span></div>`;if(!r&&e.warnings?.length)for(let u of e.warnings)E+=`<div class="ct-warn">${v("alert-line")}<span>${_(u)}</span></div>`;if(!r&&e.children?.length){E+='<div class="ct-kids">';for(let u of e.children)E+=`<button type="button" class="ct-kid ${he(u.tone)}" data-act="open-session" data-session="${_(u.id)}" data-state="${_(u.state)}">${v(u.icon,u.state==="working"?"ct-spin":"")}<span class="ct-kid-label">${_(u.label)}</span><span class="ct-kid-text">${_(u.text)}</span></button>`;E+="</div>"}let M=[];if(e.chips?.length&&!p)for(let u of e.chips){let S=v(u.kind==="change"?"git-pull-request-line":u.kind==="unread"?"sparkles":"record-circle-line");if(u.url)M.push(`<button type="button" class="ct-chip" data-act="open-url" data-url="${_(u.url)}" title="${_(u.title??u.label)}">${S}<span>${_(u.label)}</span></button>`);else M.push(`<span class="ct-chip${u.kind==="unread"?" ct-chip-unread":""}">${S}<span>${_(u.label)}</span></span>`)}let I=[];if(e.actions?.length)for(let u of e.actions){let S=u.icon?u.tone==="destructive"?"ct-danger":u.tone==="primary"?"ct-primary":u.tone==="positive"?"ct-positive":"":u.tone==="destructive"?"ct-ghost ct-danger":u.tone==="primary"?"ct-primary":u.tone==="positive"?"ct-positive":"";if(u.icon)I.push(`<button type="button" class="ct-btn ct-btn-sm ct-iconbtn ${S}" data-act="${_(u.act)}" data-id="${_(e.id)}"${u.confirm?` data-confirm="${_(u.confirm)}"`:""} title="${_(u.label)}" aria-label="${_(u.label)}">${v(u.icon)}</button>`);else I.push(`<button type="button" class="ct-btn ct-btn-sm ${S}" data-act="${_(u.act)}" data-id="${_(e.id)}"${u.confirm?` data-confirm="${_(u.confirm)}"`:""}>${_(u.label)}</button>`)}if(e.mainAction){let u=e.mainAction.act==="answer"?"ct-primary":"";I.push(`<button type="button" class="ct-btn ct-btn-sm ${u}" data-act="${e.mainAction.act}" data-id="${_(e.id)}">${_(e.mainAction.label)}</button>`)}let K=M.length?`<span class="ct-card-chips">${M.join("")}</span>`:"";if(I.length||K)E+=`<div class="ct-card-actions">${I.join("")}${K}</div>`;return E+="</article>",E}function ho(e,t){let r=t>0?(e.bulk??[]).map((o)=>`<button type="button" class="ct-col-bulk${o.armed?" ct-delete-armed":""}" data-act="${_(o.act)}" data-id="${_(e.id)}"${o.confirm?` data-confirm="${_(o.confirm)}"`:""} title="${_(o.label)}" aria-label="${_(o.label)}">${v(o.icon)}</button>`):[];return`<span class="ct-col-count">${t}</span>${r.length?`<span class="ct-col-bulks">${r.join("")}</span>`:""}`}function So(e,t){let r=e.tone?he(e.tone):"ct-t-muted",o=e.id==="working"&&t>0?" ct-spin":"";return`<h3 class="ct-col-title"><span class="ct-col-ico ${r}">${e.icon?v(e.icon,o):""}</span><span class="ct-col-name">${_(e.title)}</span>${ho(e,t)}</h3>`}function Gs(e){return'<div class="ct-list">'+e.map((t)=>{let r=t.models.length,o=t.models.map((i)=>Je(i,{compact:!0,selected:t.selected===i.id,snooze:t.snooze!==!1,showIcon:t.cardIcon===!0})).join(""),n=t.footer?`<div class="ct-col-foot">${_(t.footer)}</div>`:"";return`<section class="ct-list-sec" data-col="${_(t.id)}">${So(t,r)}${o}${n}</section>`}).join("")+"</div>"}function Ds(e){let t=[],r=e.needs??0,o=e.failed??0,n=e.working??0;if(r>0)t.push(`${r} ${r===1?"needs":"need"} you`);if(o>0)t.push(`${o} failed`);if(n>0)t.push(`${n} working`);if(!t.length)return"All quiet";while(t.length>1&&t.join(" · ").length>60)t.pop();return t.join(" · ").slice(0,60)}var $s=["#e5484d","#f76b15","#d6a312","#8bbf2f","#30a46c","#12a594","#0ea5e9","#3e63dd","#6e56cf","#8e4ec6","#d6409f","#ad7f58"];function rc(e){let t=2166136261;for(let r=0;r<e.length;r++)t^=e.charCodeAt(r),t=Math.imul(t,16777619);return $s[(t>>>0)%$s.length]}function Xs(e){return new Map(e.toSorted((t,r)=>t.key.localeCompare(r.key)||t.name.localeCompare(r.name)).map((t)=>[t.key,rc(t.key)]))}function To(e){if(!Number.isFinite(e)||e<0)return"now";let t=Math.floor(e/60000);if(t<1)return"now";if(t<60)return`${t}m`;let r=Math.floor(t/60);if(r<24)return`${r}h`;return`${Math.floor(r/24)}d`}var Vs={"waiting-permission":3,"waiting-question":3,running:2,retrying:2,idle:0,unknown:0};function Bs(e,t){let r=new Map,o;for(let l of t){if(l.id===e)o=l;if(l.parentId)r.set(l.parentId,[...r.get(l.parentId)??[],l])}let n=o?.activity??"unknown",i=new Set([e]),c=[...r.get(e)??[]];while(c.length){let l=c.shift();if(i.has(l.id))continue;if(i.add(l.id),Vs[l.activity]>Vs[n])n=l.activity;c.push(...r.get(l.id)??[])}return n}var xe={needs:{title:"Needs you",icon:"question-line",tone:"warning"},failed:{title:"Failed",icon:"error-warning-line",tone:"error"},working:{title:"Working",icon:"loader-4-line",tone:"info"},done:{title:"Done",icon:"checkbox-circle-line",tone:"success"}},qt=["needs","failed","working","done"];function Fs(e,t,r=Date.now()){let o=e.activity==="waiting-question"||e.activity==="waiting-permission",n=e.activity==="running"||e.activity==="retrying",i=o?"needs":n?"working":e.outcome==="failed"?"failed":"done",c=xe[i],l=o?e.activity==="waiting-permission"?"Waiting for your permission.":"Waiting for your answer.":n?"Working…":i==="failed"?"The last turn failed. Open the chat to see why.":"",d=e.updatedAt?To(r-e.updatedAt):null;return{id:`chat:${e.id}`,targetId:e.id,state:i,stateLabel:c.title,tone:c.tone,icon:c.icon,title:e.title||"Untitled chat",meta:[t,d].filter(Boolean).join(" · "),...t?{metaIcon:"folder-line"}:{},reason:l,reasonTone:i==="failed"?"error":o?"warning":"muted",...e.unread?{chips:[{kind:"unread",label:"Unread"}]}:{},archive:{label:"Archive chat",deleteLabel:"Delete chat",act:"archive-chat"}}}function ut(e){let t=e.state;if(t==="needs")return"needs";if(t==="failed")return"failed";if(t==="working")return"working";return"done"}function js(e,t){let r=new Map(qt.map((n,i)=>[n,i])),o=(n)=>typeof n==="number"&&Number.isFinite(n)?n:0;return e.toSorted((n,i)=>{let c=ut(n),l=ut(i);if(c!==l)return(r.get(c)??0)-(r.get(l)??0);let d=t(n),p=t(i);if(c==="working"){let E=o(p.started)-o(d.started);if(E)return E}else{let E=o(p.updated)-o(d.updated);if(E)return E}return n.id.localeCompare(i.id)})}function Ks(e,t={}){let r=qt.map((o)=>({id:o,...xe[o],models:[]}));for(let o of e)r.find((n)=>n.id===ut(o))?.models.push(o);return r.map((o)=>({id:o.id,title:o.title,tone:o.tone,icon:o.icon,models:o.models,selected:t.selected??null,snooze:!1}))}function zs(e,t){if(e)return"board";return t==="list"?"list":"board"}var Yt=25000,oc=3,nc=new Set(["needs","failed","done"]),Ws=new Map(qt.map((e,t)=>[e,t]));function Zs(){return{initialized:!1,columns:{},order:{},arrivals:{},ghosts:[]}}function sc(e,t){return(Ws.get(t)??0)<(Ws.get(e)??0)?"left":"right"}function qs(e){return nc.has(e)}function Ys(e,t,r,o={}){let n=o.ttlMs??Yt,i=o.maxPerColumn??oc,c={},l={},d={},p=e.ghosts.filter((u)=>u.expiresAt>r);if(!e.initialized){for(let u of t)c[u.id]=u.column,(l[u.column]??=[]).push(u.id);return{initialized:!0,columns:c,order:l,arrivals:d,ghosts:[]}}let E=e.columns,x=new Set;for(let u of t){x.add(u.id);let S=E[u.id];if(c[u.id]=u.column,(l[u.column]??=[]).push(u.id),!S)continue;let k=e.arrivals[u.id];if(k&&k.column===u.column){d[u.id]={...k,title:u.title};continue}if(S===u.column)continue;let Oe=sc(S,u.column);d[u.id]={id:u.id,title:u.title,column:u.column,from:S,direction:Oe,at:r};let Ce=e.order[S]?.indexOf(u.id)??-1;p=p.filter((Ve)=>Ve.id!==u.id),p.push({id:u.id,title:u.title,from:S,to:u.column,direction:Oe,at:r,expiresAt:r+n,index:Ce<0?0:Ce})}let M=new Set;for(let u of Object.keys(E))if(!x.has(u))M.add(u);for(let u of M)delete d[u],p=p.filter((S)=>S.id!==u);let I=new Map,K=[];for(let u of p.toSorted((S,k)=>k.at-S.at||S.id.localeCompare(k.id))){let S=I.get(u.from)??0;if(S>=i)continue;I.set(u.from,S+1),K.push(u)}return p=K.toSorted((u,S)=>S.at-u.at||u.id.localeCompare(S.id)),{initialized:!0,columns:c,order:l,arrivals:d,ghosts:p}}function Js(e,t){if(!e.ghosts.some((r)=>r.expiresAt<=t))return e;return{...e,ghosts:e.ghosts.filter((r)=>r.expiresAt>t)}}function go(e,t,r){if(r<=0||!e.ghosts.some((o)=>o.id===t))return e;return{...e,ghosts:e.ghosts.map((o)=>o.id===t?{...o,expiresAt:o.expiresAt+r}:o)}}function Qs(e,t){if(!(t in e.arrivals)&&!e.ghosts.some((o)=>o.id===t))return e;let r={...e.arrivals};return delete r[t],{...e,arrivals:r,ghosts:e.ghosts.filter((o)=>o.id!==t)}}function ei(e,t){let r=new Set,o={};for(let[i,c]of Object.entries(e.arrivals))if(c.column===t)r.add(i);else o[i]=c;let n=e.ghosts.filter((i)=>!r.has(i.id)&&i.to!==t);if(!r.size&&n.length===e.ghosts.length)return e;return{...e,arrivals:o,ghosts:n}}function ti(e,t){return Object.values(e.arrivals).filter((r)=>r.column===t).toSorted((r,o)=>o.at-r.at||r.id.localeCompare(o.id))}function ri(e,t){let r=Object.fromEntries(Object.entries(e.arrivals).filter(([n])=>t.has(n))),o=e.ghosts.filter((n)=>t.has(n.id));if(o.length===e.ghosts.length&&Object.keys(r).length===Object.keys(e.arrivals).length)return e;return{...e,arrivals:r,ghosts:o}}function oi(e,t){return e.ghosts.filter((r)=>r.from===t)}function pt(e,t){return e.ghosts.find((r)=>r.id===t)}function ni(e){return`Moved to ${xe[e.to].title}`}function si(e,t){let r=xe[e].title;return t==="left"?`← from ${r}`:`from ${r} →`}function ii(e,t,r){return Je(e,{selected:r.selected===e.id,snooze:t.snooze!==!1,showIcon:t.cardIcon===!0})}function ic(e,t,r,o){let n=xe[t.from],i=To(o.now-t.at),c=si(t.from,t.direction);return`<div class="tower-arrived" data-arrival-id="${_(e.id)}" data-arrival-from="${_(t.from)}" data-arrival-direction="${t.direction}">
  <div class="tower-arrival-pill ${he(n.tone)}" title="Moved from ${_(n.title)}"><span class="tower-arrival-pill-text">${_(c)}</span><span class="tower-arrival-age" aria-label="${_(i)} old">${_(i)}</span></div>
  ${ii(e,r,o)}
</div>`}function ac(e,t){let r=xe[e.to],o=ni(e),n=e.direction==="left"?`<span class="tower-ghost-arrow" aria-hidden="true">←</span>${v(r.icon)}`:`${v(r.icon)}<span class="tower-ghost-arrow" aria-hidden="true">→</span>`,i=`<span class="tower-ghost-cue ${he(r.tone)}" aria-hidden="true">${n}</span>`,c=`<span class="tower-ghost-title">${_(e.title)}</span>`,l=e.direction==="left"?`${i}${c}`:`${c}${i}`,d=Math.max(0,Math.min(Yt,t-e.at));return`<div class="tower-ghost tower-ghost-${e.direction} tower-ghost-to-${e.to}" data-ghost-id="${_(e.id)}" data-ghost-from="${_(e.from)}" data-ghost-to="${_(e.to)}" data-ghost-direction="${e.direction}" data-ghost-dest="${_(r.title)}" role="note" title="${_(o)}" aria-label="${_(o)}">${l}<span class="tower-ghost-decay" aria-hidden="true" style="animation-duration:${Yt}ms;animation-delay:-${d}ms"></span></div>`}function cc(e,t){let r=new Map;for(let n of t){let i=Math.max(0,Math.min(n.index,e.length)),c=r.get(i)??[];c.push(n),r.set(i,c)}let o=[];for(let n=0;n<=e.length;n++){for(let i of(r.get(n)??[]).toSorted((c,l)=>l.at-c.at||c.id.localeCompare(l.id)))o.push({kind:"ghost",ghost:i});if(n<e.length)o.push({kind:"model",model:e[n]})}return o}function lc(e,t){let r=e.id,o=e.models.length,i=qs(r)?ti(t.transitions,r):[],c=new Map(e.models.map((S)=>[S.id,S])),l=i.flatMap((S)=>{let k=c.get(S.id);return k?[{arrival:S,model:k}]:[]}),d=new Set(l.map(({model:S})=>S.id)),p=e.models.filter((S)=>!d.has(S.id)),E=oi(t.transitions,r),x='<svg class="ct-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5 4.8 6l2 .6.7 3.2 3.8 1L10.4 4.8l2.2.6 3.1 6.5 3.6 1a1.55 1.55 0 0 1 1.05 1.9c-.22.8-1.05 1.25-1.85 1.03L4.3 12a1.15 1.15 0 0 1-.8-1.5Z"/><path d="M3 19.5h18"/></svg>',M=l.length?`<div class="tower-shelf" data-shelf="${_(r)}">
  <div class="tower-shelf-head"><span class="tower-shelf-title"><svg class="ct-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5 4.8 6l2 .6.7 3.2 3.8 1L10.4 4.8l2.2.6 3.1 6.5 3.6 1a1.55 1.55 0 0 1 1.05 1.9c-.22.8-1.05 1.25-1.85 1.03L4.3 12a1.15 1.15 0 0 1-.8-1.5Z"/><path d="M3 19.5h18"/></svg><span>Just arrived</span></span><button type="button" class="tower-shelf-seen" data-act="mark-seen" data-id="${_(r)}" aria-label="Mark Just arrived in ${_(e.title)} as seen">Mark seen</button></div>
  <div class="tower-shelf-cards">${l.map(({arrival:S,model:k})=>ic(k,S,e,t)).join("")}</div>
</div>`:"",I=l.length&&p.length?'<div class="tower-earlier" role="separator"><span>Earlier</span></div>':"",K=cc(p,E).map((S)=>S.kind==="ghost"?ac(S.ghost,t.now):ii(S.model,e,t)).join(""),u=e.footer?`<div class="ct-col-foot">${_(e.footer)}</div>`:"";return`<section class="ct-col" data-col="${_(e.id)}" role="listitem">${So(e,o)}<div class="ct-col-body">${M}${I}${K}</div>${u}</section>`}function ai(e,t){return`<div class="ct-cols" role="list">${e.map((r)=>lc(r,t)).join("")}</div>`}function ci(e,t,r){let o=r==="left",n=o?e.left:e.right,i=e.top+e.height/2,c=o?t.right:t.left,l=t.top+t.height/2,d=Math.max(24,Math.abs(c-n)*0.45),p=n+(o?-d:d),E=c+(o?d:-d);return`M ${n.toFixed(1)} ${i.toFixed(1)} C ${p.toFixed(1)} ${i.toFixed(1)}, ${E.toFixed(1)} ${l.toFixed(1)}, ${c.toFixed(1)} ${l.toFixed(1)}`}var dc=".ct-card, .tower-ghost, .tower-shelf-seen";function Jt(e){return Boolean(e?.closest?.(dc))}function li(e,t,r){let o=e.left-t.left,n=e.top-t.top,i=e.column!==t.column&&!!e.column&&!!t.column,c=!i&&e.inShelf!==t.inShelf,l=Math.abs(o)>1||Math.abs(n)>1;if(r){if(!i&&!c)return null;return{dx:o,dy:n,movedColumn:i,folded:c,translate:!1,fade:!0,landed:!1,raise:!1}}if(!l&&!i)return null;return{dx:o,dy:n,movedColumn:i,folded:c,translate:l,fade:!1,landed:i,raise:i&&l}}var ui=500;var uc={rename:"M16.4356 3.21188C16.8261 2.82185 17.4592 2.82157 17.8496 3.21188L20.6777 6.04099C21.0681 6.43152 21.0682 7.06457 20.6777 7.45505L7.2422 20.8896H3.00001V16.6475L16.4356 3.21188ZM5.00001 17.4756V18.8896H6.41407L15.7276 9.57615L14.3135 8.16208L5.00001 17.4756ZM4.5293 1.3193C4.70583 0.893505 5.29418 0.893508 5.47071 1.3193L5.72364 1.93063C6.15555 2.97342 6.96155 3.80613 7.97462 4.2568L8.69239 4.57614C9.10267 4.75896 9.10262 5.35616 8.69239 5.53903L7.93263 5.87692C6.94497 6.3162 6.15339 7.11943 5.71387 8.1279L5.4668 8.69334C5.28636 9.10747 4.71366 9.10747 4.53321 8.69334L4.28614 8.1279C3.84661 7.11943 3.05506 6.3162 2.06739 5.87692L1.30762 5.53903C0.897483 5.35617 0.897435 4.75896 1.30762 4.57614L2.0254 4.2568C3.03845 3.80614 3.84446 2.97344 4.27637 1.93063L4.5293 1.3193ZM15.7276 6.74802L17.1426 8.16208L18.5567 6.74802L17.1426 5.33395L15.7276 6.74802Z","export-json":"M3 19H21V21H3V19ZM13 13.1716L19.0711 7.1005L20.4853 8.51472L12 17L3.51472 8.51472L4.92893 7.1005L11 13.1716V2H13V13.1716Z","copy-session-id":"M6.9998 6V3C6.9998 2.44772 7.44752 2 7.9998 2H19.9998C20.5521 2 20.9998 2.44772 20.9998 3V17C20.9998 17.5523 20.5521 18 19.9998 18H16.9998V20.9991C16.9998 21.5519 16.5499 22 15.993 22H4.00666C3.45059 22 3 21.5554 3 20.9991L3.0026 7.00087C3.0027 6.44811 3.45264 6 4.00942 6H6.9998ZM5.00242 8L5.00019 20H14.9998V8H5.00242ZM8.9998 6H16.9998V16H18.9998V4H8.9998V6Z",archive:"M3 10H2V4.00293C2 3.44903 2.45531 3 2.9918 3H21.0082C21.556 3 22 3.43788 22 4.00293V10H21V20.0015C21 20.553 20.5551 21 20.0066 21H3.9934C3.44476 21 3 20.5525 3 20.0015V10ZM19 10H5V19H19V10ZM4 5V8H20V5H4ZM9 12H15V14H9V12Z",delete:"M17 6H22V8H20V21C20 21.5523 19.5523 22 19 22H5C4.44772 22 4 21.5523 4 21V8H2V6H7V3C7 2.44772 7.44772 2 8 2H16C16.5523 2 17 2.44772 17 3V6ZM18 8H6V20H18V8ZM9 11H11V17H9V11ZM13 11H15V17H13V11ZM9 4V6H15V4H9Z"},pc=[{act:"rename",label:"Rename"},{act:"export-json",label:"Export JSON"},{act:"copy-session-id",label:"Copy session ID"},{act:"archive",label:"Archive"},{act:"delete",label:"Delete",danger:!0}];function pi(e){return e.startsWith("chat:")?e.slice(5):""}var di="http://www.w3.org/2000/svg";function fi(e,t,r){let o=e.createElement("div");o.className="tower-cmenu",o.setAttribute("role","menu"),o.setAttribute("aria-label","Card actions"),o.dataset.cardId=t,o.dataset.session=r;for(let n of pc){let i=e.createElement("button");if(i.type="button",i.className=n.danger?"tower-cmenu-item tower-cmenu-danger":"tower-cmenu-item",i.setAttribute("role","menuitem"),i.tabIndex=-1,i.dataset.menuAct=n.act,!r)i.setAttribute("aria-disabled","true"),i.title="No chat for this card";let c=e.createElementNS(di,"svg");c.setAttribute("class","ct-i"),c.setAttribute("viewBox","0 0 24 24"),c.setAttribute("fill","currentColor"),c.setAttribute("aria-hidden","true");let l=e.createElementNS(di,"path");l.setAttribute("d",uc[n.act]),c.appendChild(l);let d=e.createElement("span");d.textContent=n.label,i.append(c,d),o.appendChild(i)}return o}function Ei(e,t,r,o){let n=Math.max(8,o.width-r.width-8),i=Math.max(8,o.height-r.height-8);return{left:Math.min(Math.max(8,e),n),top:Math.min(Math.max(8,t),i)}}function _i(e,t,r){if(r<=0)return null;if(e==="ArrowDown")return t<0?0:(t+1)%r;if(e==="ArrowUp")return t<0?r-1:(t-1+r)%r;if(e==="Home")return 0;if(e==="End")return r-1;return null}function mi(e,t){return Math.hypot(e,t)>8}var w,mt="page",O,er=!1,xi=!1,tr=!1,hi=!1,Et={},He=!0,Ge="board",q=null,le="",rr=null,Ao=null,Si=null,Ti=[],ee=!1,Do="repo-filter:v1",yi="older-chats:v1",ki="unread-only:v1",Ae=!1,vi="read-marks:v1",Qe=new Map,Mi="archived-marks:v1",Te=new Map;function gi(e){if(e.archivedAt)return!0;let t=Te.get(e.id);return t!==void 0&&t>=e.updatedAt}function Ai(e){if(!e||typeof e!=="object")return;for(let[t,r]of Object.entries(e))if(typeof r==="number"&&r>(Te.get(t)??-1))Te.set(t,r)}function wi(e){if(!e.length)return;let t=Date.now(),r={};for(let n of e){if(t>(Te.get(n)??-1))Te.set(n,t);r[n]=Te.get(n)}let o=[...Te].toSorted((n,i)=>i[1]-n[1]).slice(0,500);Te.clear();for(let[n,i]of o)Te.set(n,i);w.storage.set(Mi,Object.fromEntries(o)).catch(()=>{}),oe("POST","/archived-marks",{marks:r})}function Ii(e){let t=Qe.get(e.id);return!!e.unread&&!(t!==void 0&&t>=e.updatedAt)}function Co(e){if(!e||typeof e!=="object")return;for(let[t,r]of Object.entries(e))if(typeof r==="number"&&r>(Qe.get(t)??-1))Qe.set(t,r)}function fc(){let e=[...Qe].toSorted((t,r)=>r[1]-t[1]).slice(0,500);Qe.clear();for(let[t,r]of e)Qe.set(t,r);w.storage.set(vi,Object.fromEntries(e)).catch(()=>{})}var et=!1,ue="",bo="",$o=[],Li=new Map,ae=new Map,Ue=new Map,Ec=604800000,_t=[],D=Zs(),Ro=!1,ht=!1,de=null,ye=null,ie=null,Se=null;function Ui(e){mt=e;let t=document.getElementById("root");if(!t)return;O=t;let r=document.createElement("style");if(r.textContent=Us+bc,document.head.appendChild(r),w=no(),w.onAction(async(c)=>{if(c.kind!=="session"||c.action!=="export-session-json")return;let l=await Ni(c.sessionId);await w.toast({kind:"success",message:`Exported to ${l}`,copy:{text:l}})}),hi)return;hi=!0,O.addEventListener("click",sl),O.addEventListener("input",Qc),O.addEventListener("change",el),O.addEventListener("mouseover",Bc),O.addEventListener("mouseout",Fc),document.addEventListener("keydown",cl);let o=(c)=>bi(c.shiftKey),n={capture:!0,passive:!0};window.addEventListener("keydown",o,n),window.addEventListener("keyup",o,n),window.addEventListener("pointermove",o,n),window.addEventListener("pointerdown",o,n),window.addEventListener("blur",()=>bi(!1));let i=()=>Ho();window.addEventListener("scroll",i,!0),window.addEventListener("resize",i),_c(),w.onReady(Cc)}async function Ni(e){let t=await oe("POST","/export-session",{sessionId:e});if(t.status===200&&t.body?.ok)return String(t.body.path??"");throw Error(String(t.body?.error??"The export did not answer."))}var be=null,xo=null,ke=null,yo=0,te=null;function _c(){O.addEventListener("contextmenu",(e)=>{let t=e.target?.closest(".ct-card[data-card-id]");if(!t)return;e.preventDefault(),ft();let r=e.clientX===0&&e.clientY===0;ko(t,r?void 0:{x:e.clientX,y:e.clientY})}),O.addEventListener("pointerdown",(e)=>{if(e.pointerType!=="touch")return;let t=e.target,r=t?.closest(".ct-card[data-card-id]");if(!r||t?.closest("[data-act]"))return;ft();let{clientX:o,clientY:n}=e,i=r.dataset.cardId;ke={timer:window.setTimeout(()=>{ke=null;let l=O.querySelector(`.ct-card[data-card-id="${CSS.escape(i)}"]`);if(!l)return;yo=Date.now()+800,ko(l,{x:o,y:n})},ui),x:o,y:n,cardId:i}}),O.addEventListener("pointermove",(e)=>{if(ke&&mi(e.clientX-ke.x,e.clientY-ke.y))ft()}),O.addEventListener("pointerup",ft),O.addEventListener("pointercancel",ft),document.addEventListener("pointerdown",(e)=>{if(be&&!be.contains(e.target))Pe(!1)},!0),window.addEventListener("scroll",()=>Pe(!1),!0),window.addEventListener("resize",()=>Pe(!1)),window.addEventListener("blur",()=>Pe(!1))}function ft(){if(!ke)return;clearTimeout(ke.timer),ke=null}function ko(e,t){Pe(!1);let r=e.dataset.cardId,o=pi(r),n=fi(document,r,o);n.style.visibility="hidden",document.body.appendChild(n);let i=e.getBoundingClientRect(),c=t??{x:i.left,y:i.bottom+4},l=Ei(c.x,c.y,{width:n.offsetWidth,height:n.offsetHeight},{width:window.innerWidth,height:window.innerHeight});n.style.left=`${l.left}px`,n.style.top=`${l.top}px`,n.style.visibility="",n.addEventListener("click",(d)=>{let p=d.target?.closest("[data-menu-act]");if(p)Pi(p)}),be=n,xo=e,n.querySelector("[data-menu-act]")?.focus({focusVisible:!t})}function Pe(e){if(!be)return;be.remove(),be=null;let t=xo;if(xo=null,!e||!t)return;let r=t.dataset.cardId??"";(t.isConnected?t:O.querySelector(`.ct-card[data-card-id="${CSS.escape(r)}"]`))?.focus()}async function Pi(e){let t=be?.dataset.session??"",r=e.dataset.menuAct;if(Pe(!0),!t){re("This card has no chat in OpenChamber."),y();return}if(r==="rename"){Sc(t,mc(t));return}if(r==="archive"||r==="delete"){await Gi(t,r==="delete");return}if(r==="copy-session-id"){try{await w.writeClipboard(t),re(`Copied ${t}`)}catch{re(`Could not copy. Session ID: ${t}`)}y();return}try{let o=await Ni(t);try{await w.toast({kind:"success",message:`Exported to ${o}`,copy:{text:o}})}catch{re(`Exported to ${o}`),y()}}catch(o){re(o instanceof Error&&o.message?o.message:"Could not export the chat."),y()}}function mc(e){for(let t of ae.values()){let r=t.find((o)=>o.id===e);if(r)return r.title||""}return""}function hc(e,t){for(let[r,o]of ae){if(!o.some((n)=>n.id===e&&n.title!==t))continue;ae.set(r,o.map((n)=>n.id===e?{...n,title:t}:n))}}function Sc(e,t){te={sessionId:e,value:t,saving:!1,error:null},y();let r=O.querySelector('input[data-input="rename-title"]');r?.focus(),r?.select()}function vo(){te=null,y()}function Tc(e){return`<div class="ct-scrim" data-act="scrim"><div class="ct-sheet" role="dialog" aria-modal="true" tabindex="-1">${e}</div></div>`}function gc(){let e=te;if(!e)return"";return Tc(`<h2>${v("pencil")}Rename chat</h2><div class="ct-sheet-sub">The new title shows in OpenChamber.</div>
<label class="ct-field-title" for="tower-rename-title">Chat title</label>
<input class="ct-input tower-rename-input" id="tower-rename-title" data-input="rename-title" type="text" value="${_(e.value)}" spellcheck="false" autocomplete="off">
${e.error?`<div class="ct-note ct-note-err tower-rename-err" role="alert" style="margin:0.571429rem 0">${_(e.error)}</div>`:""}
<div class="ct-row"><button type="button" class="ct-btn" data-act="rename-cancel">Cancel</button><button type="button" class="ct-btn ct-primary" data-act="rename-save" ${e.saving||!e.value.trim()?"disabled":""}>${e.saving?"Saving…":"Save"}</button></div>`)}async function Hi(){let e=te;if(!e||e.saving)return;let t=e.value.trim();if(!t){e.error="Type a title for the chat.",y();return}e.saving=!0,e.error=null,y();let r=await oe("POST","/chat/rename",{sessionId:e.sessionId,title:t});if(te!==e)return;if(r.status===200&&r.body?.ok){hc(e.sessionId,t),te=null,re("✓ Chat renamed."),y();return}e.saving=!1,e.error=String(r.body?.message??"OpenChamber could not rename this chat."),y()}async function Gi(e,t){if(!e)return;let r=await oe("POST",t?"/chat/delete":"/chat/archive",{sessionId:e});if(r.status===200&&r.body?.ok){wi([e]);for(let[o,n]of ae)ae.set(o,n.filter((i)=>i.id!==e));if(q===`chat:${e}`)q=null;re(r.body.gone?"✓ Removed from the board.":t?"✓ Chat deleted in OpenChamber.":"✓ Chat archived in OpenChamber.")}else re(String(r.body?.message??`OpenChamber could not ${t?"delete":"archive"} this chat.`));y()}function Ac(e){if(!be)return!1;let t=[...be.querySelectorAll("[data-menu-act]")];if(e.key==="Escape"||e.key==="Tab")return e.preventDefault(),Pe(!0),!0;if(e.key==="Enter"||e.key===" "){let o=t.find((n)=>n===document.activeElement);if(!o)return!1;return e.preventDefault(),Pi(o),!0}let r=_i(e.key,t.indexOf(document.activeElement),t.length);if(r===null)return!1;return e.preventDefault(),t[r]?.focus(),!0}function bi(e){if(e===ee)return;ee=e,Di()}function Di(){if(!O)return;for(let e of O.querySelectorAll(".ct-archivebtn")){let t=ee?"Delete chat":"Archive chat";e.classList.toggle("ct-delete-armed",ee),e.title=t,e.setAttribute("aria-label",t),e.innerHTML=v(ee?"delete-bin-line":"archive-line")}for(let e of O.querySelectorAll('.ct-col-bulk[data-act="bulk-archive"]')){let t=e.closest(".ct-col-title"),r=t?.querySelector(".ct-col-name")?.textContent??"",o=Number(t?.querySelector(".ct-col-count")?.textContent??0),n=Xi(r,o,ee);if(e.classList.toggle("ct-delete-armed",ee),e.dataset.confirm=n.confirm,!e.classList.contains("ct-armed"))e.title=n.label,e.setAttribute("aria-label",n.label);e.innerHTML=v(ee?"delete-bin-line":"archive-line")}}var bc=`
.tower-cmenu { position: fixed; z-index: 70; min-width: 13rem; padding: 0.285714rem; display: flex; flex-direction: column; background: var(--ct-panel); color: var(--ct-fg); border: 0.071429rem solid var(--ct-border); border-radius: 0.857143rem; box-shadow: 0 0.571429rem 1.714286rem rgba(0, 0, 0, .5); font-family: var(--ct-font); }
.tower-cmenu-item { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 0.714286rem; width: 100%; padding: 0.5rem 0.714286rem; border-radius: 0.5rem; cursor: pointer; font-size: 0.928571rem; white-space: nowrap; }
.tower-cmenu-item .ct-i { width: 1.142857rem; height: 1.142857rem; color: var(--ct-muted); flex: none; }
/* Only a keyboard shows which item has focus; after a right-click or long press no item looks chosen. */
.tower-cmenu-item:focus { outline: none; }
.tower-cmenu-item:hover, .tower-cmenu-item:focus-visible { background: var(--ct-card2); }
.tower-cmenu-item.tower-cmenu-danger { color: var(--ct-err); }
.tower-cmenu-item.tower-cmenu-danger .ct-i { color: var(--ct-err); }
.tower-cmenu-item.tower-cmenu-danger:hover, .tower-cmenu-item.tower-cmenu-danger:focus-visible { background: color-mix(in srgb, var(--ct-err) 14%, transparent); }
.tower-cmenu-item[aria-disabled="true"] { color: var(--ct-muted); cursor: default; }
.tower-cmenu-item[aria-disabled="true"]:hover { background: transparent; }
.tower-rename-input { width: 100%; box-sizing: border-box; margin-top: 0.428571rem; }
.ct-card { -webkit-touch-callout: none; }
.tower-select { position:relative; display:inline-flex; align-items:center; }
.ct-bar .ct-input, .tower-select .ct-sel { height:2.285714rem; box-sizing:border-box; }
.tower-select .ct-sel { appearance:none; -webkit-appearance:none; padding:0 1.857143rem 0 0.642857rem; font-size:0.928571rem; }
.tower-select::after { content:""; position:absolute; right:0.642857rem; top:50%; width:0.428571rem; height:0.428571rem; border-right:0.071429rem solid var(--ct-muted); border-bottom:0.071429rem solid var(--ct-muted); transform:translateY(-65%) rotate(45deg); pointer-events:none; }
.tower-panel-top.tower-toprow { display:flex; }
/* The search spinner takes the place of the browser's clear button at the input's end, so
   showing it moves nothing. */
.tower-searchbox { position:relative; display:inline-flex; flex:1; min-width:10rem; }
.tower-searchbox .ct-search { flex:1; min-width:0; width:100%; }
.tower-search-spin { position:absolute; right:0.642857rem; top:50%; transform:translateY(-50%); display:inline-flex; color:var(--ct-muted); pointer-events:none; opacity:0; transition:opacity .12s ease; }
.tower-search-spin .ct-i { width:0.928571rem; height:0.928571rem; }
.tower-searching .tower-search-spin { opacity:1; }
/* The spinner stands in for the browser's clear button while it shows. */
.tower-searching .ct-search::-webkit-search-cancel-button { visibility:hidden; }
/* The board switch sets the height; the Unread chip matches it. */
.tower-toprow { display:inline-flex; align-items:stretch; gap:0.428571rem; }
.tower-unread { display:inline-flex; gap:0.214286rem; }
/* Nothing unread and the filter off: the chip takes the plain control colours. While the filter is
   on it stays yellow, so the filter is visible even at zero. */
button.ct-chip.ct-chip-unread.tower-unread-none { background:var(--ct-panel); border-color:var(--ct-border); color:var(--ct-muted); }
button.ct-chip.ct-chip-unread.tower-unread-none:hover { border-color:var(--ct-muted); color:var(--ct-fg); }
/* The Unread chip matches the height of the project picker and search beside it. */
.tower-unread > * { height:2.285714rem !important; min-height:0 !important; box-sizing:border-box; }
.tower-panel-empty { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:0.428571rem; padding:4.857143rem 0.857143rem 1.428571rem; color:var(--ct-muted); font-size:0.928571rem; line-height:1.45; }
/* Narrow frames give buttons a taller touch size; this one keeps the page's size. */
.tower-panel-empty .ct-btn { min-height:0; }
/* The extra top room puts the side panel's empty state level with the page's, which sits below the column headers. */
.tower-panel-empty b { color:var(--ct-fg); font-size:1.071429rem; font-weight:600; }
.ct-panel .ct-nextup { flex:1; display:flex; flex-direction:column; }
.tower-empty { display:flex; flex-direction:column; align-items:center; text-align:center; gap:0.428571rem; margin:2.857143rem auto 1.428571rem; max-width:32rem; padding:0 1rem; color:var(--ct-muted); font-size:0.928571rem; line-height:1.45; }
.tower-empty b { color:var(--ct-fg); font-size:1.071429rem; font-weight:600; }
.tower-empty-ico { display:inline-flex; width:2.285714rem; height:2.285714rem; align-items:center; justify-content:center; border-radius:50%; background:var(--ct-card2); color:var(--ct-accent); margin-bottom:0.142857rem; }
.tower-empty-ico .ct-i { width:1.142857rem; height:1.142857rem; }
.tower-empty-acts { display:flex; gap:0.428571rem; flex-wrap:wrap; justify-content:center; margin-top:0.285714rem; }
/* Updates wait while the pointer rests on the board, so cards never dodge a click. */
.tower-queue-ind { position:fixed; right:0.857143rem; bottom:0.857143rem; z-index:55; padding:0.285714rem 0.642857rem; border:0.071429rem solid var(--ct-border); border-radius:71.357143rem; background:var(--ct-panel); color:var(--ct-muted); font-size:0.785714rem; box-shadow:0 0.285714rem 0.857143rem rgba(0,0,0,.35); pointer-events:none; }
/* Just arrived shelf + tinted zone + arrival glow */
.tower-shelf { display:flex; flex-direction:column; gap:0.428571rem; padding:0.428571rem; border:0.071429rem dashed color-mix(in srgb, var(--ct-accent) 40%, var(--ct-border)); border-radius:0.785714rem; background:color-mix(in srgb, var(--ct-accent) 6%, transparent); }
.tower-shelf-head { display:flex; align-items:center; gap:0.428571rem; padding:0.071429rem 0.142857rem; }
.tower-shelf-title { display:inline-flex; align-items:center; gap:0.285714rem; color:var(--ct-accent); font-size:0.785714rem; font-weight:600; letter-spacing:.02em; }
.tower-shelf-title .ct-i { width:0.857143rem; height:0.857143rem; }
.tower-shelf-seen { all:unset; cursor:pointer; margin-left:auto; padding:0.142857rem 0.5rem; border:0.071429rem solid var(--ct-border); border-radius:71.357143rem; color:var(--ct-muted); font-size:0.785714rem; }
.tower-shelf-seen:hover { color:var(--ct-fg); border-color:var(--ct-muted); }
.tower-shelf-cards { display:flex; flex-direction:column; gap:0.5rem; }
.tower-arrived { display:flex; flex-direction:column; gap:0.214286rem; }
.tower-arrived > .ct-card { border-color:color-mix(in srgb, var(--ct-accent) 42%, var(--ct-border)); box-shadow:0 0 0 0.071429rem color-mix(in srgb, var(--ct-accent) 12%, transparent), 0 0 1.142857rem color-mix(in srgb, var(--ct-accent) 14%, transparent); }
.tower-arrived > .ct-card.tower-landed { animation:tower-land-pulse 700ms ease-out 1; }
.tower-arrival-pill { display:flex; align-items:center; gap:0.357143rem; padding:0 0.142857rem; font-size:0.785714rem; color:var(--ct-muted); min-height:1.285714rem; }
.tower-arrival-pill-text { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tower-arrival-age { margin-left:auto; opacity:.75; font-variant-numeric:tabular-nums; white-space:nowrap; }
.tower-earlier { display:flex; align-items:center; gap:0.428571rem; color:var(--ct-muted); font-size:0.785714rem; margin:0.142857rem 0 0; }
.tower-earlier::before, .tower-earlier::after { content:""; flex:1; height:0.071429rem; background:var(--ct-border); }
@keyframes tower-land-pulse { 0% { box-shadow:0 0 0 0.214286rem color-mix(in srgb, var(--ct-accent) 42%, transparent); } 100% { box-shadow:0 0 0 0.071429rem color-mix(in srgb, var(--ct-accent) 12%, transparent); } }
/* Departure ghost stubs: one dashed line, destination icon on the edge it moved toward. */
.tower-ghost { --tower-ghost-color:var(--ct-muted); position:relative; display:flex; align-items:center; gap:0.357143rem; min-height:1.5rem; padding:0.142857rem 0.428571rem; border:0.071429rem dashed var(--ct-border); border-radius:0.5rem; color:var(--ct-muted); font-size:0.75rem; cursor:default; overflow:hidden; transition:border-color .15s ease, opacity .15s ease; }
.tower-ghost-to-needs { --tower-ghost-color:var(--ct-warn); }
.tower-ghost-to-failed { --tower-ghost-color:var(--ct-err); }
.tower-ghost-to-working { --tower-ghost-color:var(--ct-info); }
.tower-ghost-to-done { --tower-ghost-color:var(--ct-ok); }
.tower-ghost-left { border-left:0.071429rem solid color-mix(in srgb, var(--tower-ghost-color) 45%, var(--ct-border)); padding-left:0.428571rem; }
.tower-ghost-right { border-right:0.071429rem solid color-mix(in srgb, var(--tower-ghost-color) 45%, var(--ct-border)); padding-right:0.428571rem; }
.tower-ghost-left:hover { border-left-color:color-mix(in srgb, var(--tower-ghost-color) 70%, var(--ct-border)); }
.tower-ghost-right:hover { border-right-color:color-mix(in srgb, var(--tower-ghost-color) 70%, var(--ct-border)); }
.tower-ghost-cue { display:inline-flex; align-items:center; gap:0.142857rem; flex:none; font-size:0.821429rem; line-height:1; }
.tower-ghost-cue .ct-i { width:0.857143rem; height:0.857143rem; }
.tower-ghost-arrow { font-weight:500; line-height:1; }
.tower-ghost-title { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tower-ghost-decay { position:absolute; left:0; bottom:0; height:0.071429rem; width:100%; background:color-mix(in srgb, var(--tower-ghost-color) 30%, transparent); transform-origin:left center; animation-name:tower-ghost-decay; animation-timing-function:linear; animation-fill-mode:forwards; }
.tower-ghost:hover .tower-ghost-decay { animation-play-state:paused; }
@keyframes tower-ghost-decay { from { transform:scaleX(1); } to { transform:scaleX(0); } }
/* Hover-linked ghost and arrived card pair */
.ct-cols.tower-spotlighting .ct-card:not(.tower-spot), .ct-cols.tower-spotlighting .tower-ghost:not(.tower-spot) { opacity:.55; }
.ct-card.tower-spot { box-shadow:0 0 0 0.142857rem color-mix(in srgb, var(--ct-accent) 65%, transparent); }
.tower-ghost.tower-spot { box-shadow:0 0 0 0.142857rem color-mix(in srgb, var(--ct-accent) 45%, transparent); border-color:color-mix(in srgb, var(--ct-accent) 55%, var(--ct-border)); }
.tower-connector { position:fixed; inset:0; width:100vw; height:100vh; pointer-events:none; z-index:35; }
.tower-connector path { fill:none; stroke:var(--ct-accent); stroke-width:1.4; stroke-dasharray:4 4; stroke-linecap:round; opacity:.65; }
@media (prefers-reduced-motion: reduce) {
  .tower-arrived > .ct-card.tower-landed, .tower-ghost-decay { animation:none; }
  .tower-arrived > .ct-card { animation:none; }
}
`;async function oe(e,t,r){try{let o=await w.serviceRequest({method:e,path:t,...r!==void 0?{body:JSON.stringify(r)}:{}}),n=o.body;if(typeof o.body==="string")try{n=JSON.parse(o.body)}catch{n=null}return He=!0,{status:o.status,body:n}}catch{return He=!1,{status:0,body:null}}}function Oc(e,t){let r=Et[e];return r===void 0||r===null||r===""?t:String(r)}function re(e){if(rr={message:e},Ao!=null)clearTimeout(Ao);Ao=window.setTimeout(()=>{rr=null,y()},3600)}function $i(){let e=typeof window<"u"&&window.innerWidth>0&&window.innerWidth<=600;return xi||e}function Mo(){return zs(er,Oc("default-view","board"))}function Oi(){let e=$i();if(e===er)return;if(er=e,!tr)Ge=Mo();y()}async function Cc(e){if(so({theme:e.theme,surface:e.surface},document.documentElement),xi=e.device?.formFactor==="phone",er=$i(),!Et||Object.keys(Et).length===0)Et=e.settings??{};if(!Ci)Ci=!0,tr=!1,Ge=Mo(),window.addEventListener("resize",Oi),window.setTimeout(Oi,0),w.onSettings((t)=>{if(Et=t??{},!tr)Ge=Mo();ge()}),w.onServiceEvent((t)=>{if(t.topic==="read-marks")Co(t.data?.marks),ge();if(t.topic==="archived-marks")Ai(t.data?.marks),ge();if(t.topic==="repo-filter"){let r=t.data?.value;if(typeof r==="string"&&r!==ue)ue=r,ge()}if(t.topic==="older-chats"){let r=t.data?.on;if(typeof r==="boolean"&&r!==et)sr(r,!1)}if(t.topic==="unread-only"){let r=t.data?.on;if(typeof r==="boolean"&&r!==Ae)Ae=r,ge()}}),O.addEventListener("focusout",(t)=>{if(t.target instanceof HTMLSelectElement&&or)window.setTimeout(()=>{if(or&&!Bi())y()},0)}),w.storage.get(Mi).then((t)=>{Ai(t),y()}).catch(()=>{}),w.storage.get(vi).then((t)=>{Co(t),y()}).catch(()=>{}),w.storage.get(ki).then((t)=>{if(t===!0)Go(!0,!1)}).catch(()=>{}),w.storage.get(yi).then((t)=>{if(t===!0)sr(!0,!1)}).catch(()=>{}),w.storage.get(Do).then((t)=>{if(typeof t==="string"&&t)ue=t,y()}).catch(()=>{}),Rc(),Ti.push(window.setInterval(()=>void Uo(),15000)),Ti.push(window.setInterval(()=>ge(),30000)),await Uo();y()}var Ci=!1;function Rc(){if(typeof w.onProjects!=="function")return;w.onProjects((e)=>{if(e.state!=="ready")return;$o=e.projects.map((o)=>({id:o.id,name:o.name,directory:o.directory})),xc();let t=e.projects.map((o)=>o.directory),r=JSON.stringify(t);if(r===bo)return;bo=r,oe("POST","/project-repos",{directories:t}).then((o)=>{if(r!==bo||o.status!==200||!Array.isArray(o.body?.projects))return;for(let n of o.body.projects)if(n.directory)Li.set(n.directory,n.commonDir??null);ge()})}).catch(()=>{})}function xc(){let e=typeof w.onSessions==="function"?new Set($o.map((t)=>t.id)):new Set;for(let[t,r]of Ue){if(e.has(t))continue;try{r()}catch{}Ue.delete(t),ae.delete(t)}for(let t of e){if(Ue.has(t))continue;Ue.set(t,()=>{}),w.onSessions(t,(r)=>{ae.set(t,r.sessions),dr(),ge()}).then((r)=>{if(Ue.has(t))Ue.set(t,r);else r()}).catch(()=>Ue.delete(t))}}function wo(e){return Li.get(e)||e}function Vo(e=new Map){let t=Date.now(),r=[...ae.values()].flat().filter((n)=>!gi(n)),o=[];for(let n of $o)for(let i of ae.get(n.id)??[]){if(i.parentId||gi(i))continue;let c={...i,activity:Bs(i.id,r)};if((c.activity==="idle"||c.activity==="unknown")&&!et&&!e.has(c.id)&&!Ii(c)&&t-c.updatedAt>Ec)continue;o.push({session:c,project:n})}return o}function Xo(e="",t=Vi()){let r=t.trim().toLowerCase(),o=r?yc(t):new Map,n=Xs(Fo()),i=[];for(let{session:c,project:l}of Vo(o)){if(e&&wo(l.directory)!==e)continue;let d=Fs({...c,unread:Ii(c)},l.name),p=n.get(wo(l.directory)),E=p?{...d,metaIconColor:p}:d;if(E.archive)E={...E,archive:{...E.archive,armed:ee}};if(r&&!`${E.title} ${E.meta} ${E.reason}`.toLowerCase().includes(r)){let x=o.get(c.id);if(!x)continue;E={...E,reason:x.snippet||`${x.matchCount} ${x.matchCount===1?"match":"matches"} in the chat`,reasonTone:"muted"}}i.push(E)}return i}var De={query:"",hits:new Map,available:!0},Qt=null,Io="";function ir(e){return e.trim().split(/\s+/).some((t)=>Array.from(t).length>=3)}function yc(e){return De.query===e.trim()?De.hits:new Map}function kc(e){let t=new Map;for(let o of ae.values())for(let n of o)t.set(n.id,n.parentId??null);let r=e;for(let o=0;o<20;o++){let n=t.get(r);if(!n)return r;r=n}return r}var Oo="";function Vi(){if(!ir(le))return Oo="","";if(Lo())return Oo;return Oo=le,le}function Lo(){let e=le.trim();return He&&ir(e)&&De.query!==e}function Bo(){if(Qt!=null)clearTimeout(Qt);let e=le.trim();if(!ir(e)){Io="",De={query:"",hits:new Map,available:De.available};return}Qt=window.setTimeout(()=>{Qt=null,vc(e)},250)}async function vc(e){Io=e;let t=await oe("GET",`/search?q=${encodeURIComponent(e)}`);if(Io!==e||le.trim()!==e)return;let r=new Map,o=t.status===200&&t.body?.available===!0;if(o&&Array.isArray(t.body.hits))for(let n of t.body.hits){if(typeof n.sessionId!=="string")continue;let i=kc(n.sessionId),c=r.get(i),l=(typeof n.matchCount==="number"?n.matchCount:1)+(c?.matchCount??0);r.set(i,{snippet:c?.snippet||(typeof n.snippet==="string"?n.snippet:""),matchCount:l})}De={query:e,hits:r,available:o},y()}async function Uo(){let e=He;if(await oe("GET","/health"),e!==He)y();if(!D.initialized)dr()}function Fo(){let e=new Map;for(let{project:t}of Vo()){let r=wo(t.directory);if(!e.has(r))e.set(r,t.name)}return[...e].map(([t,r])=>({key:t,name:r})).toSorted((t,r)=>t.name.localeCompare(r.name))}function ar(){return ue&&Fo().some((e)=>e.key===ue)?ue:""}function Xi(e,t,r){let o=`${t} ${t===1?"chat":"chats"} in ${e}`;return r?{label:`Delete all ${t} in ${e}`,confirm:`Delete all ${o}?`}:{label:`Archive all ${t} in ${e}`,confirm:`Archive all ${o}?`}}function $e(e){return Ks(e,{selected:q}).map((t)=>{let r=t.models.filter((i)=>i.archive).length;if(!r)return t;let o=t.models.filter(ur).length,n=o?[{act:"column-read",icon:"check-line",label:`Mark ${o} in ${t.title} as read`}]:[];return{...t,bulk:[...n,{act:"bulk-archive",icon:ee?"delete-bin-line":"archive-line",armed:ee,...Xi(t.title,r,ee)}]}})}function cr(){return zo(ar())}async function Mc(e,t){let r=$e(cr()).find((l)=>l.id===e),o=(r?.models??[]).filter((l)=>l.archive);if(!o.length)return;let n=0,i=0;for(let l of o){let d=l.id.replace(/^chat:/,""),p=await oe("POST",t?"/chat/delete":"/chat/archive",{sessionId:d});if(p.status===200&&p.body?.ok){wi([d]);for(let[E,x]of ae)ae.set(E,x.filter((M)=>M.id!==d));n++}else i++}if(q&&o.some((l)=>l.id===q))q=null;let c=t?"Deleted":"Archived";re(i?`${c} ${n}; ${i} could not be ${t?"deleted":"archived"}.`:`✓ ${c} ${n} ${n===1?"chat":"chats"} in ${r?.title??e}.`),y()}function wc(e){return($e(cr()).find((r)=>r.id===e)?.models??[]).filter(ur).map((r)=>r.id.replace(/^chat:/,""))}function Ic(){let e=$e(Xo("","")),t=(r)=>e.find((o)=>o.id===r)?.models.length??0;return{needs:t("needs"),failed:t("failed"),working:t("working")}}function Lc(e){if(e.id)return`#${CSS.escape(e.id)}`;for(let r of["data-setting-text","data-repo-text","data-repo-number","data-input","data-field","data-custom","data-repoint-text"]){let o=e.getAttribute(r);if(o!==null)return`[${r}="${CSS.escape(o)}"]`}let t=e.getAttribute("name");return t?`[name="${CSS.escape(t)}"]`:null}function Uc(){let e=document.activeElement;if(!e||!O.contains(e)||!e.matches("input, textarea, select"))return null;let t=Lc(e);if(!t)return null;let r=e.tagName,o=e,n=r!=="SELECT"&&!["checkbox","radio","button","submit"].includes(o.type);return{selector:t,text:n,value:n?e.value:void 0,start:n?o.selectionStart:null,end:n?o.selectionEnd:null}}function Nc(e){if(!e||!O)return;let t=O.querySelector(e.selector);if(!t)return;if(e.text&&e.value!==void 0&&t.value!==e.value)t.value=e.value;try{t.focus({preventScroll:!0})}catch{t.focus()}if(e.text&&e.start!=null&&typeof t.setSelectionRange==="function")try{t.setSelectionRange(e.start,e.end??e.start)}catch{}}function Pc(e){if(e.id)return`#${CSS.escape(e.id)}`;let t=e.tagName.toLowerCase(),r=[...e.classList].map((o)=>`.${CSS.escape(o)}`).join("");return t+r}function Hc(){let e={windowX:window.scrollX,windowY:window.scrollY,elements:[]};if(!O)return e;for(let t of O.querySelectorAll("*")){if(!t.scrollTop&&!t.scrollLeft)continue;let r=Pc(t),o=[...O.querySelectorAll(r)].indexOf(t);e.elements.push({selector:r,index:o,top:t.scrollTop,left:t.scrollLeft})}return e}function Gc(e){if(!O)return;for(let t of e.elements){let r=O.querySelectorAll(t.selector)[t.index];if(!r)continue;r.scrollTop=t.top,r.scrollLeft=t.left}if(e.windowX||e.windowY)window.scrollTo(e.windowX,e.windowY)}var or=!1;function Bi(){let e=document.activeElement;return!!O&&e instanceof HTMLSelectElement&&O.contains(e)}function Dc(){let e=new Map;if(!O)return e;for(let t of O.querySelectorAll("[data-card-id]")){let r=t.dataset.cardId;if(!r)continue;e.set(r,{rect:t.getBoundingClientRect(),column:t.closest("[data-col]")?.dataset.col??"",inShelf:!!t.closest(".tower-shelf")})}return e}function $c(){return typeof window<"u"&&typeof window.matchMedia==="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches}function Vc(e){if(!O||!e.size)return;let t=$c(),r=[];for(let o of O.querySelectorAll("[data-card-id]")){let n=o.dataset.cardId,i=n?e.get(n):null;if(!n||!i)continue;let c=o.getBoundingClientRect(),l=li({left:i.rect.left,top:i.rect.top,column:i.column,inShelf:i.inShelf},{left:c.left,top:c.top,column:o.closest("[data-col]")?.dataset.col??"",inShelf:!!o.closest(".tower-shelf")},t);if(l)r.push({el:o,plan:l})}for(let{el:o,plan:n}of r){if(n.landed)o.classList.add("tower-landed");if(typeof o.animate!=="function")continue;if(n.fade){o.animate([{opacity:0.35},{opacity:1}],{duration:140,easing:"ease-out"});continue}if(!n.translate)continue;let i=o.style.zIndex;if(n.raise)o.style.zIndex="20";let c=o.animate([{transform:`translate(${n.dx}px, ${n.dy}px)`},{transform:"translate(0, 0)"}],{duration:420,easing:"cubic-bezier(0.22, 1, 0.36, 1)"});if(n.raise){let l=()=>{if(o.style.zIndex==="20")o.style.zIndex=i};c.addEventListener("finish",l),c.addEventListener("cancel",l)}}}function y(){if(!O)return;if(Bi()){or=!0;return}if(or=!1,de){let i=Date.now()-de.started;D=go(D,de.id,i),de=null}ve(null);let e=mt==="panel"?qc():Wc(),t=Uc(),r=Hc(),o=Dc();O.innerHTML=e+Jc(),Nc(t),Gc(r),Vc(o),Di(),nl(),_t=[...O.querySelectorAll("[data-card-id]")].map((i)=>i.dataset.cardId),ht=!1,nr(),lr();let n=Ic().needs;if(mt==="page"&&n!==Si)Si=n,w.setBadge(n>0?n:null).catch(()=>{})}function jo(){return Ro&&mt==="page"&&Ge==="board"}function Fi(){ht=!0,nr()}function nr(){if(!O)return;let e=O.querySelector(".tower-queue-ind");if(ht&&jo()){if(!e)e=document.createElement("div"),e.className="tower-queue-ind",e.setAttribute("role","status"),e.setAttribute("aria-live","polite"),e.textContent="Updates waiting · move pointer away to refresh",O.appendChild(e)}else e?.remove()}function ge(){if(jo()){Fi();return}y()}function ji(e){if(e===Ro)return;if(Ro=e,!e&&ht)ht=!1,nr(),dr(),y();else nr()}function No(e){if(!(e instanceof Element))return null;return e.closest("[data-ghost-id], .ct-card[data-card-id]")}function Ki(e){if(e.dataset.ghostId)return{id:e.dataset.ghostId,kind:"ghost"};let t=e.dataset.cardId;if(!t||!pt(D,t))return null;return{id:t,kind:"card"}}function Po(){Se?.remove(),Se=null}function Ho(){if(!ie||!O){Po();return}let e=O.querySelector(`[data-ghost-id="${CSS.escape(ie)}"]`),t=O.querySelector(`.ct-card[data-card-id="${CSS.escape(ie)}"]`);if(!e||!t){Po();return}let r=e.dataset.ghostDirection==="left"?"left":"right",o=ci(e.getBoundingClientRect(),t.getBoundingClientRect(),r);if(!Se){Se=document.createElementNS("http://www.w3.org/2000/svg","svg"),Se.setAttribute("class","tower-connector"),Se.setAttribute("aria-hidden","true");let i=document.createElementNS("http://www.w3.org/2000/svg","path");Se.appendChild(i),document.body.appendChild(Se)}let n=Se.querySelector("path");if(n)n.setAttribute("d",o)}function ve(e){if(ie===e){if(e)Ho();return}if(ie){for(let o of O?.querySelectorAll(".tower-spot")??[])o.classList.remove("tower-spot");O?.querySelector(".ct-cols")?.classList.remove("tower-spotlighting")}if(Po(),ie=null,!e||!O)return;let t=O.querySelector(`[data-ghost-id="${CSS.escape(e)}"]`),r=O.querySelector(`.ct-card[data-card-id="${CSS.escape(e)}"]`);if(!t||!r)return;ie=e,O.querySelector(".ct-cols")?.classList.add("tower-spotlighting"),t.classList.add("tower-spot"),r.classList.add("tower-spot"),Ho()}function Xc(e){if(de?.id===e)return;if(Ko(),de={id:e,started:Date.now()},ye!=null)clearTimeout(ye),ye=null}function Ko(){if(!de)return;let{id:e,started:t}=de;de=null,D=go(D,e,Date.now()-t),lr()}function lr(){if(ye!=null)clearTimeout(ye),ye=null;let e=Date.now(),t=D.ghosts.filter((n)=>n.id!==de?.id);if(!t.length)return;let r=Math.min(...t.map((n)=>n.expiresAt)),o=Math.max(0,Math.min(r-e,2000000000));ye=window.setTimeout(()=>{ye=null;let n=Js(D,Date.now());if(n!==D){if(D=n,ie&&!pt(D,ie))ve(null);ge()}lr()},o)}function Bc(e){let t=e.target;if(!t)return;if(Jt(t))ji(!0);let r=t.closest("[data-ghost-id]");if(r?.dataset.ghostId)Xc(r.dataset.ghostId);else Ko();let o=No(t),n=o?Ki(o):null;ve(n?.id??null)}function Fc(e){let t=e.target;if(!t)return;let r=e.relatedTarget instanceof Element?e.relatedTarget:null;if(Jt(t)&&!Jt(r))ji(!1);let o=t.closest("[data-ghost-id]");if(o&&!(r&&r.closest("[data-ghost-id]")===o))Ko();if(No(t)){let i=r?No(r):null,c=i?Ki(i):null;if(c?.id!==ie)ve(c?.id??null)}}function jc(){if(He&&!De.available&&ir(le))return`<div class="ct-note ct-note-warn">OpenChamber's message search does not answer, so search matches chat titles only.</div>`;if(!He)return`<div class="ct-note ct-note-warn">The extension's service is not running, so archive, delete, mark read and export do not work. <button type="button" class="ct-btn ct-btn-sm ct-ghost" data-act="retry">Retry</button></div>`;return""}function Kc(){return`<div class="ct-seg" role="group" aria-label="View">${[{view:"board",label:"Board",iconName:"layout-column-line"},{view:"list",label:"List",iconName:"list-unordered"}].map((t)=>`<button type="button" data-act="view" data-view="${t.view}" aria-pressed="${Ge===t.view}">${v(t.iconName)}${t.label}</button>`).join("")}</div>`}async function sr(e,t=!0){if(et=e,t)w.storage.set(yi,e).catch(()=>{}),oe("POST","/older-chats",{on:e});dr(),y()}function Ri(){let e=Vi().trim(),t=!!e||!!ar(),r=et?"":'<button type="button" class="ct-btn ct-btn-sm ct-ghost" data-act="older-chats">Show older chats</button>';if(Wo()&&!t)return`<div class="tower-empty"><span class="tower-empty-ico">${v("sparkles")}</span><b>All caught up</b><span>Nothing unread.</span><div class="tower-empty-acts"><button type="button" class="ct-btn ct-btn-sm" data-act="unread-only">Show everything</button></div></div>`;if(t)return`<div class="tower-empty"><b>No chat matches</b><span>${e?`Nothing matches “${_(e)}”`:"Nothing in this repository"}${et?"":" among the recent chats"}.</span><div class="tower-empty-acts"><button type="button" class="ct-btn ct-btn-sm" data-act="clear-filters">Clear filters</button>${r}</div></div>`;return`<div class="tower-empty"><span class="tower-empty-ico">${v("chat-1-line")}</span><b>No chats yet</b><span>Start a chat in any project and it shows here.</span><div class="tower-empty-acts">${r}</div></div>`}function zc(){let e=Fo(),t=ar();return`<span class="tower-select"><select class="ct-sel" data-input="repo-filter" aria-label="Repository">${[{key:"",name:"All projects"},...e].map((r)=>`<option value="${_(r.key)}"${r.key===t?" selected":""}>${_(r.name)}</option>`).join("")}</select></span>`}function Wc(){let e=ar(),t=zo(e),r=Ge==="board"?ai($e(t),{transitions:ri(D,new Set(t.map((o)=>o.id))),now:Date.now(),selected:q})+(t.length?"":Ri()):Gs($e(t))+(t.length?"":Ri());return`<div class="ct-app ct-surface-page" data-surface="page">
  <header class="ct-top">
    <h1 class="ct-brand">${v("eye-line")}<span>Control Tower</span></h1>
    <span class="ct-sp"></span>
    ${Kc()}
  </header>
  <div class="ct-bar">
    <span class="tower-toprow">${zi(e)}</span>
    ${zc()}
    <span class="tower-searchbox${Lo()?" tower-searching":""}"><input class="ct-input ct-search" type="search" data-input="search" placeholder="Search chats, projects and messages…" aria-label="Search chats and messages" aria-busy="${Lo()}" value="${_(le)}"><span class="tower-search-spin" aria-hidden="true">${v("loader-4-line","ct-spin")}</span></span>
    <label class="ct-lbl" title="Also show idle chats older than a week"><input type="checkbox" data-input="older-chats" ${et?"checked":""}>Older chats</label>
  </div>
  ${jc()}
  <main>${r}</main>
</div>`}function zo(e="",t=!0){let r=new Map,o=new Map;for(let{session:i}of Vo()){let c=i.createdAt;r.set(`chat:${i.id}`,typeof c==="number"?c:0),o.set(`chat:${i.id}`,i.updatedAt??0)}let n=js(Xo(e),(i)=>({started:r.get(i.id)??0,updated:o.get(i.id)??0}));return t&&Wo()?n.filter(ur):n}function Zc(){return Xo("","").map((e)=>({id:e.id,title:e.title,column:ut(e)}))}function dr(){if(jo()){Fi();return}let e=Date.now(),t=Ys(D,Zc(),e);if(t===D)return;if(D=t,ie&&!pt(D,ie))ve(null);lr()}function ur(e){return!!e.chips?.some((t)=>t.kind==="unread")}function Wo(){return Ae}function zi(e){let t=zo(e,!1).filter(ur).length,r=Ae?"Show everything":"Show only unread";return`<span class="tower-unread"><button type="button" class="ct-chip ct-chip-unread${t||Ae?"":" tower-unread-none"}" data-act="unread-only" aria-pressed="${Ae}" title="${r}" aria-label="${r}">${v("sparkles")}<span>Unread</span><span class="ct-col-count">${t}</span></button></span>`}async function Go(e,t=!0){if(Ae=e,t)w.storage.set(ki,e).catch(()=>{}),oe("POST","/unread-only",{on:e});y()}function qc(){let e=cr(),t=$e(e),r=(l)=>t.find((d)=>d.id===l)?.models.length??0,o={needs:r("needs"),failed:r("failed"),working:r("working")},n=Ds(o),i=t.filter((l)=>l.models.length>0),c=i.length?i.map((l)=>{let d=l.id==="working"&&l.models.length>0?" ct-spin":"";return`<section class="ct-next-sec" data-col="${_(l.id)}"><h3 class="ct-col-title"><span class="ct-col-ico ${he(l.tone??"muted")}">${v(l.icon??"",d)}</span><span class="ct-col-name">${_(l.title)}</span>${ho(l,l.models.length)}</h3>${l.models.map((p)=>Yc(p)).join("")}</section>`}).join(""):Wo()?`<div class="tower-panel-empty"><span class="tower-empty-ico">${v("sparkles")}</span><b>All caught up</b><span>Nothing unread.</span><button type="button" class="ct-btn ct-btn-sm" data-act="unread-only">Show everything</button></div>`:`<div class="tower-panel-empty"><span class="tower-empty-ico">${v("chat-1-line")}</span><b>No chats yet</b><span>Start a chat in any project and it shows here.</span></div>`;return`<div class="ct-app ct-surface-panel" data-surface="panel">
  <div class="ct-panel">
    <div class="tower-panel-top tower-toprow">${zi("")}</div>
    <div class="ct-panel-line">${_(n)}</div>
    <div class="ct-nextup">${c}</div>
    <div class="ct-panel-line">${o.working} working · ${o.needs} needs you</div>
  </div>
</div>`}function Yc(e){return Je(e,{compact:!0,selected:q===e.id,snooze:!1})}function Jc(){let e="";if(te)e+=gc();if(rr)e+=`<div class="ct-toast" role="status">${_(rr.message)}</div>`;return e}function Qc(e){let t=e.target;if(t?.dataset?.input==="rename-title"){if(te){if(te.value=t.value,te.error)te.error=null;let r=O.querySelector('[data-act="rename-save"]');if(r)r.disabled=te.saving||!t.value.trim();O.querySelector(".tower-rename-err")?.remove()}return}if(t?.dataset?.input==="search")le=t.value,Bo(),y()}function el(e){let t=e.target;if(!t?.dataset)return;if(t instanceof HTMLSelectElement)t.blur();if(t.dataset.input==="older-chats"){sr(t.checked);return}if(t.dataset.input==="repo-filter")ue=t.value,w.storage.set(Do,ue).catch(()=>{}),oe("POST","/repo-filter",{value:ue}),y()}var ce=null,Ne=null;function tl(e){return`${e.dataset.act??""}:${e.dataset.id??""}`}function rl(e,t){if(!ce)return!1;if(Date.now()>ce.until)return ce=null,!1;return ce.key===`${e??""}:${t??""}`}function ol(e){let t=e.dataset.confirm;if(!t)return!1;let r=Date.now(),o=tl(e);if(ce&&ce.key===o&&ce.until>r){if(ce=null,Ne!=null)clearTimeout(Ne),Ne=null;return!1}if(ce={key:o,until:r+5000},Ne!=null)clearTimeout(Ne);return Ne=window.setTimeout(()=>{if(Ne=null,ce?.key===o&&Date.now()>=ce.until)ce=null,y()},5000),re(t+" Click the button again to confirm."),y(),!0}function nl(){if(!O)return;for(let e of O.querySelectorAll("[data-confirm]")){let t=rl(e.dataset.act,e.dataset.id);if(e.classList.toggle("ct-armed",t),t){let r=e.dataset.confirm??"";e.title=r,e.setAttribute("aria-label",`${r} Click again to confirm.`)}}}function sl(e){let t=e.target;if(!t)return;if(Date.now()<yo){yo=0,e.preventDefault();return}let r=t.closest("[data-act]"),o=t.closest("[data-card-id]");if(r){al(r,e);return}if(o)Wi(o.dataset.cardId)}async function Wi(e){q=e;let t=Qs(D,e);if(t!==D){if(D=t,ie===e)ve(null);if(!pt(D,e))ve(null);y()}if(e.startsWith("chat:"))await il(e.slice(5))}async function il(e){if(!e)return re("This card has no chat to open in OpenChamber."),y(),!1;try{if(mt==="page")try{return await w.openSurface("chat",{sessionId:e}),!0}catch{}return await w.openSession(e),!0}catch(t){let r=t instanceof Error?t.message:"",o=/not available|NO_SESSION|not found/i.test(r);return re(o?"This chat is not available in OpenChamber.":"Could not open the chat."+(r?" "+r:"")),y(),!1}}async function al(e,t){switch(e.dataset.act){case"view":{tr=!0,Ge=e.dataset.view==="list"?"list":"board",y();return}case"retry":{await Uo(),y();return}case"scrim":{if(t?.target===e)vo();return}case"rename-save":{await Hi();return}case"rename-cancel":{vo();return}case"archive-chat":{let o=String(e.dataset.id??"").replace(/^chat:/,"");if(!o)return;await Gi(o,ee||!!t?.shiftKey);return}case"bulk-archive":{if(ol(e))return;await Mc(String(e.dataset.id??""),ee||!!t?.shiftKey);return}case"mark-seen":{let o=String(e.dataset.id??""),n=ei(D,o);if(n!==D)D=n,ve(null),y();return}case"column-read":{let o=wc(String(e.dataset.id??""));if(!o.length)return;let n=await oe("POST","/chat/read",{sessionIds:o});if(n.status===200&&n.body?.ok){let i=new Set(o),c={};for(let l of ae.values())for(let d of l)if(i.has(d.id))c[d.id]=d.updatedAt;Co(c),fc(),oe("POST","/read-marks",{marks:c}),re(n.body.failed?`Marked ${n.body.read} read; ${n.body.failed} could not be marked.`:`✓ Marked ${n.body.read} as read.`)}else re(String(n.body?.message??"Could not mark the chats read. Check that OpenCode is running, then try again."));y();return}case"open-url":{let o=e.dataset.url;if(o)w.openUrl(o).catch(()=>{});return}case"older-chats":{await sr(!0);return}case"unread-only":{await Go(!Ae);return}case"clear-filters":{if(le="",Bo(),ue="",Ae)Go(!1);w.storage.set(Do,"").catch(()=>{}),oe("POST","/repo-filter",{value:""}),y();return}default:return}}function cl(e){let t=e.target,r=!!t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable);if(Ac(e))return;if(e.key==="Enter"&&t instanceof HTMLInputElement&&t.dataset.input==="rename-title"){e.preventDefault(),Hi();return}if(e.key==="ContextMenu"||e.shiftKey&&e.key==="F10"){let n=t?.closest(".ct-card[data-card-id]");if(n){e.preventDefault(),ko(n);return}}if(e.key==="Escape"){if(te){e.preventDefault(),vo();return}if(r&&t){t.blur();return}if(le)le="",Bo(),y();return}if(r||e.metaKey||e.ctrlKey||e.altKey)return;if(te)return;let o=e.key;if(o==="/"){e.preventDefault(),O.querySelector(".ct-search")?.focus();return}if(o==="j"||o==="ArrowDown"||o==="k"||o==="ArrowUp"){if(!_t.length)return;e.preventDefault();let n=q?_t.indexOf(q):-1,i=o==="j"||o==="ArrowDown"?Math.min(_t.length-1,n+1):Math.max(0,n<0?0:n-1);q=_t[i]??null,y();return}if(o==="Enter"&&q){e.preventDefault(),Wi(q);return}if(/^[1-4]$/.test(o)){let i=["needs","failed","working","done"][Number(o)-1],c=$e(cr()).find((l)=>l.id===i)?.models[0]?.id??null;if(c)q=c,y()}}Ui("panel");})();
