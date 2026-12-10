// SemVer precedence, including compact prereleases (beta1, rc1); build metadata does not order releases.
const parse=(v:string)=>{
 const m=/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(v.trim());
 if(!m)return null;const nums=m.slice(1,4).map(Number);if(nums.some(n=>!Number.isSafeInteger(n)))return null;
 const pre=m[4]?.split(".")??[];if(pre.some(p=>/^0[0-9]+$/.test(p)))return null;return {nums,pre};
};
export function olderThan(radio:string,latest:string):boolean {
 const a=parse(radio),b=parse(latest);if(!a||!b)return false;
 for(let i=0;i<3;i++)if(a.nums[i]!==b.nums[i])return a.nums[i]<b.nums[i];
 if(!a.pre.length||!b.pre.length)return !!a.pre.length&&!b.pre.length;
 for(let i=0;i<Math.max(a.pre.length,b.pre.length);i++){
  const x=a.pre[i],y=b.pre[i];if(x===undefined)return true;if(y===undefined)return false;if(x===y)continue;
  const xn=/^[0-9]+$/.test(x),yn=/^[0-9]+$/.test(y);
  if(xn&&yn)return x.length!==y.length?x.length<y.length:x<y;
  if(xn!==yn)return xn;return x<y;
 }
 return false;
}

/** Unknown version text cannot advertise a firmware capability. */
export function atLeast(version:string,minimum:string):boolean {
 return parse(version)!==null && parse(minimum)!==null && !olderThan(version,minimum);
}

/** True when `a` and `b` name the same version ("v0.9.7" and "0.9.7"); a missing or odd one never matches. */
export function sameVersion(a: string, b: string): boolean {
  return parse(a) !== null && parse(b) !== null && !olderThan(a, b) && !olderThan(b, a);
}
