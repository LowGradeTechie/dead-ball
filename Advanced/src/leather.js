import {
  CanvasTexture,
  Mesh,
  OrthographicCamera,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  WebGLRenderer,
} from 'three'

function surface(n) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = n
  return canvas.getContext('2d')
}

async function seams() {
  // Keep the source's vector engraving, but light the leather in the shader.
  const source = await (await fetch('/ball.svg')).text()
  const engraved = source
    .replace('<svg ', '<svg width="400" height="400" ')
    .replace('url(#g)', '#fff')
    .replace(/<circle cx="200" cy="200" r="189"[^>]*\/>/, '')
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(engraved)
  await img.decode()
  const c = surface(1024)
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 1024, 1024)
  c.drawImage(img, 10, 10, 380, 380, 0, 0, 1024, 1024)
  return new CanvasTexture(c.canvas)
}

function hideTexture() {
  const c = surface(512)
  const img = c.createImageData(512, 512)
  let seed = 178
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // A tiled relief map of irregular leather pores, with separate fine grain.
  const cells = 96
  const centers = Array.from({ length: cells * cells }, () => [rand(), rand()])
  for (let y = 0, i = 0; y < 512; y++)
    for (let x = 0; x < 512; x++, i += 4) {
      const u = (x * cells) / 512,
        v = (y * cells) / 512
      let a = 5,
        b = 5
      for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++)
        for (let k = Math.floor(u) - 1; k <= Math.floor(u) + 1; k++) {
          const p = centers[((j + cells) % cells) * cells + ((k + cells) % cells)]
          const d = (u - k - p[0]) ** 2 + (v - j - p[1]) ** 2
          if (d < a) {
            b = a
            a = d
          } else if (d < b) b = d
        }
      img.data[i] = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) * 3.2) * 255
      img.data[i + 1] = rand() * 255
      img.data[i + 2] = rand() * 255
      img.data[i + 3] = 255
    }
  c.putImageData(img, 0, 0)
  const map = new CanvasTexture(c.canvas)
  map.wrapS = map.wrapT = RepeatWrapping
  return map
}

function label(index) {
  const c = surface(1024)
  c.fillStyle = '#000'
  c.fillRect(0, 0, 1024, 1024)
  c.fillStyle = '#fff'
  function line(text, x, y, w, h) {
    c.save()
    c.font = '400 360px Anton'
    const m = c.measureText(text)
    c.translate(x, y)
    const ascent = m.actualBoundingBoxAscent || 310
    c.scale(w / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft || m.width), h / ascent)
    c.fillText(text, m.actualBoundingBoxLeft || 0, ascent)
    c.restore()
  }
  if (!index) {
    line('DEAD', 80, 100, 866, 417)
    line('BALL', 80, 508, 822, 415)
    for (const [x, y, r] of [
      [829, 86, 10],
      [451, 400, 15],
      [412, 351, 6],
      [838, 539, 8],
      [790, 268, 11],
      [919, 915, 7],
      [947, 938, 4],
      [61, 782, 8],
      [38, 814, 4],
      [465, 442, 6],
    ]) {
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
    }
  } else if (index === 1) line('DETAILS', 42, 318, 940, 374)
  else if (index === 2) {
    line('HOW TO', 90, 190, 845, 309)
    line('GET IN', 92, 518, 837, 305)
  } else {
    line('REGISTER', 58, 226, 908, 276)
    line('YOUR TEAM.', 40, 513, 945, 275)
  }
  return new CanvasTexture(c.canvas)
}

const vertexShader = `
  varying vec3 local;
  varying vec3 world;
  void main(){
    local=normal;
    world=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragmentShader = `
  uniform sampler2D etching, grain, printA, printB;
  uniform float blend, lightX;
  varying vec3 local;
  varying vec3 world;
  float stamp(vec2 uv){
    float a=texture2D(printA,uv).r;
    float b=texture2D(printB,uv).r;
    float threshold=smoothstep(.0,1.,blend+blend*(1.-blend)*(.5-uv.x)*1.6);
    float value=mix(a,b,threshold);
    return mix(value,smoothstep(.22,.78,value),4.*blend*(1.-blend));
  }
  void main(){
    vec3 p=normalize(local);
    vec3 n=normalize(world);
    // Turn the original laced panel toward the left shoulder.
    vec3 q=vec3(.565*p.x+.825*p.z,p.y,-.825*p.x+.565*p.z);
    vec2 panel=.5+.466*q.xy/sqrt(1.+.46*abs(q.z));
    float ink=1.-texture2D(etching,panel).r;
    // Stitch the edges of the two projected hemispheres.
    float seam=1.-smoothstep(.008,.016,abs(q.z));
    ink=mix(ink*.18,ink,smoothstep(.01,.12,abs(q.z)));
    ink+=seam*.85;
    vec2 angle=vec2(atan(p.x,p.z),asin(clamp(p.y,-1.,1.)));
    vec2 uv=.5+angle/vec2(1.74,1.60);
    float mid=4.*blend*(1.-blend);
    uv+=mid*vec2(.047*sin(uv.y*10.),(uv.y-.5)*.45);
    float logo=stamp(uv);
    vec2 delta=vec2(.0036,0.);
    float lower=stamp(uv-delta.xy+delta.yx);
    float upper=stamp(uv+delta.xy-delta.yx);
    float bevel=upper-lower;
    vec2 tex=angle*1.34;
    vec2 leather=texture2D(grain,tex).rg-.5;
    vec2 detail=texture2D(grain,tex*.39).gr-.5;
    float pores=leather.x*.092+leather.y*.125+detail.x*.036+detail.y*.027;
    vec3 key=normalize(vec3(-.58+lightX,.85,.85));
    vec3 fill=normalize(vec3(.9,.36,.45));
    float lit=.448+.403*max(dot(key,n),0.)+.17*max(dot(fill,n),0.);
    float edge=pow(1.-max(n.z,0.),2.);
    float spec=pow(max(dot(n,normalize(vec3(-.68,.59,.48))),0.),30.)
              +pow(max(dot(n,normalize(vec3(.83,.42,.35))),0.),35.);
    vec3 base=vec3(1.,.965,.897);
    float clear=1.-smoothstep(.50,1.12,length(angle));
    base=mix(base,vec3(.055,.045,.04),min(1.,ink*1.24)*(1.-.83*clear)*(.76+.24*smoothstep(.0,.35,abs(q.z))));
    vec3 red=vec3(.966,.168,.104)-vec3(.085,.055,.04)*ink;
    vec3 color=mix(base,red,logo)*mix(lit,.98,logo*.41);
    color+=pores*(1.-logo*.38);
    color-=bevel*.19+abs(bevel)*.055;
    color+=.046*vec3(1.,.7,.45)*max(n.z,0.);
    color*=1.-.12*pow(max(0.,-n.y),1.35);
    color+=vec3(.83,.91,1.)*(.18*spec+.47*edge)*(.84+.7*leather.x);
    color+=vec3(.28,.035,.01)*pow(abs(n.x),5.)*max(0.,.65-n.y);
    color*=1.-.2*max(0.,-n.y);
    gl_FragColor=vec4(color,1.);
  }`

function fallback(container) {
  const image = new Image()
  image.alt = ''
  container.append(image)
  let current = -1
  return (rx, ry, rz, step) => {
    const next = Math.round(step)
    if (current !== next) {
      image.src = '/still-' + next + '.webp'
      current = next
    }
    image.style.transform = 'rotate(' + (-rz + 0.54 * Math.sin(ry) + rx) + 'rad)'
  }
}

export async function createBall(container, diameter) {
  try {
    return await webglBall(container, diameter)
  } catch {
    return fallback(container)
  }
}

async function webglBall(container, diameter) {
  const canvas = document.createElement('canvas')
  const options = { alpha: true, antialias: true, powerPreference: 'low-power' }
  const context = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options)
  if (!context) return fallback(container)
  let renderer
  try {
    renderer = new WebGLRenderer({ canvas, context, ...options })
  } catch {
    return fallback(container)
  }
  const scene = new Scene()
  const camera = new OrthographicCamera(-1.005, 1.005, 1.005, -1.005, 0.1, 6)
  camera.position.z = 3
  const labels = [0, 1, 2, 3].map(label)
  const uniforms = {
    etching: { value: await seams() },
    grain: { value: hideTexture() },
    printA: { value: labels[0] },
    printB: { value: labels[0] },
    blend: { value: 0 },
    lightX: { value: 0 },
  }
  const mesh = new Mesh(
    new SphereGeometry(1, 96, 64),
    new ShaderMaterial({ vertexShader, fragmentShader, uniforms }),
  )
  scene.add(mesh)
  const size = Math.min(1152, Math.ceil(diameter * Math.min(devicePixelRatio * 1.35, 2)))
  renderer.setSize(size, size, false)
  container.append(canvas)
  let last
  canvas.addEventListener('webglcontextlost', () => {
    canvas.hidden = true
    draw = fallback(container)
    if (last) draw(...last)
  })
  let draw = (rx, ry, rz, step, light) => {
    mesh.rotation.set(rx, ry, rz, 'ZXY')
    uniforms.printA.value = labels[Math.floor(step)]
    uniforms.printB.value = labels[Math.ceil(step)]
    uniforms.blend.value = step % 1
    uniforms.lightX.value = light
    renderer.render(scene, camera)
  }
  return (...args) => {
    if (last && args.every((v, i) => v === last[i])) return
    last = args
    draw(...args)
  }
}
