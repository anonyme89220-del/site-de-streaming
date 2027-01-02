import{c as h,r as o,G as x,z as v,j as e,R as y}from"./index-DxAXVXtz.js";/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const j=h("ExternalLink",[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"M10 14 21 3",key:"gplh6r"}],["path",{d:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",key:"a6xqqp"}]]);/**
 * @license lucide-react v0.469.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=h("ShieldCheck",[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]]);function N({mode:a="vod",tmdb:s,type:n="movie",season:t=1,episode:c=1,lang:l="vf",slug:i,title:u="Lecteur vidéo"}){const[d,m]=o.useState(0),r=o.useMemo(()=>a==="tv"?x(i):v({tmdb:s,type:n,season:t,episode:c,lang:l}),[a,s,n,t,c,l,i,d]);return e.jsxs("div",{className:"player-shell",children:[e.jsx("div",{className:"player-frame",children:e.jsx("iframe",{src:r,title:u,allow:"autoplay; fullscreen; encrypted-media; picture-in-picture",allowFullScreen:!0,referrerPolicy:"strict-origin-when-cross-origin"},r)}),e.jsxs("div",{className:"player-toolbar",children:[e.jsxs("span",{className:"player-note",children:[e.jsx(f,{size:13})," Lecture sécurisée via Fluxora · sources S1 → S3 basculées automatiquement"]}),e.jsxs("div",{className:"player-actions",children:[e.jsxs("button",{className:"btn btn-mini",onClick:()=>m(p=>p+1),children:[e.jsx(y,{size:14})," Recharger le lecteur"]}),e.jsxs("a",{className:"btn btn-mini",href:r,target:"_blank",rel:"noreferrer",children:[e.jsx(j,{size:14})," Ouvrir en plein écran"]})]})]})]})}export{N as P};
