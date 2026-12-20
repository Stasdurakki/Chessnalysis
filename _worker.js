import {publicSiteStatus,accountSuspension} from './_owner.js';
import {ROOM_ID_TABLE,roomIdentities} from './_identity.js';
import {matchAction,settleAccountRanked} from './_matchmaking.js';
import {accountAction,accountSchema,signedInAccount,unlockedOwner} from './_accounts.js';
/* Chessalytic online play — Pages advanced-mode Worker. */
const window={};
(()=>{var is=Object.defineProperty;var rs=(f,t,e)=>t in f?is(f,t,{enumerable:!0,configurable:!0,writable:!0,value:e}):f[t]=e;var y=(f,t,e)=>rs(f,typeof t!="symbol"?t+"":t,e);function ns(f){return f!==null?{comment:f,variations:[]}:{variations:[]}}function os(f,t,e,s,r){let n={move:f,variations:r};return t&&(n.suffix=t),e&&(n.nag=e),s!==null&&(n.comment=s),n}function as(...f){let[t,...e]=f,s=t;for(let r of e)r!==null&&(s.variations=[r,...r.variations],r.variations=[],s=r);return t}function ls(f,t){if(t.marker&&t.marker.comment){let e=t.root;for(;;){let s=e.variations[0];if(!s){e.comment=t.marker.comment;break}e=s}}return{headers:f,root:t.root,result:(t.marker&&t.marker.result)??void 0}}function fs(f,t){function e(){this.constructor=f}e.prototype=t.prototype,f.prototype=new e}function V(f,t,e,s){var r=Error.call(this,f);return Object.setPrototypeOf&&Object.setPrototypeOf(r,V.prototype),r.expected=t,r.found=e,r.location=s,r.name="SyntaxError",r}fs(V,Error);function _e(f,t,e){return e=e||" ",f.length>t?f:(t-=f.length,e+=e.repeat(t),f+e.slice(0,t))}V.prototype.format=function(f){var t="Error: "+this.message;if(this.location){var e=null,s;for(s=0;s<f.length;s++)if(f[s].source===this.location.source){e=f[s].text.split(/\r\n|\n|\r/g);break}var r=this.location.start,n=this.location.source&&typeof this.location.source.offset=="function"?this.location.source.offset(r):r,c=this.location.source+":"+n.line+":"+n.column;if(e){var h=this.location.end,u=_e("",n.line.toString().length," "),g=e[r.line-1],d=r.line===h.line?h.column:g.length+1,A=d-r.column||1;t+=`
 --> `+c+`
`+u+` |
`+n.line+" | "+g+`
`+u+" | "+_e("",r.column-1," ")+_e("",A,"^")}else t+=`
 at `+c}return t};V.buildMessage=function(f,t){var e={literal:function(g){return'"'+r(g.text)+'"'},class:function(g){var d=g.parts.map(function(A){return Array.isArray(A)?n(A[0])+"-"+n(A[1]):n(A)});return"["+(g.inverted?"^":"")+d.join("")+"]"},any:function(){return"any character"},end:function(){return"end of input"},other:function(g){return g.description}};function s(g){return g.charCodeAt(0).toString(16).toUpperCase()}function r(g){return g.replace(/\\/g,"\\\\").replace(/"/g,'\\"').replace(/\0/g,"\\0").replace(/\t/g,"\\t").replace(/\n/g,"\\n").replace(/\r/g,"\\r").replace(/[\x00-\x0F]/g,function(d){return"\\x0"+s(d)}).replace(/[\x10-\x1F\x7F-\x9F]/g,function(d){return"\\x"+s(d)})}function n(g){return g.replace(/\\/g,"\\\\").replace(/\]/g,"\\]").replace(/\^/g,"\\^").replace(/-/g,"\\-").replace(/\0/g,"\\0").replace(/\t/g,"\\t").replace(/\n/g,"\\n").replace(/\r/g,"\\r").replace(/[\x00-\x0F]/g,function(d){return"\\x0"+s(d)}).replace(/[\x10-\x1F\x7F-\x9F]/g,function(d){return"\\x"+s(d)})}function c(g){return e[g.type](g)}function h(g){var d=g.map(c),A,p;if(d.sort(),d.length>0){for(A=1,p=1;A<d.length;A++)d[A-1]!==d[A]&&(d[p]=d[A],p++);d.length=p}switch(d.length){case 1:return d[0];case 2:return d[0]+" or "+d[1];default:return d.slice(0,-1).join(", ")+", or "+d[d.length-1]}}function u(g){return g?'"'+r(g)+'"':"end of input"}return"Expected "+h(f)+" but "+u(t)+" found."};function hs(f,t){t=t!==void 0?t:{};var e={},s=t.grammarSource,r={pgn:Qe},n=Qe,c="[",h='"',u="]",g=".",d="O-O-O",A="O-O",p="0-0-0",E="0-0",$="$",T="{",F="}",le=";",fe="(",tt=")",Ae="1-0",$e="0-1",ke="1/2-1/2",st="*",he=/^[a-zA-Z]/,ye=/^[^"]/,X=/^[0-9]/,Te=/^[.]/,Pe=/^[a-zA-Z1-8\-=]/,it=/^[+#]/,we=/^[!?]/,Ne=/^[^}]/,Ie=/^[^\r\n]/,Oe=/^[ \t\r\n]/,rt=M("tag pair"),nt=N("[",!1),xe=N('"',!1),ot=N("]",!1),at=M("tag name"),ce=q([["a","z"],["A","Z"]],!1,!1),lt=M("tag value"),Ke=q(['"'],!0,!1),ft=M("move number"),ee=q([["0","9"]],!1,!1),ht=N(".",!1),Le=q(["."],!1,!1),ct=M("standard algebraic notation"),ut=N("O-O-O",!1),_t=N("O-O",!1),pt=N("0-0-0",!1),gt=N("0-0",!1),Me=q([["a","z"],["A","Z"],["1","8"],"-","="],!1,!1),dt=q(["+","#"],!1,!1),mt=M("suffix annotation"),Re=q(["!","?"],!1,!1),vt=M("NAG"),bt=N("$",!1),Et=M("brace comment"),St=N("{",!1),qe=q(["}"],!0,!1),Ct=N("}",!1),At=M("rest of line comment"),$t=N(";",!1),Fe=q(["\r",`
`],!0,!1),kt=M("variation"),yt=N("(",!1),Tt=N(")",!1),Pt=M("game termination marker"),wt=N("1-0",!1),Nt=N("0-1",!1),It=N("1/2-1/2",!1),Ot=N("*",!1),xt=M("whitespace"),De=q([" ","	","\r",`
`],!1,!1),Kt=function(i,a){return ls(i,a)},Lt=function(i){return Object.fromEntries(i)},Mt=function(i,a){return[i,a]},Rt=function(i,a){return{root:i,marker:a}},qt=function(i,a){return as(ns(i),...a.flat())},Ft=function(i,a,l,v,b){return os(i,a,l,v,b)},Dt=function(i){return i},Ut=function(i){return i.replace(/[\r\n]+/g," ")},Bt=function(i){return i.trim()},Qt=function(i){return i},jt=function(i,a){return{result:i,comment:a}},o=t.peg$currPos|0,G=[{line:1,column:1}],R=o,te=t.peg$maxFailExpected||[],_=t.peg$silentFails|0,Y;if(t.startRule){if(!(t.startRule in r))throw new Error(`Can't start parsing from rule "`+t.startRule+'".');n=r[t.startRule]}function N(i,a){return{type:"literal",text:i,ignoreCase:a}}function q(i,a,l){return{type:"class",parts:i,inverted:a,ignoreCase:l}}function Ht(){return{type:"end"}}function M(i){return{type:"other",description:i}}function Ue(i){var a=G[i],l;if(a)return a;if(i>=G.length)l=G.length-1;else for(l=i;!G[--l];);for(a=G[l],a={line:a.line,column:a.column};l<i;)f.charCodeAt(l)===10?(a.line++,a.column=1):a.column++,l++;return G[i]=a,a}function Be(i,a,l){var v=Ue(i),b=Ue(a),k={source:s,start:{offset:i,line:v.line,column:v.column},end:{offset:a,line:b.line,column:b.column}};return k}function m(i){o<R||(o>R&&(R=o,te=[]),te.push(i))}function Gt(i,a,l){return new V(V.buildMessage(i,a),i,a,l)}function Qe(){var i,a,l;return i=o,a=Wt(),l=zt(),i=Kt(a,l),i}function Wt(){var i,a,l;for(i=o,a=[],l=je();l!==e;)a.push(l),l=je();return l=K(),i=Lt(a),i}function je(){var i,a,l,v,b,k,Q;return _++,i=o,K(),f.charCodeAt(o)===91?(a=c,o++):(a=e,_===0&&m(nt)),a!==e?(K(),l=Vt(),l!==e?(K(),f.charCodeAt(o)===34?(v=h,o++):(v=e,_===0&&m(xe)),v!==e?(b=Yt(),f.charCodeAt(o)===34?(k=h,o++):(k=e,_===0&&m(xe)),k!==e?(K(),f.charCodeAt(o)===93?(Q=u,o++):(Q=e,_===0&&m(ot)),Q!==e?i=Mt(l,b):(o=i,i=e)):(o=i,i=e)):(o=i,i=e)):(o=i,i=e)):(o=i,i=e),_--,i===e&&_===0&&m(rt),i}function Vt(){var i,a,l;if(_++,i=o,a=[],l=f.charAt(o),he.test(l)?o++:(l=e,_===0&&m(ce)),l!==e)for(;l!==e;)a.push(l),l=f.charAt(o),he.test(l)?o++:(l=e,_===0&&m(ce));else a=e;return a!==e?i=f.substring(i,o):i=a,_--,i===e&&(a=e,_===0&&m(at)),i}function Yt(){var i,a,l;for(_++,i=o,a=[],l=f.charAt(o),ye.test(l)?o++:(l=e,_===0&&m(Ke));l!==e;)a.push(l),l=f.charAt(o),ye.test(l)?o++:(l=e,_===0&&m(Ke));return i=f.substring(i,o),_--,a=e,_===0&&m(lt),i}function zt(){var i,a,l;return i=o,a=He(),K(),l=ss(),l===e&&(l=null),K(),i=Rt(a,l),i}function He(){var i,a,l,v;for(i=o,a=ue(),a===e&&(a=null),l=[],v=Ge();v!==e;)l.push(v),v=Ge();return i=qt(a,l),i}function Ge(){var i,a,l,v,b,k,Q,se;if(i=o,K(),Zt(),K(),a=Jt(),a!==e){for(l=Xt(),l===e&&(l=null),v=[],b=We();b!==e;)v.push(b),b=We();for(b=K(),k=ue(),k===e&&(k=null),Q=[],se=Ve();se!==e;)Q.push(se),se=Ve();i=Ft(a,l,v,k,Q)}else o=i,i=e;return i}function Zt(){var i,a,l,v,b,k;for(_++,i=o,a=[],l=f.charAt(o),X.test(l)?o++:(l=e,_===0&&m(ee));l!==e;)a.push(l),l=f.charAt(o),X.test(l)?o++:(l=e,_===0&&m(ee));if(f.charCodeAt(o)===46?(l=g,o++):(l=e,_===0&&m(ht)),l!==e){for(v=K(),b=[],k=f.charAt(o),Te.test(k)?o++:(k=e,_===0&&m(Le));k!==e;)b.push(k),k=f.charAt(o),Te.test(k)?o++:(k=e,_===0&&m(Le));a=[a,l,v,b],i=a}else o=i,i=e;return _--,i===e&&(a=e,_===0&&m(ft)),i}function Jt(){var i,a,l,v,b,k;if(_++,i=o,a=o,f.substr(o,5)===d?(l=d,o+=5):(l=e,_===0&&m(ut)),l===e&&(f.substr(o,3)===A?(l=A,o+=3):(l=e,_===0&&m(_t)),l===e&&(f.substr(o,5)===p?(l=p,o+=5):(l=e,_===0&&m(pt)),l===e&&(f.substr(o,3)===E?(l=E,o+=3):(l=e,_===0&&m(gt)),l===e))))if(l=o,v=f.charAt(o),he.test(v)?o++:(v=e,_===0&&m(ce)),v!==e){if(b=[],k=f.charAt(o),Pe.test(k)?o++:(k=e,_===0&&m(Me)),k!==e)for(;k!==e;)b.push(k),k=f.charAt(o),Pe.test(k)?o++:(k=e,_===0&&m(Me));else b=e;b!==e?(v=[v,b],l=v):(o=l,l=e)}else o=l,l=e;return l!==e?(v=f.charAt(o),it.test(v)?o++:(v=e,_===0&&m(dt)),v===e&&(v=null),l=[l,v],a=l):(o=a,a=e),a!==e?i=f.substring(i,o):i=a,_--,i===e&&(a=e,_===0&&m(ct)),i}function Xt(){var i,a,l;for(_++,i=o,a=[],l=f.charAt(o),we.test(l)?o++:(l=e,_===0&&m(Re));l!==e;)a.push(l),a.length>=2?l=e:(l=f.charAt(o),we.test(l)?o++:(l=e,_===0&&m(Re)));return a.length<1?(o=i,i=e):i=a,_--,i===e&&(a=e,_===0&&m(mt)),i}function We(){var i,a,l,v,b;if(_++,i=o,K(),f.charCodeAt(o)===36?(a=$,o++):(a=e,_===0&&m(bt)),a!==e){if(l=o,v=[],b=f.charAt(o),X.test(b)?o++:(b=e,_===0&&m(ee)),b!==e)for(;b!==e;)v.push(b),b=f.charAt(o),X.test(b)?o++:(b=e,_===0&&m(ee));else v=e;v!==e?l=f.substring(l,o):l=v,l!==e?i=Dt(l):(o=i,i=e)}else o=i,i=e;return _--,i===e&&_===0&&m(vt),i}function ue(){var i;return i=es(),i===e&&(i=ts()),i}function es(){var i,a,l,v,b;if(_++,i=o,f.charCodeAt(o)===123?(a=T,o++):(a=e,_===0&&m(St)),a!==e){for(l=o,v=[],b=f.charAt(o),Ne.test(b)?o++:(b=e,_===0&&m(qe));b!==e;)v.push(b),b=f.charAt(o),Ne.test(b)?o++:(b=e,_===0&&m(qe));l=f.substring(l,o),f.charCodeAt(o)===125?(v=F,o++):(v=e,_===0&&m(Ct)),v!==e?i=Ut(l):(o=i,i=e)}else o=i,i=e;return _--,i===e&&(a=e,_===0&&m(Et)),i}function ts(){var i,a,l,v,b;if(_++,i=o,f.charCodeAt(o)===59?(a=le,o++):(a=e,_===0&&m($t)),a!==e){for(l=o,v=[],b=f.charAt(o),Ie.test(b)?o++:(b=e,_===0&&m(Fe));b!==e;)v.push(b),b=f.charAt(o),Ie.test(b)?o++:(b=e,_===0&&m(Fe));l=f.substring(l,o),i=Bt(l)}else o=i,i=e;return _--,i===e&&(a=e,_===0&&m(At)),i}function Ve(){var i,a,l,v;return _++,i=o,K(),f.charCodeAt(o)===40?(a=fe,o++):(a=e,_===0&&m(yt)),a!==e?(l=He(),l!==e?(K(),f.charCodeAt(o)===41?(v=tt,o++):(v=e,_===0&&m(Tt)),v!==e?i=Qt(l):(o=i,i=e)):(o=i,i=e)):(o=i,i=e),_--,i===e&&_===0&&m(kt),i}function ss(){var i,a,l;return _++,i=o,f.substr(o,3)===Ae?(a=Ae,o+=3):(a=e,_===0&&m(wt)),a===e&&(f.substr(o,3)===$e?(a=$e,o+=3):(a=e,_===0&&m(Nt)),a===e&&(f.substr(o,7)===ke?(a=ke,o+=7):(a=e,_===0&&m(It)),a===e&&(f.charCodeAt(o)===42?(a=st,o++):(a=e,_===0&&m(Ot))))),a!==e?(K(),l=ue(),l===e&&(l=null),i=jt(a,l)):(o=i,i=e),_--,i===e&&(a=e,_===0&&m(Pt)),i}function K(){var i,a;for(_++,i=[],a=f.charAt(o),Oe.test(a)?o++:(a=e,_===0&&m(De));a!==e;)i.push(a),a=f.charAt(o),Oe.test(a)?o++:(a=e,_===0&&m(De));return _--,a=e,_===0&&m(xt),i}if(Y=n(),t.peg$library)return{peg$result:Y,peg$currPos:o,peg$FAILED:e,peg$maxFailExpected:te,peg$maxFailPos:R};if(Y!==e&&o===f.length)return Y;throw Y!==e&&o<f.length&&m(Ht()),Gt(te,R<f.length?f.charAt(R):null,R<f.length?Be(R,R+1):Be(R,R))}var re=0xffffffffffffffffn;function pe(f,t){return(f<<t|f>>64n-t)&0xffffffffffffffffn}function Ye(f,t){return f*t&re}function cs(f){return function(){let t=BigInt(f&re),e=BigInt(f>>64n&re),s=Ye(pe(Ye(t,5n),7n),9n);return e^=t,t=(pe(t,24n)^e^e<<16n)&re,e=pe(e,37n),f=e<<64n|t,s}}var ae=cs(0xa187eb39cdcaed8f31c4b365b102e01en),us=Array.from({length:2},()=>Array.from({length:6},()=>Array.from({length:128},()=>ae()))),_s=Array.from({length:8},()=>ae()),ps=Array.from({length:16},()=>ae()),ge=ae(),I="w",L="b",P="p",Ee="n",ne="b",Z="r",B="q",w="k",de="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",W=class{constructor(t,e){y(this,"color");y(this,"from");y(this,"to");y(this,"piece");y(this,"captured");y(this,"promotion");y(this,"flags");y(this,"san");y(this,"lan");y(this,"before");y(this,"after");let{color:s,piece:r,from:n,to:c,flags:h,captured:u,promotion:g}=e,d=O(n),A=O(c);this.color=s,this.piece=r,this.from=d,this.to=A,this.san=t._moveToSan(e,t._moves({legal:!0})),this.lan=d+A,this.before=t.fen(),t._makeMove(e),this.after=t.fen(),t._undoMove(),this.flags="";for(let p in C)C[p]&h&&(this.flags+=j[p]);u&&(this.captured=u),g&&(this.promotion=g,this.lan+=g)}isCapture(){return this.flags.indexOf(j.CAPTURE)>-1}isPromotion(){return this.flags.indexOf(j.PROMOTION)>-1}isEnPassant(){return this.flags.indexOf(j.EP_CAPTURE)>-1}isKingsideCastle(){return this.flags.indexOf(j.KSIDE_CASTLE)>-1}isQueensideCastle(){return this.flags.indexOf(j.QSIDE_CASTLE)>-1}isBigPawn(){return this.flags.indexOf(j.BIG_PAWN)>-1}},x=-1,j={NORMAL:"n",CAPTURE:"c",BIG_PAWN:"b",EP_CAPTURE:"e",PROMOTION:"p",KSIDE_CASTLE:"k",QSIDE_CASTLE:"q",NULL_MOVE:"-"},Xe=["a8","b8","c8","d8","e8","f8","g8","h8","a7","b7","c7","d7","e7","f7","g7","h7","a6","b6","c6","d6","e6","f6","g6","h6","a5","b5","c5","d5","e5","f5","g5","h5","a4","b4","c4","d4","e4","f4","g4","h4","a3","b3","c3","d3","e3","f3","g3","h3","a2","b2","c2","d2","e2","f2","g2","h2","a1","b1","c1","d1","e1","f1","g1","h1"],C={NORMAL:1,CAPTURE:2,BIG_PAWN:4,EP_CAPTURE:8,PROMOTION:16,KSIDE_CASTLE:32,QSIDE_CASTLE:64,NULL_MOVE:128},Se={Event:"?",Site:"?",Date:"????.??.??",Round:"?",White:"?",Black:"?",Result:"*"},gs={WhiteTitle:null,BlackTitle:null,WhiteElo:null,BlackElo:null,WhiteUSCF:null,BlackUSCF:null,WhiteNA:null,BlackNA:null,WhiteType:null,BlackType:null,EventDate:null,EventSponsor:null,Section:null,Stage:null,Board:null,Opening:null,Variation:null,SubVariation:null,ECO:null,NIC:null,Time:null,UTCTime:null,UTCDate:null,TimeControl:null,SetUp:null,FEN:null,Termination:null,Annotator:null,Mode:null,PlyCount:null},ds={...Se,...gs},S={a8:0,b8:1,c8:2,d8:3,e8:4,f8:5,g8:6,h8:7,a7:16,b7:17,c7:18,d7:19,e7:20,f7:21,g7:22,h7:23,a6:32,b6:33,c6:34,d6:35,e6:36,f6:37,g6:38,h6:39,a5:48,b5:49,c5:50,d5:51,e5:52,f5:53,g5:54,h5:55,a4:64,b4:65,c4:66,d4:67,e4:68,f4:69,g4:70,h4:71,a3:80,b3:81,c3:82,d3:83,e3:84,f3:85,g3:86,h3:87,a2:96,b2:97,c2:98,d2:99,e2:100,f2:101,g2:102,h2:103,a1:112,b1:113,c1:114,d1:115,e1:116,f1:117,g1:118,h1:119},me={b:[16,32,17,15],w:[-16,-32,-17,-15]},ze={n:[-18,-33,-31,-14,18,33,31,14],b:[-17,-15,17,15],r:[-16,1,16,-1],q:[-17,-16,-15,1,17,16,15,-1],k:[-17,-16,-15,1,17,16,15,-1]},ms=[20,0,0,0,0,0,0,24,0,0,0,0,0,0,20,0,0,20,0,0,0,0,0,24,0,0,0,0,0,20,0,0,0,0,20,0,0,0,0,24,0,0,0,0,20,0,0,0,0,0,0,20,0,0,0,24,0,0,0,20,0,0,0,0,0,0,0,0,20,0,0,24,0,0,20,0,0,0,0,0,0,0,0,0,0,20,2,24,2,20,0,0,0,0,0,0,0,0,0,0,0,2,53,56,53,2,0,0,0,0,0,0,24,24,24,24,24,24,56,0,56,24,24,24,24,24,24,0,0,0,0,0,0,2,53,56,53,2,0,0,0,0,0,0,0,0,0,0,0,20,2,24,2,20,0,0,0,0,0,0,0,0,0,0,20,0,0,24,0,0,20,0,0,0,0,0,0,0,0,20,0,0,0,24,0,0,0,20,0,0,0,0,0,0,20,0,0,0,0,24,0,0,0,0,20,0,0,0,0,20,0,0,0,0,0,24,0,0,0,0,0,20,0,0,20,0,0,0,0,0,0,24,0,0,0,0,0,0,20],vs=[17,0,0,0,0,0,0,16,0,0,0,0,0,0,15,0,0,17,0,0,0,0,0,16,0,0,0,0,0,15,0,0,0,0,17,0,0,0,0,16,0,0,0,0,15,0,0,0,0,0,0,17,0,0,0,16,0,0,0,15,0,0,0,0,0,0,0,0,17,0,0,16,0,0,15,0,0,0,0,0,0,0,0,0,0,17,0,16,0,15,0,0,0,0,0,0,0,0,0,0,0,0,17,16,15,0,0,0,0,0,0,0,1,1,1,1,1,1,1,0,-1,-1,-1,-1,-1,-1,-1,0,0,0,0,0,0,0,-15,-16,-17,0,0,0,0,0,0,0,0,0,0,0,0,-15,0,-16,0,-17,0,0,0,0,0,0,0,0,0,0,-15,0,0,-16,0,0,-17,0,0,0,0,0,0,0,0,-15,0,0,0,-16,0,0,0,-17,0,0,0,0,0,0,-15,0,0,0,0,-16,0,0,0,0,-17,0,0,0,0,-15,0,0,0,0,0,-16,0,0,0,0,0,-17,0,0,-15,0,0,0,0,0,0,-16,0,0,0,0,0,0,-17],bs={p:1,n:2,b:4,r:8,q:16,k:32},Es="pnbrqkPNBRQK",Ze=[Ee,ne,Z,B],Ss=7,Cs=6,As=1,$s=0,ie={[w]:C.KSIDE_CASTLE,[B]:C.QSIDE_CASTLE},D={w:[{square:S.a1,flag:C.QSIDE_CASTLE},{square:S.h1,flag:C.KSIDE_CASTLE}],b:[{square:S.a8,flag:C.QSIDE_CASTLE},{square:S.h8,flag:C.KSIDE_CASTLE}]},ks={b:As,w:Cs},ve="--";function H(f){return f>>4}function J(f){return f&15}function et(f){return"0123456789".indexOf(f)!==-1}function O(f){let t=J(f),e=H(f);return"abcdefgh".substring(t,t+1)+"87654321".substring(e,e+1)}function z(f){return f===I?L:I}function Ce(f){let t=f.split(/\s+/);if(t.length!==6)return{ok:!1,error:"Invalid FEN: must contain six space-delimited fields"};let e=parseInt(t[5],10);if(isNaN(e)||e<=0)return{ok:!1,error:"Invalid FEN: move number must be a positive integer"};let s=parseInt(t[4],10);if(isNaN(s)||s<0)return{ok:!1,error:"Invalid FEN: half move counter number must be a non-negative integer"};if(!/^(-|[abcdefgh][36])$/.test(t[3]))return{ok:!1,error:"Invalid FEN: en-passant square is invalid"};if(/[^kKqQ-]/.test(t[2]))return{ok:!1,error:"Invalid FEN: castling availability is invalid"};if(!/^(w|b)$/.test(t[1]))return{ok:!1,error:"Invalid FEN: side-to-move is invalid"};let r=t[0].split("/");if(r.length!==8)return{ok:!1,error:"Invalid FEN: piece data does not contain 8 '/'-delimited rows"};for(let c=0;c<r.length;c++){let h=0,u=!1;for(let g=0;g<r[c].length;g++)if(et(r[c][g])){if(u)return{ok:!1,error:"Invalid FEN: piece data is invalid (consecutive number)"};h+=parseInt(r[c][g],10),u=!0}else{if(!/^[prnbqkPRNBQK]$/.test(r[c][g]))return{ok:!1,error:"Invalid FEN: piece data is invalid (invalid piece)"};h+=1,u=!1}if(h!==8)return{ok:!1,error:"Invalid FEN: piece data is invalid (too many squares in rank)"}}if(t[3][1]=="3"&&t[1]=="w"||t[3][1]=="6"&&t[1]=="b")return{ok:!1,error:"Invalid FEN: illegal en-passant square"};let n=[{color:"white",regex:/K/g},{color:"black",regex:/k/g}];for(let{color:c,regex:h}of n){if(!h.test(t[0]))return{ok:!1,error:`Invalid FEN: missing ${c} king`};if((t[0].match(h)||[]).length>1)return{ok:!1,error:`Invalid FEN: too many ${c} kings`}}return Array.from(r[0]+r[7]).some(c=>c.toUpperCase()==="P")?{ok:!1,error:"Invalid FEN: some pawns are on the edge rows"}:{ok:!0}}function ys(f,t){let e=f.from,s=f.to,r=f.piece,n=0,c=0,h=0;for(let u=0,g=t.length;u<g;u++){let d=t[u].from,A=t[u].to,p=t[u].piece;r===p&&e!==d&&s===A&&(n++,H(e)===H(d)&&c++,J(e)===J(d)&&h++)}return n>0?c>0&&h>0?O(e):h>0?O(e).charAt(1):O(e).charAt(0):""}function U(f,t,e,s,r,n=void 0,c=C.NORMAL){let h=H(s);if(r===P&&(h===Ss||h===$s))for(let u=0;u<Ze.length;u++){let g=Ze[u];f.push({color:t,from:e,to:s,piece:r,captured:n,promotion:g,flags:c|C.PROMOTION})}else f.push({color:t,from:e,to:s,piece:r,captured:n,flags:c})}function Je(f){let t=f.charAt(0);return t>="a"&&t<="h"?f.match(/[a-h]\d.*[a-h]\d/)?void 0:P:(t=t.toLowerCase(),t==="o"?w:t)}function be(f){return f.replace(/=/,"").replace(/[+#]?[?!]*$/,"")}var oe=class{constructor(t=de,{skipValidation:e=!1}={}){y(this,"_board",new Array(128));y(this,"_turn",I);y(this,"_header",{});y(this,"_kings",{w:x,b:x});y(this,"_epSquare",-1);y(this,"_halfMoves",0);y(this,"_moveNumber",0);y(this,"_history",[]);y(this,"_comments",{});y(this,"_castling",{w:0,b:0});y(this,"_hash",0n);y(this,"_positionCount",new Map);this.load(t,{skipValidation:e})}clear({preserveHeaders:t=!1}={}){this._board=new Array(128),this._kings={w:x,b:x},this._turn=I,this._castling={w:0,b:0},this._epSquare=x,this._halfMoves=0,this._moveNumber=1,this._history=[],this._comments={},this._header=t?this._header:{...ds},this._hash=this._computeHash(),this._positionCount=new Map,this._header.SetUp=null,this._header.FEN=null}load(t,{skipValidation:e=!1,preserveHeaders:s=!1}={}){let r=t.split(/\s+/);if(r.length>=2&&r.length<6){let h=["-","-","0","1"];t=r.concat(h.slice(-(6-r.length))).join(" ")}if(r=t.split(/\s+/),!e){let{ok:h,error:u}=Ce(t);if(!h)throw new Error(u)}let n=r[0],c=0;this.clear({preserveHeaders:s});for(let h=0;h<n.length;h++){let u=n.charAt(h);if(u==="/")c+=8;else if(et(u))c+=parseInt(u,10);else{let g=u<"a"?I:L;this._put({type:u.toLowerCase(),color:g},O(c)),c++}}this._turn=r[1],r[2].indexOf("K")>-1&&(this._castling.w|=C.KSIDE_CASTLE),r[2].indexOf("Q")>-1&&(this._castling.w|=C.QSIDE_CASTLE),r[2].indexOf("k")>-1&&(this._castling.b|=C.KSIDE_CASTLE),r[2].indexOf("q")>-1&&(this._castling.b|=C.QSIDE_CASTLE),this._epSquare=r[3]==="-"?x:S[r[3]],this._halfMoves=parseInt(r[4],10),this._moveNumber=parseInt(r[5],10),this._hash=this._computeHash(),this._updateSetup(t),this._incPositionCount()}fen({forceEnpassantSquare:t=!1}={}){let e=0,s="";for(let c=S.a8;c<=S.h1;c++){if(this._board[c]){e>0&&(s+=e,e=0);let{color:h,type:u}=this._board[c];s+=h===I?u.toUpperCase():u.toLowerCase()}else e++;c+1&136&&(e>0&&(s+=e),c!==S.h1&&(s+="/"),e=0,c+=8)}let r="";this._castling[I]&C.KSIDE_CASTLE&&(r+="K"),this._castling[I]&C.QSIDE_CASTLE&&(r+="Q"),this._castling[L]&C.KSIDE_CASTLE&&(r+="k"),this._castling[L]&C.QSIDE_CASTLE&&(r+="q"),r=r||"-";let n="-";if(this._epSquare!==x)if(t)n=O(this._epSquare);else{let c=this._epSquare+(this._turn===I?16:-16),h=[c+1,c-1];for(let u of h){if(u&136)continue;let g=this._turn;if(this._board[u]?.color===g&&this._board[u]?.type===P){this._makeMove({color:g,from:u,to:this._epSquare,piece:P,captured:P,flags:C.EP_CAPTURE});let d=!this._isKingAttacked(g);if(this._undoMove(),d){n=O(this._epSquare);break}}}}return[s,this._turn,r,n,this._halfMoves,this._moveNumber].join(" ")}_pieceKey(t){if(!this._board[t])return 0n;let{color:e,type:s}=this._board[t],r={w:0,b:1}[e],n={p:0,n:1,b:2,r:3,q:4,k:5}[s];return us[r][n][t]}_epKey(){return this._epSquare===x?0n:_s[this._epSquare&7]}_castlingKey(){let t=this._castling.w>>5|this._castling.b>>3;return ps[t]}_computeHash(){let t=0n;for(let e=S.a8;e<=S.h1;e++){if(e&136){e+=7;continue}this._board[e]&&(t^=this._pieceKey(e))}return t^=this._epKey(),t^=this._castlingKey(),this._turn==="b"&&(t^=ge),t}_updateSetup(t){this._history.length>0||(t!==de?(this._header.SetUp="1",this._header.FEN=t):(this._header.SetUp=null,this._header.FEN=null))}reset(){this.load(de)}get(t){return this._board[S[t]]}findPiece(t){let e=[];for(let s=S.a8;s<=S.h1;s++){if(s&136){s+=7;continue}!this._board[s]||this._board[s]?.color!==t.color||this._board[s].color===t.color&&this._board[s].type===t.type&&e.push(O(s))}return e}put({type:t,color:e},s){return this._put({type:t,color:e},s)?(this._updateCastlingRights(),this._updateEnPassantSquare(),this._updateSetup(this.fen()),!0):!1}_set(t,e){this._hash^=this._pieceKey(t),this._board[t]=e,this._hash^=this._pieceKey(t)}_put({type:t,color:e},s){if(Es.indexOf(t.toLowerCase())===-1||!(s in S))return!1;let r=S[s];if(t==w&&!(this._kings[e]==x||this._kings[e]==r))return!1;let n=this._board[r];return n&&n.type===w&&(this._kings[n.color]=x),this._set(r,{type:t,color:e}),t===w&&(this._kings[e]=r),!0}_clear(t){this._hash^=this._pieceKey(t),delete this._board[t]}remove(t){let e=this.get(t);return this._clear(S[t]),e&&e.type===w&&(this._kings[e.color]=x),this._updateCastlingRights(),this._updateEnPassantSquare(),this._updateSetup(this.fen()),e}_updateCastlingRights(){this._hash^=this._castlingKey();let t=this._board[S.e1]?.type===w&&this._board[S.e1]?.color===I,e=this._board[S.e8]?.type===w&&this._board[S.e8]?.color===L;(!t||this._board[S.a1]?.type!==Z||this._board[S.a1]?.color!==I)&&(this._castling.w&=-65),(!t||this._board[S.h1]?.type!==Z||this._board[S.h1]?.color!==I)&&(this._castling.w&=-33),(!e||this._board[S.a8]?.type!==Z||this._board[S.a8]?.color!==L)&&(this._castling.b&=-65),(!e||this._board[S.h8]?.type!==Z||this._board[S.h8]?.color!==L)&&(this._castling.b&=-33),this._hash^=this._castlingKey()}_updateEnPassantSquare(){if(this._epSquare===x)return;let t=this._epSquare+(this._turn===I?-16:16),e=this._epSquare+(this._turn===I?16:-16),s=[e+1,e-1];if(this._board[t]!==null||this._board[this._epSquare]!==null||this._board[e]?.color!==z(this._turn)||this._board[e]?.type!==P){this._hash^=this._epKey(),this._epSquare=x;return}let r=n=>!(n&136)&&this._board[n]?.color===this._turn&&this._board[n]?.type===P;s.some(r)||(this._hash^=this._epKey(),this._epSquare=x)}_attacked(t,e,s){let r=[];for(let n=S.a8;n<=S.h1;n++){if(n&136){n+=7;continue}if(this._board[n]===void 0||this._board[n].color!==t)continue;let c=this._board[n],h=n-e;if(h===0)continue;let u=h+119;if(ms[u]&bs[c.type]){if(c.type===P){if(h>0&&c.color===I||h<=0&&c.color===L)if(s)r.push(O(n));else return!0;continue}if(c.type==="n"||c.type==="k")if(s){r.push(O(n));continue}else return!0;let g=vs[u],d=n+g,A=!1;for(;d!==e;){if(this._board[d]!=null){A=!0;break}d+=g}if(!A)if(s){r.push(O(n));continue}else return!0}}return s?r:!1}attackers(t,e){return e?this._attacked(e,S[t],!0):this._attacked(this._turn,S[t],!0)}_isKingAttacked(t){let e=this._kings[t];return e===-1?!1:this._attacked(z(t),e)}hash(){return this._hash.toString(16)}isAttacked(t,e){return this._attacked(e,S[t])}isCheck(){return this._isKingAttacked(this._turn)}inCheck(){return this.isCheck()}isCheckmate(){return this.isCheck()&&this._moves().length===0}isStalemate(){return!this.isCheck()&&this._moves().length===0}isInsufficientMaterial(){let t={b:0,n:0,r:0,q:0,k:0,p:0},e=[],s=0,r=0;for(let n=S.a8;n<=S.h1;n++){if(r=(r+1)%2,n&136){n+=7;continue}let c=this._board[n];c&&(t[c.type]=c.type in t?t[c.type]+1:1,c.type===ne&&e.push(r),s++)}if(s===2)return!0;if(s===3&&(t[ne]===1||t[Ee]===1))return!0;if(s===t[ne]+2){let n=0,c=e.length;for(let h=0;h<c;h++)n+=e[h];if(n===0||n===c)return!0}return!1}isThreefoldRepetition(){return this._getPositionCount(this._hash)>=3}isDrawByFiftyMoves(){return this._halfMoves>=100}isDraw(){return this.isDrawByFiftyMoves()||this.isStalemate()||this.isInsufficientMaterial()||this.isThreefoldRepetition()}isGameOver(){return this.isCheckmate()||this.isDraw()}moves({verbose:t=!1,square:e=void 0,piece:s=void 0}={}){let r=this._moves({square:e,piece:s});return t?r.map(n=>new W(this,n)):r.map(n=>this._moveToSan(n,r))}_moves({legal:t=!0,piece:e=void 0,square:s=void 0}={}){let r=s?s.toLowerCase():void 0,n=e?.toLowerCase(),c=[],h=this._turn,u=z(h),g=S.a8,d=S.h1,A=!1;if(r)if(r in S)g=d=S[r],A=!0;else return[];for(let E=g;E<=d;E++){if(E&136){E+=7;continue}if(!this._board[E]||this._board[E].color===u)continue;let{type:$}=this._board[E],T;if($===P){if(n&&n!==$)continue;T=E+me[h][0],this._board[T]||(U(c,h,E,T,P),T=E+me[h][1],ks[h]===H(E)&&!this._board[T]&&U(c,h,E,T,P,void 0,C.BIG_PAWN));for(let F=2;F<4;F++)T=E+me[h][F],!(T&136)&&(this._board[T]?.color===u?U(c,h,E,T,P,this._board[T].type,C.CAPTURE):T===this._epSquare&&U(c,h,E,T,P,P,C.EP_CAPTURE))}else{if(n&&n!==$)continue;for(let F=0,le=ze[$].length;F<le;F++){let fe=ze[$][F];for(T=E;T+=fe,!(T&136);){if(!this._board[T])U(c,h,E,T,$);else{if(this._board[T].color===h)break;U(c,h,E,T,$,this._board[T].type,C.CAPTURE);break}if($===Ee||$===w)break}}}}if((n===void 0||n===w)&&(!A||d===this._kings[h])){if(this._castling[h]&C.KSIDE_CASTLE){let E=this._kings[h],$=E+2;!this._board[E+1]&&!this._board[$]&&!this._attacked(u,this._kings[h])&&!this._attacked(u,E+1)&&!this._attacked(u,$)&&U(c,h,this._kings[h],$,w,void 0,C.KSIDE_CASTLE)}if(this._castling[h]&C.QSIDE_CASTLE){let E=this._kings[h],$=E-2;!this._board[E-1]&&!this._board[E-2]&&!this._board[E-3]&&!this._attacked(u,this._kings[h])&&!this._attacked(u,E-1)&&!this._attacked(u,$)&&U(c,h,this._kings[h],$,w,void 0,C.QSIDE_CASTLE)}}if(!t||this._kings[h]===-1)return c;let p=[];for(let E=0,$=c.length;E<$;E++)this._makeMove(c[E]),this._isKingAttacked(h)||p.push(c[E]),this._undoMove();return p}move(t,{strict:e=!1}={}){let s=null;if(typeof t=="string")s=this._moveFromSan(t,e);else if(t===null)s=this._moveFromSan(ve,e);else if(typeof t=="object"){let n=this._moves();for(let c=0,h=n.length;c<h;c++)if(t.from===O(n[c].from)&&t.to===O(n[c].to)&&(!("promotion"in n[c])||t.promotion===n[c].promotion)){s=n[c];break}}if(!s)throw typeof t=="string"?new Error(`Invalid move: ${t}`):new Error(`Invalid move: ${JSON.stringify(t)}`);if(this.isCheck()&&s.flags&C.NULL_MOVE)throw new Error("Null move not allowed when in check");let r=new W(this,s);return this._makeMove(s),this._incPositionCount(),r}_push(t){this._history.push({move:t,kings:{b:this._kings.b,w:this._kings.w},turn:this._turn,castling:{b:this._castling.b,w:this._castling.w},epSquare:this._epSquare,halfMoves:this._halfMoves,moveNumber:this._moveNumber})}_movePiece(t,e){this._hash^=this._pieceKey(t),this._board[e]=this._board[t],delete this._board[t],this._hash^=this._pieceKey(e)}_makeMove(t){let e=this._turn,s=z(e);if(this._push(t),t.flags&C.NULL_MOVE){e===L&&this._moveNumber++,this._halfMoves++,this._turn=s,this._epSquare=x;return}if(this._hash^=this._epKey(),this._hash^=this._castlingKey(),t.captured&&(this._hash^=this._pieceKey(t.to)),this._movePiece(t.from,t.to),t.flags&C.EP_CAPTURE&&(this._turn===L?this._clear(t.to-16):this._clear(t.to+16)),t.promotion&&(this._clear(t.to),this._set(t.to,{type:t.promotion,color:e})),this._board[t.to].type===w){if(this._kings[e]=t.to,t.flags&C.KSIDE_CASTLE){let r=t.to-1,n=t.to+1;this._movePiece(n,r)}else if(t.flags&C.QSIDE_CASTLE){let r=t.to+1,n=t.to-2;this._movePiece(n,r)}this._castling[e]=0}if(this._castling[e]){for(let r=0,n=D[e].length;r<n;r++)if(t.from===D[e][r].square&&this._castling[e]&D[e][r].flag){this._castling[e]^=D[e][r].flag;break}}if(this._castling[s]){for(let r=0,n=D[s].length;r<n;r++)if(t.to===D[s][r].square&&this._castling[s]&D[s][r].flag){this._castling[s]^=D[s][r].flag;break}}if(this._hash^=this._castlingKey(),t.flags&C.BIG_PAWN){let r;e===L?r=t.to-16:r=t.to+16,!(t.to-1&136)&&this._board[t.to-1]?.type===P&&this._board[t.to-1]?.color===s||!(t.to+1&136)&&this._board[t.to+1]?.type===P&&this._board[t.to+1]?.color===s?(this._epSquare=r,this._hash^=this._epKey()):this._epSquare=x}else this._epSquare=x;t.piece===P?this._halfMoves=0:t.flags&(C.CAPTURE|C.EP_CAPTURE)?this._halfMoves=0:this._halfMoves++,e===L&&this._moveNumber++,this._turn=s,this._hash^=ge}undo(){let t=this._hash,e=this._undoMove();if(e){let s=new W(this,e);return this._decPositionCount(t),s}return null}_undoMove(){let t=this._history.pop();if(t===void 0)return null;this._hash^=this._epKey(),this._hash^=this._castlingKey();let e=t.move;this._kings=t.kings,this._turn=t.turn,this._castling=t.castling,this._epSquare=t.epSquare,this._halfMoves=t.halfMoves,this._moveNumber=t.moveNumber,this._hash^=this._epKey(),this._hash^=this._castlingKey(),this._hash^=ge;let s=this._turn,r=z(s);if(e.flags&C.NULL_MOVE)return e;if(this._movePiece(e.to,e.from),e.piece&&(this._clear(e.from),this._set(e.from,{type:e.piece,color:s})),e.captured)if(e.flags&C.EP_CAPTURE){let n;s===L?n=e.to-16:n=e.to+16,this._set(n,{type:P,color:r})}else this._set(e.to,{type:e.captured,color:r});if(e.flags&(C.KSIDE_CASTLE|C.QSIDE_CASTLE)){let n,c;e.flags&C.KSIDE_CASTLE?(n=e.to+1,c=e.to-1):(n=e.to-2,c=e.to+1),this._movePiece(c,n)}return e}pgn({newline:t=`
`,maxWidth:e=0}={}){let s=[],r=!1;for(let p in this._header)this._header[p]&&s.push(`[${p} "${this._header[p]}"]`+t),r=!0;r&&this._history.length&&s.push(t);let n=p=>{let E=this._comments[this.fen()];if(typeof E<"u"){let $=p.length>0?" ":"";p=`${p}${$}{${E}}`}return p},c=[];for(;this._history.length>0;)c.push(this._undoMove());let h=[],u="";for(c.length===0&&h.push(n(""));c.length>0;){u=n(u);let p=c.pop();if(!p)break;if(!this._history.length&&p.color==="b"){let E=`${this._moveNumber}. ...`;u=u?`${u} ${E}`:E}else p.color==="w"&&(u.length&&h.push(u),u=this._moveNumber+".");u=u+" "+this._moveToSan(p,this._moves({legal:!0})),this._makeMove(p)}if(u.length&&h.push(n(u)),h.push(this._header.Result||"*"),e===0)return s.join("")+h.join(" ");let g=function(){return s.length>0&&s[s.length-1]===" "?(s.pop(),!0):!1},d=function(p,E){for(let $ of E.split(" "))if($){if(p+$.length>e){for(;g();)p--;s.push(t),p=0}s.push($),p+=$.length,s.push(" "),p++}return g()&&p--,p},A=0;for(let p=0;p<h.length;p++){if(A+h[p].length>e&&h[p].includes("{")){A=d(A,h[p]);continue}A+h[p].length>e&&p!==0?(s[s.length-1]===" "&&s.pop(),s.push(t),A=0):p!==0&&(s.push(" "),A++),s.push(h[p]),A+=h[p].length}return s.join("")}header(...t){for(let e=0;e<t.length;e+=2)typeof t[e]=="string"&&typeof t[e+1]=="string"&&(this._header[t[e]]=t[e+1]);return this._header}setHeader(t,e){return this._header[t]=e??Se[t]??null,this.getHeaders()}removeHeader(t){return t in this._header?(this._header[t]=Se[t]||null,!0):!1}getHeaders(){let t={};for(let[e,s]of Object.entries(this._header))s!==null&&(t[e]=s);return t}loadPgn(t,{strict:e=!1,newlineChar:s=`\r?
`}={}){s!==`\r?
`&&(t=t.replace(new RegExp(s,"g"),`
`));let r=hs(t);this.reset();let n=r.headers,c="";for(let g in n)g.toLowerCase()==="fen"&&(c=n[g]),this.header(g,n[g]);if(!e)c&&this.load(c,{preserveHeaders:!0});else if(n.SetUp==="1"){if(!("FEN"in n))throw new Error("Invalid PGN: FEN tag must be supplied with SetUp tag");this.load(n.FEN,{preserveHeaders:!0})}let h=r.root;for(;h;){if(h.move){let g=this._moveFromSan(h.move,e);if(g==null)throw new Error(`Invalid move in PGN: ${h.move}`);this._makeMove(g),this._incPositionCount()}h.comment!==void 0&&(this._comments[this.fen()]=h.comment),h=h.variations[0]}let u=r.result;u&&Object.keys(this._header).length&&this._header.Result!==u&&this.setHeader("Result",u)}_moveToSan(t,e){let s="";if(t.flags&C.KSIDE_CASTLE)s="O-O";else if(t.flags&C.QSIDE_CASTLE)s="O-O-O";else{if(t.flags&C.NULL_MOVE)return ve;if(t.piece!==P){let r=ys(t,e);s+=t.piece.toUpperCase()+r}t.flags&(C.CAPTURE|C.EP_CAPTURE)&&(t.piece===P&&(s+=O(t.from)[0]),s+="x"),s+=O(t.to),t.promotion&&(s+="="+t.promotion.toUpperCase())}return this._makeMove(t),this.isCheck()&&(this.isCheckmate()?s+="#":s+="+"),this._undoMove(),s}_moveFromSan(t,e=!1){let s=be(t);if(e||(s==="0-0"?s="O-O":s==="0-0-0"&&(s="O-O-O")),s==ve)return{color:this._turn,from:0,to:0,piece:"k",flags:C.NULL_MOVE};let r=Je(s),n=this._moves({legal:!0,piece:r});for(let p=0,E=n.length;p<E;p++)if(s===be(this._moveToSan(n[p],n)))return n[p];if(e)return null;let c,h,u,g,d,A=!1;if(h=s.match(/([pnbrqkPNBRQK])?([a-h][1-8])x?-?([a-h][1-8])([qrbnQRBN])?/),h?(c=h[1],u=h[2],g=h[3],d=h[4],u.length==1&&(A=!0)):(h=s.match(/([pnbrqkPNBRQK])?([a-h]?[1-8]?)x?-?([a-h][1-8])([qrbnQRBN])?/),h&&(c=h[1],u=h[2],g=h[3],d=h[4],u.length==1&&(A=!0))),r=Je(s),n=this._moves({legal:!0,piece:c||r}),!g)return null;for(let p=0,E=n.length;p<E;p++)if(u){if((!c||c.toLowerCase()==n[p].piece)&&S[u]==n[p].from&&S[g]==n[p].to&&(!d||d.toLowerCase()==n[p].promotion))return n[p];if(A){let $=O(n[p].from);if((!c||c.toLowerCase()==n[p].piece)&&S[g]==n[p].to&&(u==$[0]||u==$[1])&&(!d||d.toLowerCase()==n[p].promotion))return n[p]}}else if(s===be(this._moveToSan(n[p],n)).replace("x",""))return n[p];return null}ascii(){let t=`   +------------------------+
`;for(let e=S.a8;e<=S.h1;e++){if(J(e)===0&&(t+=" "+"87654321"[H(e)]+" |"),this._board[e]){let s=this._board[e].type,n=this._board[e].color===I?s.toUpperCase():s.toLowerCase();t+=" "+n+" "}else t+=" . ";e+1&136&&(t+=`|
`,e+=8)}return t+=`   +------------------------+
`,t+="     a  b  c  d  e  f  g  h",t}perft(t){let e=this._moves({legal:!1}),s=0,r=this._turn;for(let n=0,c=e.length;n<c;n++)this._makeMove(e[n]),this._isKingAttacked(r)||(t-1>0?s+=this.perft(t-1):s++),this._undoMove();return s}setTurn(t){return this._turn==t?!1:(this.move("--"),!0)}turn(){return this._turn}board(){let t=[],e=[];for(let s=S.a8;s<=S.h1;s++)this._board[s]==null?e.push(null):e.push({square:O(s),type:this._board[s].type,color:this._board[s].color}),s+1&136&&(t.push(e),e=[],s+=8);return t}squareColor(t){if(t in S){let e=S[t];return(H(e)+J(e))%2===0?"light":"dark"}return null}history({verbose:t=!1}={}){let e=[],s=[];for(;this._history.length>0;)e.push(this._undoMove());for(;;){let r=e.pop();if(!r)break;t?s.push(new W(this,r)):s.push(this._moveToSan(r,this._moves())),this._makeMove(r)}return s}_getPositionCount(t){return this._positionCount.get(t)??0}_incPositionCount(){this._positionCount.set(this._hash,(this._positionCount.get(this._hash)??0)+1)}_decPositionCount(t){let e=this._positionCount.get(t)??0;e===1?this._positionCount.delete(t):this._positionCount.set(t,e-1)}_pruneComments(){let t=[],e={},s=r=>{r in this._comments&&(e[r]=this._comments[r])};for(;this._history.length>0;)t.push(this._undoMove());for(s(this.fen());;){let r=t.pop();if(!r)break;this._makeMove(r),s(this.fen())}this._comments=e}getComment(){return this._comments[this.fen()]}setComment(t){this._comments[this.fen()]=t.replace("{","[").replace("}","]")}deleteComment(){return this.removeComment()}removeComment(){let t=this._comments[this.fen()];return delete this._comments[this.fen()],t}getComments(){return this._pruneComments(),Object.keys(this._comments).map(t=>({fen:t,comment:this._comments[t]}))}deleteComments(){return this.removeComments()}removeComments(){return this._pruneComments(),Object.keys(this._comments).map(t=>{let e=this._comments[t];return delete this._comments[t],{fen:t,comment:e}})}setCastlingRights(t,e){for(let r of[w,B])e[r]!==void 0&&(e[r]?this._castling[t]|=ie[r]:this._castling[t]&=~ie[r]);this._updateCastlingRights();let s=this.getCastlingRights(t);return(e[w]===void 0||e[w]===s[w])&&(e[B]===void 0||e[B]===s[B])}getCastlingRights(t){return{[w]:(this._castling[t]&ie[w])!==0,[B]:(this._castling[t]&ie[B])!==0}}moveNumber(){return this._moveNumber}};window.ChessLib={Chess:oe,validateFen:Ce,SQUARES:Xe,WHITE:I,BLACK:L};})();
/**
 * @license
 * Copyright (c) 2025, Jeff Hlywa (jhlywa@gmail.com)
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice,
 *    this list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE
 * LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
 * CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
 * SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
 * INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
 * CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
 * ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
 * POSSIBILITY OF SUCH DAMAGE.
 */

const {Chess}=window.ChessLib;

const API='/api/online';
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CONTROLS=new Set(['0+0','1+0','3+2','5+0','5+3','10+0','15+10','30+0']);
const DAY=86400000;
const SCHEMA=`CREATE TABLE IF NOT EXISTS chessalytic_rooms (
 code TEXT PRIMARY KEY, host_hash TEXT NOT NULL, guest_hash TEXT,
 host_side TEXT NOT NULL CHECK(host_side IN ('w','b')), control TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('waiting','active','ended','cancelled')),
 moves TEXT NOT NULL DEFAULT '', turn TEXT NOT NULL DEFAULT 'w',
 white_ms INTEGER, black_ms INTEGER, increment_ms INTEGER NOT NULL DEFAULT 0,
 turn_since INTEGER, draw_offer TEXT, result TEXT, outcome TEXT,
 version INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
)`;
const SANDBOX_SCHEMA=`CREATE TABLE IF NOT EXISTS ca_sandbox_rooms (
 code TEXT PRIMARY KEY REFERENCES chessalytic_rooms(code) ON DELETE CASCADE,
 owner_id TEXT NOT NULL, start_fen TEXT NOT NULL, fun_rating INTEGER NOT NULL DEFAULT 2777,
 paused INTEGER NOT NULL DEFAULT 0, position_rev INTEGER NOT NULL DEFAULT 0,
 last_action TEXT NOT NULL DEFAULT 'Sandbox created'
)`;
let schemaPromise=null;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const error=(message,status=400,extra={})=>json({ok:false,error:message,...extra},status);
const side=(c)=>c==='w'?'White':'Black';
const other=(c)=>c==='w'?'b':'w';
function validCode(code){return typeof code==='string'&&/^[A-HJ-NP-Z2-9]{10}$/.test(code);}
function validToken(t){return typeof t==='string'&&/^[0-9a-f]{64}$/.test(t);}
async function tokenHash(token){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');}
function hostCode(hash){return Array.from({length:10},(_,i)=>ALPHABET[parseInt(hash.slice(i*2,i*2+2),16)&31]).join('');}
async function schema(db){if(!schemaPromise)schemaPromise=(async()=>{await db.prepare(SCHEMA).run();await db.prepare('CREATE INDEX IF NOT EXISTS chessalytic_rooms_expiry ON chessalytic_rooms(expires_at)').run();await db.prepare(ROOM_ID_TABLE).run();await db.prepare(SANDBOX_SCHEMA).run();})().catch(e=>{schemaPromise=null;throw e;});await schemaPromise;}
const readRoom=(db,code)=>db.prepare('SELECT r.*,s.code AS sandbox_code,s.owner_id AS sandbox_owner_id,s.start_fen,s.fun_rating,s.paused,s.position_rev,s.last_action FROM chessalytic_rooms r LEFT JOIN ca_sandbox_rooms s ON s.code=r.code WHERE r.code = ?').bind(code).first();
const colorOf=(r,h)=>r.host_hash===h?r.host_side:r.guest_hash===h?other(r.host_side):null;
function view(r,h,now=Date.now()){
 return {code:r.code,side:colorOf(r,h),isHost:r.host_hash===h,status:r.status,control:r.control,moves:r.moves?r.moves.split(' '):[],turn:r.turn,whiteMs:r.white_ms,blackMs:r.black_ms,incrementMs:r.increment_ms,turnSince:r.turn_since,serverNow:now,drawOffer:r.draw_offer,result:r.result,outcome:r.outcome,version:r.version,expiresAt:r.expires_at,...(r.sandbox_code?{sandbox:true,startFen:r.start_fen,funRating:r.fun_rating,paused:!!r.paused,positionRev:r.position_rev,lastAction:r.last_action}:{})};
}
const reply=(r,h)=>json({ok:true,room:view(r,h)});
function replay(r){
 const game=new Chess(r.start_fen||undefined);
 if(r.moves)for(const u of r.moves.split(' '))game.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
 return game;
}
function updateFields(r,fields,now=Date.now()){
 return {...fields,expires_at:now+(fields.status==='ended'||fields.status==='cancelled'?7:2)*DAY};
}
const MUTABLE=new Set(['guest_hash','status','moves','turn','white_ms','black_ms','turn_since','draw_offer','result','outcome','expires_at']);
async function cas(db,r,fields){
 const entries=Object.entries(fields);
 if(!entries.length||entries.some(([k])=>!MUTABLE.has(k)))throw new Error('invalid update');
 const query='UPDATE chessalytic_rooms SET '+entries.map(([k])=>k+' = ?').join(', ')+', version = version+1 WHERE code = ? AND version = ?';
 const result=await db.prepare(query).bind(...entries.map(([,v])=>v),r.code,r.version).run();
 return Number(result.meta?.changes||0)===1;
}
function finishFields(r,outcome,result,now,clock={}){
 return updateFields(r,{...clock,status:'ended',outcome,result,turn_since:null,draw_offer:null},now);
}
async function settleClock(db,r,now){
 if(r.status!=='active'||r.turn_since==null||r.white_ms==null)return r;
 const col=r.turn==='w'?'white_ms':'black_ms',remaining=Math.max(0,r[col]-Math.max(0,now-r.turn_since));
 if(remaining>0)return r;
 const game=replay(r),winner=other(r.turn),nonKing=game.board().flat().filter(p=>p&&p.color===winner&&p.type!=='k');
 const draw=!nonKing.length||game.isInsufficientMaterial();
 await cas(db,r,finishFields(r,draw?'1/2-1/2':winner==='w'?'1-0':'0-1',draw?'Draw on time · insufficient material':side(winner)+' wins on time',now,{[col]:0}));
 return await readRoom(db,r.code);
}
async function create(db,b,h,owner=null){
 if(!CONTROLS.has(b.control)||!['w','b','random'].includes(b.side))return error('Choose a valid time control and color.');
 const code=hostCode(h),now=Date.now();
 let row=await readRoom(db,code);
 if(row&&row.host_hash===h&&row.expires_at>now)return reply(row,h);
 if(row&&(row.expires_at>now||row.host_hash.startsWith('acct:')))return error('Room code collision. Try creating a new room.',409);
 await db.prepare("DELETE FROM chessalytic_rooms WHERE code IN (SELECT code FROM chessalytic_rooms WHERE expires_at <= ? AND host_hash NOT LIKE 'acct:%' LIMIT 50)").bind(now).run();
 if(row&&row.expires_at<=now)await db.prepare('DELETE FROM chessalytic_rooms WHERE code = ? AND expires_at <= ?').bind(code,now).run();
 const [mins,inc]=b.control.split('+').map(Number),ms=mins?mins*60000:null,hostSide=b.side==='random'?(crypto.getRandomValues(new Uint8Array(1))[0]&1?'w':'b'):b.side;
 const insert=db.prepare('INSERT OR IGNORE INTO chessalytic_rooms (code,host_hash,host_side,control,status,white_ms,black_ms,increment_ms,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(code,h,hostSide,b.control,'waiting',ms,ms,inc*1000,now,now+DAY);
 if(owner){
  // Insert both records together; an ordinary room can never be converted to a sandbox.
  await db.batch([insert,db.prepare('INSERT OR IGNORE INTO ca_sandbox_rooms(code,owner_id,start_fen) SELECT code,?,? FROM chessalytic_rooms WHERE code=? AND host_hash=? AND created_at=? AND status=\'waiting\' AND changes()=1').bind(owner.id,new Chess().fen(),code,h,now)]);
 }else await insert.run();
 row=await readRoom(db,code);
 return row?.host_hash===h?reply(row,h):error('Room could not be created. Try again.',409);
}
async function queryRoom(db,b,h){
 const code=String(b.code||'').toUpperCase();if(!validCode(code))return error('Enter a valid 10-character room code.');
 for(let attempt=0;attempt<4;attempt++){
  let r=await readRoom(db,code);const now=Date.now();
  if(!r||r.expires_at<=now)return error('This room was not found or has expired.',410);
  let c=colorOf(r,h);
  if(b.action==='join'){
   if(c)return reply(await settleClock(db,r,now),h);
   if(r.status!=='waiting'||r.guest_hash)return error('This room is full or no longer available.',409);
   if(r.sandbox_code&&b.sandboxConsent!==true)return error('This is an unrated sandbox. The host can change positions, clocks and cosmetic Elo. Join only if you agree.',409,{sandboxConsentRequired:true});
   const fields=updateFields(r,{guest_hash:h,status:'active',turn_since:r.white_ms==null||r.paused?null:now},now);
   if(await cas(db,r,fields))return reply(await readRoom(db,code),h);
   continue;
  }
  if(!c)return error('This room requires your original player session.',403);
  const settled=await settleClock(db,r,now);if(!settled)return error('Room expired.',410);r=settled;
  if(b.action==='state')return reply(r,h);
  if(b.action==='cancel'){
   if(r.status==='cancelled')return reply(r,h);
   if(r.status!=='waiting'||r.host_hash!==h)return error('Only the host can cancel a waiting room.',409,{room:view(r,h)});
   if(await cas(db,r,updateFields(r,{status:'cancelled',result:'Room cancelled',outcome:'*'},now)))return reply(await readRoom(db,code),h);continue;
  }
  if(r.status!=='active')return error('The game is not active.',409,{room:view(r,h)});
  if(!Number.isInteger(b.version)||b.version!==r.version)return error('Game changed. Your board has been synchronized.',409,{room:view(r,h)});
  let fields=null;
  const game=replay(r);
  // All timing decisions use server time, not browser clocks.
  const clockCol=r.turn==='w'?'white_ms':'black_ms';
  const clock=r.white_ms==null?{}:{[clockCol]:Math.max(0,r[clockCol]-Math.max(0,now-(r.turn_since??now)))};
  if(b.action==='move'){
   if(c!==r.turn)return error('It is not your turn.',409,{room:view(r,h)});
   if(typeof b.from!=='string'||typeof b.to!=='string'||!/^[a-h][1-8]$/.test(b.from)||!/^[a-h][1-8]$/.test(b.to)||b.promotion!=null&&(!['q','r','b','n'].includes(b.promotion)))return error('Invalid move.');
   let m;try{m=game.move({from:b.from,to:b.to,promotion:b.promotion||undefined});}catch(e){return error('Illegal move.',400,{room:view(r,h)});}
   if(!m)return error('Illegal move.',400,{room:view(r,h)});
   const u=m.from+m.to+(m.promotion||''),moves=r.moves?r.moves+' '+u:u;
   if(r.white_ms!=null&&!r.paused)clock[clockCol]+=r.increment_ms;
   fields=updateFields(r,{...clock,moves,turn:game.turn(),turn_since:r.white_ms==null||r.paused?null:now,draw_offer:r.draw_offer===other(c)?null:r.draw_offer},now);
   if(game.isCheckmate())fields={...fields,...finishFields(r,c==='w'?'1-0':'0-1',side(c)+' wins by checkmate',now,clock)};
   else if(game.isDraw()||game.history().length>=1000)fields={...fields,...finishFields(r,'1/2-1/2',game.isStalemate()?'Draw by stalemate':game.isInsufficientMaterial()?'Draw · insufficient material':game.isThreefoldRepetition()?'Draw by repetition':game.history().length>=1000?'Draw · room move limit':'Draw by move rule',now,clock)};
  }else if(b.action==='resign'){
   fields=finishFields(r,c==='w'?'0-1':'1-0',side(c)+' resigned',now,clock);
  }else if(b.action==='offer_draw'){
   if(r.draw_offer===c)return reply(r,h);
   if(r.draw_offer===other(c))return error('Accept or decline the opponent’s draw offer.',409,{room:view(r,h)});
   fields=updateFields(r,{draw_offer:c},now);
  }else if(b.action==='accept_draw'){
   if(r.draw_offer!==other(c))return error('There is no draw offer to accept.',409,{room:view(r,h)});
   fields=finishFields(r,'1/2-1/2','Draw by agreement',now,clock);
  }else if(b.action==='decline_draw'){
   if(r.draw_offer!==other(c))return error('There is no draw offer to decline.',409,{room:view(r,h)});
   fields=updateFields(r,{draw_offer:null},now);
  }else return error('Unknown online action.');
  if(await cas(db,r,fields))return reply(await readRoom(db,code),h);
  // Never apply a stale move/action to a changed position.
  const fresh=await readRoom(db,code);
  return error('Game changed. Your board has been synchronized.',409,fresh?{room:view(fresh,h)}:{});
 }
 return error('Room changed. Please try again.',409);
}
// The room's version guards both the metadata and board/clock changes.
async function sandboxAction(db,b,h,owner){
 if(!owner)return error('Unlock owner tools first.',403,{locked:true});
 const code=String(b.code||'').toUpperCase();
 if(!validCode(code))return error('Invalid sandbox code.');
 const now=Date.now();
 let r=await readRoom(db,code);
 if(!r||r.expires_at<=now||!r.sandbox_code||r.sandbox_owner_id!==owner.id||r.host_hash!==h)return error('Owner sandbox access required.',403);
 r=await settleClock(db,r,now);
 if(!['active','waiting'].includes(r.status))return error('Create a new sandbox to continue.',409,{room:view(r,h)});
 if(b.version!==r.version)return error('Sandbox changed. Refresh and try again.',409,{room:view(r,h)});
 let fen=r.start_fen,rating=r.fun_rating,paused=r.paused,rev=r.position_rev,moves=r.moves,turn=r.turn,draw=r.draw_offer;
 let white=r.white_ms,black=r.black_ms,label='';
 if(white!=null&&r.status==='active'&&r.turn_since!=null){const elapsed=Math.max(0,now-r.turn_since);if(turn==='w')white=Math.max(0,white-elapsed);else black=Math.max(0,black-elapsed);}
 if(b.action==='sandbox_position'){
  let game;try{
   if(typeof b.fen!=='string'||b.fen.length>120)throw Error();
   game=new Chess(b.fen);
   const opposite=game.turn()==='w'?'b':'w',king=game.board().flat().find(p=>p?.type==='k'&&p.color===opposite);
   if(!king||game.isAttacked(king.square,game.turn())||game.isGameOver())throw Error();
  }catch(e){return error('Choose a legal, playable FEN position.');}
  fen=game.fen();moves='';turn=game.turn();draw=null;rev++;label='Host changed the position';
 }else if(b.action==='sandbox_elo'){
  if(!Number.isInteger(b.rating)||b.rating<100||b.rating>9999)return error('Choose a cosmetic Elo from 100 to 9999.');
  rating=b.rating;label='Host updated Fun Elo';
 }else if(b.action==='sandbox_time'){
  if(white==null||!['w','b'].includes(b.side)||![-60000,-30000,-15000,15000,30000,60000].includes(b.delta))return error('Choose a timed game, player and time adjustment.');
  const clamp=v=>Math.max(1000,Math.min(3600000,v));
  if(b.side==='w')white=clamp(white+b.delta);else black=clamp(black+b.delta);
  label='Host '+(b.delta>0?'added ':'removed ')+Math.abs(b.delta/1000)+'s '+(b.delta>0?'to ':'from ')+side(b.side);
 }else if(b.action==='sandbox_pause'){
  if(white==null)return error('This game is untimed.');
  paused=paused?0:1;label=paused?'Host paused the clocks':'Host resumed the clocks';
 }else if(b.action==='sandbox_reset_clocks'){
  if(white==null)return error('This game is untimed.');
  white=black=Number(r.control.split('+')[0])*60000;label='Host reset both clocks';
 }else return error('Unknown sandbox action.');
 const since=r.status==='active'&&white!=null&&!paused?now:null;
 const result=await db.batch([
  db.prepare('UPDATE ca_sandbox_rooms SET start_fen=?,fun_rating=?,paused=?,position_rev=?,last_action=? WHERE code=? AND owner_id=? AND EXISTS(SELECT 1 FROM chessalytic_rooms WHERE code=? AND version=?)').bind(fen,rating,paused,rev,label,code,owner.id,code,r.version),
  db.prepare('UPDATE chessalytic_rooms SET moves=?,turn=?,white_ms=?,black_ms=?,turn_since=?,draw_offer=?,version=version+1,expires_at=? WHERE code=? AND version=?').bind(moves,turn,white,black,since,draw,now+2*DAY,code,r.version)
 ]);
 const fresh=await readRoom(db,code);
 return Number(result[0].meta?.changes)===1&&Number(result[1].meta?.changes)===1?reply(fresh,h):error('Sandbox changed. Try again.',409,{room:view(fresh,h)});
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  // The Pages static binding serves all existing files; only the multiplayer API uses D1.
  if(url.pathname!==API)return env.ASSETS.fetch(request);
  if(request.method!=='POST')return error('Use POST for online play.',405);
  const origin=request.headers.get('Origin');
  if(origin&&origin!==url.origin)return error('Cross-origin request denied.',403);
  if(!request.headers.get('Content-Type')?.includes('application/json'))return error('JSON request required.',415);
  if(Number(request.headers.get('Content-Length')||0)>4096)return error('Request too large.',413);
  let b;try{const raw=await request.text();if(raw.length>4096)return error('Request too large.',413);b=JSON.parse(raw);}catch(e){return error('Invalid request.');}
  if(!b||typeof b!=='object'||Array.isArray(b))return error('Invalid request.');
  if(!env.CHESS_DB)return error('Online play is not configured on this deployment. The site owner needs to bind CHESS_DB.',503);
  try{
   if(typeof b.action==='string'&&b.action.startsWith('account_')){
    if(origin!==url.origin)return error('Same-origin request required.',403);
    if(b.action==='account_me'){await schema(env.CHESS_DB);await settleAccountRanked(env.CHESS_DB,request,{readRoom,settleClock,view,queryRoom});}
    return await accountAction(env.CHESS_DB,request,b,env.AUTH_PEPPER);
   }
   if(b.action==='site_status'){
    if(origin!==url.origin)return error('Same-origin request required.',403);
    await accountSchema(env.CHESS_DB);
    const account=await signedInAccount(env.CHESS_DB,request);
    return json({ok:true,site:await publicSiteStatus(env.CHESS_DB),suspension:await accountSuspension(env.CHESS_DB,account?.id)});
   }
   await schema(env.CHESS_DB);
   if(b.ranked===true||typeof b.action==='string'&&b.action.startsWith('rank_')){
    if(origin!==url.origin)return error('Same-origin request required.',403);
    return await matchAction(env.CHESS_DB,request,b,{readRoom,settleClock,view,queryRoom});
   }
   if(b.action==='health')return json({ok:true,service:'Chessalytic Online',version:1});
   if(!validToken(b.token))return error('Invalid player session.',401);
   const h=await tokenHash(b.token);
   await accountSchema(env.CHESS_DB);
   const funAction=typeof b.action==='string'&&b.action.startsWith('sandbox_'),funCreate=b.action==='create'&&b.sandbox===true;
   let owner=null;
   if(funAction||funCreate){
    if(origin!==url.origin)return error('Same-origin request required.',403);
    owner=await unlockedOwner(env.CHESS_DB,request);
    if(!owner)return error('Unlock owner tools first.',403,{locked:true});
   }
   const response=funAction?await sandboxAction(env.CHESS_DB,b,h,owner):b.action==='create'?await create(env.CHESS_DB,b,h,owner):await queryRoom(env.CHESS_DB,b,h);
   const payload=await response.json();
   if(payload.room?.side){
    // Only a successfully authenticated room participant can associate their signed-in identity.
    // Pin the original identity; never let a later login or request body impersonate another person.
    if(response.ok&&['create','join'].includes(b.action)){
     const account=await signedInAccount(env.CHESS_DB,request);
     await env.CHESS_DB.prepare('INSERT OR IGNORE INTO ca_room_identities(code,side,account_id) VALUES(?,?,?)').bind(payload.room.code,payload.room.side,account?.id||null).run();
    }
    payload.room.players=await roomIdentities(env.CHESS_DB,payload.room.code);
   }
   return json(payload,response.status);
  }catch(e){return error('Online service temporarily unavailable. Please retry.',503);}
 }
};
