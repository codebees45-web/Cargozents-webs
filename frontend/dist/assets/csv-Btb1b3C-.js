import{j as w}from"./index-BaNIyd6p.js";/**
 * @license lucide-react v1.25.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const g=[["path",{d:"M12 15V3",key:"m9g1x1"}],["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["path",{d:"m7 10 5 5 5-5",key:"brsn70"}]],k=w("download",g),m="\uFEFF";function C(o){const t=String(o??"").replace(new RegExp(`^${m}`),""),c=[];let s=[],n="",l=!1,a=1,i=1;const d=()=>{s.push(n),n=""},u=()=>{d(),s.some(e=>e.trim()!=="")&&c.push({line:i,cells:s}),s=[]};for(let e=0;e<t.length;e+=1){const r=t[e];l?r==='"'?t[e+1]==='"'?(n+='"',e+=1):l=!1:(r===`
`&&(a+=1),n+=r):r==='"'&&n.trim()===""?(n="",l=!0):r===","?d():r==="\r"||r===`
`?(r==="\r"&&t[e+1]===`
`&&(e+=1),u(),a+=1,i=a):n+=r}return(n!==""||s.length)&&u(),{rows:c,unclosedQuote:l}}function L(o,t=[]){const{rows:c,unclosedQuote:s}=C(o);if(!c.length)return{headers:[],records:[],unknownHeaders:[],unclosedQuote:s};const n=e=>String(e).toLowerCase().replace(/[\s_-]+/g,""),l=new Map(t.map(e=>[n(e),e])),a=c[0].cells.map(e=>e.trim()),i=a.map(e=>l.get(n(e))||e),d=t.length?a.filter(e=>e&&!l.has(n(e))):[],u=c.slice(1).map(({line:e,cells:r})=>{const f={};return i.forEach((p,h)=>{p&&(f[p]=(r[h]??"").trim())}),{line:e,values:f}});return{headers:i,records:u,unknownHeaders:d,unclosedQuote:s}}const v=o=>{const t=o==null?"":String(o);return/[",\r\n]/.test(t)||/^\s|\s$/.test(t)?`"${t.replace(/"/g,'""')}"`:t};function R(o,t){return[o,...t].map(c=>c.map(v).join(",")).join(`\r
`)}function j(o,t){const c=new Blob([`${m}${o}`],{type:"text/csv;charset=utf-8;"}),s=URL.createObjectURL(c),n=document.createElement("a");n.href=s,n.download=t,document.body.appendChild(n),n.click(),n.remove(),URL.revokeObjectURL(s)}export{k as D,j as d,L as p,R as t};
