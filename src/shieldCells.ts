// Both the gauntlet and the outer shield use the same etched edges. The
// second channel is constant within a tile so cells can fail independently.
export const shieldCells = `
  vec2 shieldCells(vec2 st) {
    vec2 size=vec2(1.,1.73205);
    vec2 a=mod(st,size)-size*.5, b=mod(st+size*.5,size)-size*.5;
    vec2 p=dot(a,a)<dot(b,b)?a:b;
    vec2 h=abs(p);
    float edge=max(h.x,dot(h,vec2(.5,.866025)));
    float aa=clamp(fwidth(edge)*.55,.018,.13);
    float line=smoothstep(.467-aa,.467+aa,edge);
    vec2 id=floor((st-p)*2.+.5);
    float noise=fract(52.982*fract(dot(id,vec2(.06711,.00584))));
    return vec2(line,noise);
  }`
