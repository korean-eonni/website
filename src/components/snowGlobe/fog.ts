// Живий туман усередині кулі (WebGL). Якщо WebGL немає — нічого не малює, лишається звичайна заливка кулі.
export type Fog = { start(): void; stop(): void; pause(): void; resume(): void; stir(): void }

const FRAG = `precision mediump float;uniform vec2 R;uniform float T,S;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<4;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}
 void main(){vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;float r=length(uv);
  float t=T*.06;vec2 p=uv*1.5;
  float ang=S*1.8*exp(-r*1.5);p=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*p;
  vec2 q=vec2(fbm(p+vec2(0.,t)),fbm(p+vec2(5.2,1.3)-t));
  vec2 w=vec2(fbm(p+3.*q+vec2(1.7,9.2)+t*1.3),fbm(p+3.*q+vec2(8.3,2.8)-t));
  float f=fbm(p+3.5*w);
  float rid=1.-abs(2.*fbm(p*1.3+2.8*w+vec2(t*.7,-t))-1.);rid=pow(rid,3.5)*smoothstep(.25,.7,f);
  vec3 deep=vec3(.22,.13,.52),mid=vec3(.47,.34,.84),lil=vec3(.78,.68,.97),ice=vec3(.60,.74,.98),wh=vec3(1.,.98,1.);
  vec3 c=mix(deep,mid,smoothstep(.15,.55,f));
  c=mix(c,lil,smoothstep(.5,.85,f)*.8);
  c=mix(c,ice,smoothstep(.5,1.,length(w))*.45);
  c=mix(c,wh,rid*.75);
  c+=vec3(.95,.9,1.)*exp(-r*r*14.)*.3;
  c*=1.-smoothstep(.3,.52,r)*.25;
  float a=.97*smoothstep(.52,.40,r);
  gl_FragColor=vec4(c,a);}`

export function makeFog(cv: HTMLCanvasElement | null, lite: boolean): Fog {
  const noop: Fog = { start() {}, stop() {}, pause() {}, resume() {}, stir() {} }
  if (!cv) return noop
  const gl = cv.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: false })
  if (!gl) return noop
  const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o }
  const pr = gl.createProgram()!
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'))
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(pr)
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return noop
  gl.useProgram(pr)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0)
  const uR = gl.getUniformLocation(pr, 'R'), uT = gl.getUniformLocation(pr, 'T'), uS = gl.getUniformLocation(pr, 'S')
  // туман м'який, тож достатньо низької роздільності (на телефоні ще нижчої) — менше навантаження
  const scale = lite ? 0.6 : Math.min(devicePixelRatio || 1, 1.25)
  let swirl = 0, target = 0, T = Math.random() * 40, last = 0, loop = false, frozen = false
  const frame = (now: number) => {
    if (!loop) return
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now
    if (!frozen) {
      target *= Math.pow(0.25, dt); swirl += (target - swirl) * Math.min(1, dt * 4); T += dt * (1 + swirl * 6)
      const w = (cv.clientWidth * scale) | 0, h = (cv.clientHeight * scale) | 0
      if (w && h) {
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h) }
        gl.uniform2f(uR, w, h); gl.uniform1f(uT, T); gl.uniform1f(uS, swirl); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
    }
    requestAnimationFrame(frame)
  }
  const go = () => { if (!loop) { loop = true; last = 0; requestAnimationFrame(frame) } }
  return {
    start: go,
    stop() { loop = false },
    pause() { frozen = true },
    resume() { frozen = false; go() },
    stir() { target = 1.2 },
  }
}
