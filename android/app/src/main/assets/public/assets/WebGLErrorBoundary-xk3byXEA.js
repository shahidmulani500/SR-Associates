var o=Object.defineProperty;var s=(e,r,t)=>r in e?o(e,r,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[r]=t;var a=(e,r,t)=>s(e,typeof r!="symbol"?r+"":r,t);import{c as n}from"./index-Brrarc8Z.js";import{r as c}from"./react-vendor-COX6N9pT.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const m=n("Move3d",[["path",{d:"M5 3v16h16",key:"1mqmf9"}],["path",{d:"m5 19 6-6",key:"jh6hbb"}],["path",{d:"m2 6 3-3 3 3",key:"tkyvxa"}],["path",{d:"m18 16 3 3-3 3",key:"1d4glt"}]]);class i extends c.Component{constructor(){super(...arguments);a(this,"state",{hasError:!1})}static getDerivedStateFromError(){return{hasError:!0}}componentDidCatch(t){console.warn("3D scene fell back to 2D view:",t.message)}render(){return this.state.hasError?this.props.fallback:this.props.children}}export{m as M,i as W};
