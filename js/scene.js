/* Renderer, studio (configurator) scene and underwater pool scene. */
(function (P) {
  const R = P.R = {};
  let renderer, pmrem;
  R.init = function () {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const small = Math.min(window.innerWidth, window.innerHeight) < 800;
    R.small = small;
    renderer.setPixelRatio(Math.min(small ? 1.5 : 2, window.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.localClippingEnabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'gl';
    pmrem = new THREE.PMREMGenerator(renderer);
    R.renderer = renderer;
    R.studio = makeStudio();
    R.pool = makePool();
    R.active = null;
    let last = performance.now();
    const ro = new ResizeObserver(() => R.resize());
    R.io = new IntersectionObserver(es => { R.offscreen = !es[es.length - 1].isIntersecting; });
    R.ro = ro;
    renderer.setAnimationLoop(() => {
      const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
      if (!R.active || document.hidden) return;
      if (R.offscreen) return;
      R.active.update(dt);
      const st = R.studio;
      if (R.active === st && !st.idle && !st.anim && st.dirty <= 0 && Math.abs(st.holder.rotation.y) < 1e-3) return;
      st.dirty--;
      renderer.render(R.active.scene, R.active.camera);
      if (R.active.after) R.active.after(dt);
    });
  };
  R.attach = function (el, which) {
    R.active = which === 'pool' ? R.pool : R.studio;
    if (renderer.domElement.parentNode !== el) el.prepend(renderer.domElement);
    R.ro.disconnect(); R.ro.observe(el); R.el = el; R.io.disconnect(); R.offscreen = false; R.io.observe(el); R.studio.dirty = 60;
    renderer.toneMappingExposure = which === 'pool' ? 1 : .8;
    R.studio.controls.enabled = which !== 'pool';
    if (which !== 'pool') R.pool.controls.enabled = false;
    R.resize();
  };
  R.resize = function () {
    if (!R.el || !R.active) return;
    const w = R.el.clientWidth, h = R.el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); R.studio.dirty = 30;
    renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
    for (const v of [R.studio, R.pool]) { v.camera.aspect = w / h; v.camera.updateProjectionMatrix(); v.onResize && v.onResize(w, h); }
    const st = R.studio, want = 19.5 * Math.max(1, 1.45 / (w / h));
    const dir = st.camera.position.clone().sub(st.controls.target);
    if (Math.abs(dir.length() - want) > .5) { st.camera.position.copy(st.controls.target).add(dir.setLength(want)); st.controls.update(); }
    R.pool.zoom = Math.max(1, 1.3 / (w / h));
  };

  // ---------------- Studio ----------------
  function makeStudio() {
    const S0 = {};
    const scene = new THREE.Scene();
    const bg = document.createElement('canvas'); bg.width = 4; bg.height = 256;
    const g = bg.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#e9e8e3'); gr.addColorStop(.55, '#dedcd6'); gr.addColorStop(1, '#c9c7c0');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const bt = new THREE.CanvasTexture(bg); bt.encoding = THREE.sRGBEncoding;
    scene.background = bt;
    scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), .04).texture;
    const camera = new THREE.PerspectiveCamera(26, 1.6, .1, 200);
    camera.position.set(5.5, 2.6, 18.5);
    const key = new THREE.DirectionalLight(0xffffff, 1.15); key.position.set(3, 9, 6); key.castShadow = true;
    key.shadow.mapSize.set(Math.min(window.innerWidth, window.innerHeight) < 800 ? 1024 : 2048, Math.min(window.innerWidth, window.innerHeight) < 800 ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); key.shadow.bias = -.0004; key.shadow.radius = 6;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffffff, .5); rim.position.set(-6, 3, -6); scene.add(rim);
    scene.add(new THREE.AmbientLight(0xffffff, .05));
    S0.env = .8;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .22 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -2.9; floor.receiveShadow = true; scene.add(floor);
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = .08; controls.minDistance = 4; controls.maxDistance = 48;
    controls.target.set(0, -.5, 0); controls.autoRotateSpeed = 1.2; controls.enablePan = false;
    const holder = new THREE.Group(); scene.add(holder);
    const S = { scene, camera, controls, holder, model: null, floor, dirty: 60 };
    controls.addEventListener('change', () => { S.dirty = Math.max(S.dirty, 4); });
    S.setModel = function (cfg) {
      S.dirty = 30;
      if (S.model) { holder.remove(S.model); P.model.dispose(S.model); }
      S.model = P.model.build(cfg); holder.add(S.model);
      S.model.userData.body.material.envMapIntensity = .6;
      const dm = S.model.userData.dm;
      floor.position.y = -dm.R * dm.hS - P.HOOKS[cfg.hw.hook] - .5;
    };
    S.view = function (name) {
      const d = camera.position.distanceTo(controls.target);
      const v = { side: [0, .3, 1], top: [0, 1, .02], front: [1, .15, .12], quarter: [.55, .3, .8], belly: [0, -.6, .8] }[name] || [.55, .3, .8];
      const dir = new THREE.Vector3(...v).normalize().multiplyScalar(Math.max(12, d));
      S.anim = { from: camera.position.clone(), to: controls.target.clone().add(dir), t: 0 };
    };
    S.update = function (dt) {
      if (S.anim) {
        S.anim.t = Math.min(1, S.anim.t + dt * 2.2);
        const e = 1 - Math.pow(1 - S.anim.t, 3);
        camera.position.lerpVectors(S.anim.from, S.anim.to, e);
        if (S.anim.t >= 1) S.anim = null;
      }
      controls.update();
      if (S.idle) holder.rotation.y += dt * .25; else holder.rotation.y *= .9;
    };
    S.snapshot = function (w, h) {
      const keep = { size: renderer.getSize(new THREE.Vector2()), pos: camera.position.clone(), asp: camera.aspect, rot: holder.rotation.y, pr: renderer.getPixelRatio() };
      const ex = renderer.toneMappingExposure; renderer.toneMappingExposure = .8;
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      const L = S.model ? S.model.userData.dm.L : 6.5;
      const zf = Math.max(1, 1.5 / (w / h)); camera.position.set(L * .34 * zf, L * .2 * zf, L * 2.0 * zf); camera.lookAt(-L * .07, -.5, 0); holder.rotation.y = 0;
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/jpeg', .9);
      renderer.toneMappingExposure = ex;
      renderer.setPixelRatio(keep.pr);
      renderer.setSize(keep.size.x, keep.size.y, false); camera.aspect = keep.asp; camera.updateProjectionMatrix();
      camera.position.copy(keep.pos); controls.update(); holder.rotation.y = keep.rot; S.dirty = 30;
      return url;
    };
    return S;
  }

  // ---------------- Pool ----------------
  const CAUSTIC = `
  float caustic(vec2 uv, float time){
    vec2 p = mod(uv*6.28318, 6.28318) - 250.0;
    vec2 i = p; float c = 1.0; float inten = .005;
    for (int n = 0; n < 4; n++) {
      float t = time * (1.0 - (3.5 / float(n+1)));
      i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
      c += 1.0/length(vec2(p.x / (sin(i.x+t)/inten), p.y / (cos(i.y+t)/inten)));
    }
    c /= 4.0; c = 1.17 - pow(c, 1.4);
    return clamp(pow(abs(c), 6.0), 0.0, 3.0);
  }`;
  function causticify(mat, U, strength, scale, up) {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uT = U.t; sh.uniforms.uFlow = U.flow; sh.uniforms.uCa = { value: strength }; sh.uniforms.uSun = U.sun;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
        .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWp = (modelMatrix*vec4(transformed,1.0)).xyz; vWn = normalize(mat3(modelMatrix)*objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform float uT; uniform vec2 uFlow; uniform float uCa; uniform float uSun;\n' + CAUSTIC)
        .replace('#include <output_fragment>', `
          float cdepth = clamp(1.0 + vWp.y*0.06, 0.35, 1.0);
          float cc = caustic((vWp.xz + vec2(uFlow.x, 0.0)) * ${scale.toFixed(3)} + vec2(vWp.y*0.05), uT*0.55);
          float cc2 = caustic((vWp.xz + vec2(uFlow.x, 0.0)) * ${(scale * 1.37).toFixed(3)} + 3.1, uT*0.43);
          outgoingLight += diffuseColor.rgb * (cc*0.6+cc2*0.4) * uCa * uSun * cdepth * ${up ? 'max(vWn.y,0.0)' : '1.0'};
          #include <output_fragment>`);
    };
    mat.customProgramCacheKey = () => 'caustic' + strength + scale + up;
  }
  R.causticify = causticify;

  function makePool() {
    const scene = new THREE.Scene();
    const FOG = new THREE.Color(0x134f5d);
    scene.fog = new THREE.FogExp2(FOG, .088);
    scene.background = FOG.clone();
    const camera = new THREE.PerspectiveCamera(42, 1.6, .02, 120);
    const U = { t: { value: 0 }, flow: { value: new THREE.Vector2() }, sun: { value: 1 } };
    // environment for reflections
    const ec = document.createElement('canvas'); ec.width = 8; ec.height = 256;
    const eg = ec.getContext('2d'), egr = eg.createLinearGradient(0, 0, 0, 256);
    egr.addColorStop(0, '#f4fbff'); egr.addColorStop(.18, '#9fd8e2'); egr.addColorStop(.48, '#2c8796'); egr.addColorStop(.6, '#1d5e6b'); egr.addColorStop(.8, '#4f97a3'); egr.addColorStop(1, '#8cc3cb');
    eg.fillStyle = egr; eg.fillRect(0, 0, 8, 256);
    const et = new THREE.CanvasTexture(ec); et.mapping = THREE.EquirectangularReflectionMapping; et.encoding = THREE.sRGBEncoding;
    scene.environment = pmrem.fromEquirectangular(et).texture;

    scene.add(new THREE.HemisphereLight(0xb5e6ee, 0x0d3440, .62));
    const sun = new THREE.DirectionalLight(0xfff3dc, .85);
    sun.position.set(1.5, 10, 2.5); sun.castShadow = true;
    sun.shadow.mapSize.set(Math.min(window.innerWidth, window.innerHeight) < 800 ? 1024 : 2048, Math.min(window.innerWidth, window.innerHeight) < 800 ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: .5, far: 25 });
    sun.shadow.bias = -.0005; sun.shadow.radius = 5;
    scene.add(sun); scene.add(sun.target);
    const bounce = new THREE.DirectionalLight(0x9fd3da, .85); bounce.position.set(-1, -6, 2); scene.add(bounce);

    // floor + walls (tiles scroll with the plug's motion over the ground)
    const tt = new THREE.CanvasTexture(P.paint.tiles()); tt.encoding = THREE.sRGBEncoding; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.anisotropy = 8;
    tt.repeat.set(40, 20);
    const floorMat = new THREE.MeshStandardMaterial({ map: tt, roughness: .7, metalness: 0, envMapIntensity: .35, color: 0xb8d4dc });
    causticify(floorMat, U, 6.5, 1.0, false);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 44), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, -7, -6); floor.receiveShadow = true; scene.add(floor);
    const laneMat = new THREE.MeshStandardMaterial({ color: 0x0f2d57, roughness: .7, envMapIntensity: .3 });
    causticify(laneMat, U, 3.5, 1.0, false);
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(80, .85), laneMat);
    lane.rotation.x = -Math.PI / 2; lane.position.set(0, -6.985, -2.2); lane.receiveShadow = true; scene.add(lane);
    const tw = tt.clone(); tw.needsUpdate = true; tw.repeat.set(40, 4);
    const wallMat = new THREE.MeshStandardMaterial({ map: tw, roughness: .7, envMapIntensity: .35, color: 0xa9c6cf });
    causticify(wallMat, U, 1.6, 1.0, false);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 8), wallMat);
    wall.position.set(0, -3, -16); scene.add(wall);

    // water surface seen from below
    const ripples = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 0));
    const surfMat = new THREE.ShaderMaterial({
      uniforms: { t: U.t, flow: U.flow, fogC: { value: FOG }, fogD: { value: .088 }, rip: { value: ripples }, deep: { value: new THREE.Color(0x0b3946) } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `
        uniform float t; uniform vec2 flow; uniform vec3 fogC; uniform float fogD; uniform vec4 rip[4]; uniform vec3 deep;
        varying vec3 vW;
        float hgt(vec2 q){
          vec2 p = q + vec2(flow.x, 0.0);
          float h = 0.0;
          h += 0.016*sin(dot(p, vec2(0.80,0.60))*2.1 + t*1.6);
          h += 0.010*sin(dot(p, vec2(-0.50,0.86))*3.4 + t*2.2);
          h += 0.005*sin(dot(p, vec2(0.95,-0.31))*6.3 + t*3.0);
          h += 0.0028*sin(dot(p, vec2(0.20,0.98))*10.7 + t*4.1);
          h += 0.0015*sin(dot(p, vec2(-0.86,-0.5))*17.0 + t*5.3);
          for (int i = 0; i < 4; i++){
            float age = t - rip[i].z;
            if (age > 0.0 && age < 3.0){
              float r = length(q - rip[i].xy);
              float front = age*2.4;
              h += rip[i].w*0.05*sin(r*16.0 - age*10.0)*exp(-age*1.1)*smoothstep(front+0.35, front-0.2, r)*exp(-r*0.6);
            }
          }
          return h;
        }
        void main(){
          vec2 q = vW.xz; float e = 0.03;
          float h0 = hgt(q);
          vec3 n = normalize(vec3(-(hgt(q+vec2(e,0.0))-h0)/e, 1.0, -(hgt(q+vec2(0.0,e))-h0)/e));
          vec3 v = normalize(vW - cameraPosition);
          vec3 rd = refract(v, -n, 1.333);
          vec3 col; float alpha = 1.0;
          float cosI = abs(dot(v, n));
          if (dot(rd, rd) < 0.01){
            col = deep * 0.75; alpha = 0.58;
          } else {
            float el = clamp(rd.y, 0.0, 1.0);
            vec3 sky = mix(vec3(0.10,0.30,0.45), vec3(0.32,0.58,0.80), pow(el, 0.6));
            vec3 sd = normalize(vec3(0.15, 1.0, 0.25));
            sky += vec3(1.0,0.95,0.85) * (pow(max(dot(rd, sd), 0.0), 300.0) * 3.0 + pow(max(dot(rd, sd), 0.0), 12.0) * 0.25);
            float cosT = sqrt(max(0.0, 1.0 - 1.777*(1.0 - cosI*cosI)));
            float F = 0.02 + 0.98*pow(1.0 - cosT, 5.0);
            col = mix(sky, deep*0.75, F); alpha = mix(1.0, 0.58, F);
          }
          float d = length(vW - cameraPosition);
          float f = 1.0 - exp(-pow(fogD*d, 2.0));
          col = mix(col, fogC, f); alpha = mix(alpha, 1.0, f);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
      side: THREE.DoubleSide, transparent: true
    });
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(70, 50, 1, 1), surfMat);
    surf.rotation.x = -Math.PI / 2; surf.position.set(0, 0, -6); scene.add(surf);

    // light shafts
    const rayMat = new THREE.ShaderMaterial({
      uniforms: { t: U.t },
      vertexShader: `varying vec2 vUv; varying float vSeed; attribute float seed; void main(){ vUv = uv; vSeed = seed; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float t; varying vec2 vUv; varying float vSeed;
        void main(){ float edge = sin(3.14159*vUv.x); edge = pow(edge, 3.0);
          float fade = pow(vUv.y, 1.6);
          float fl = 0.55 + 0.45*sin(t*0.9 + vSeed*7.0) * sin(t*0.37 + vSeed*3.0);
          float a = edge*fade*fl*0.06;
          gl_FragColor = vec4(vec3(0.75,0.95,1.0)*a, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    const rays = [];
    for (let i = 0; i < 22; i++) {
      const g = new THREE.PlaneGeometry(.35 + Math.random() * 1.2, 9);
      g.setAttribute('seed', new THREE.Float32BufferAttribute(new Array(4).fill(Math.random()), 1));
      g.translate(0, -4.5, 0);
      const m = new THREE.Mesh(g, rayMat);
      m.position.set(-8 + Math.random() * 16, 0, -7 + Math.random() * 8);
      m.userData.tilt = .2 + Math.random() * .1;
      scene.add(m); rays.push(m);
    }

    // suspended particles
    const NP = 1600, pp = new Float32Array(NP * 3);
    for (let i = 0; i < NP; i++) { pp[i * 3] = -8 + Math.random() * 16; pp[i * 3 + 1] = -6.5 + Math.random() * 6.4; pp[i * 3 + 2] = -6 + Math.random() * 8; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const dotT = new THREE.CanvasTexture(P.paint.dot(true));
    const parts = new THREE.Points(pg, new THREE.PointsMaterial({ size: .022, map: dotT, transparent: true, opacity: .55, depthWrite: false, color: 0xd9f0ee }));
    scene.add(parts);

    // bubbles + foam
    const NB = 900;
    const bp = new Float32Array(NB * 3), bs = new Float32Array(NB), ba = new Float32Array(NB), bk = new Float32Array(NB);
    const bv = new Float32Array(NB * 3), blife = new Float32Array(NB);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('size', new THREE.BufferAttribute(bs, 1));
    bg.setAttribute('alpha', new THREE.BufferAttribute(ba, 1)); bg.setAttribute('kind', new THREE.BufferAttribute(bk, 1));
    const bubMat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 500 } },
      vertexShader: `attribute float size; attribute float alpha; attribute float kind; varying float vA; varying float vK; uniform float scale;
        void main(){ vA = alpha; vK = kind; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = max(1.0, size*scale/-mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; varying float vK;
        void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if (r > 1.0 || vA <= 0.0) discard;
          float a; vec3 col;
          if (vK < 0.5){ float ring = smoothstep(0.55, 0.92, r)*(1.0 - smoothstep(0.92, 1.0, r)); float hl = smoothstep(0.28, 0.0, length(c - vec2(-0.17, 0.17)));
            a = (ring*0.85 + hl*0.9 + 0.06)*vA; col = vec3(0.86, 0.97, 1.0); }
          else if (vK < 1.5) { a = (1.0 - r*r)*(1.0 - r*r)*vA*0.55; col = vec3(0.9, 0.97, 1.0); }
          else { a = (1.0 - r*r)*vA*0.42; col = vec3(0.86, 0.97, 1.0); }
          gl_FragColor = vec4(col, a); }`,
      transparent: true, depthWrite: false
    });
    const bubbles = new THREE.Points(bg, bubMat); bubbles.frustumCulled = false; scene.add(bubbles);
    let bi = 0;
    function spawn(x, y, z, n, o) {
      o = o || {};
      for (let k = 0; k < n; k++) {
        const i = bi = (bi + 1) % NB;
        bp[i * 3] = x + (Math.random() - .5) * (o.sx || .05); bp[i * 3 + 1] = Math.min(-.01, y + (Math.random() - .5) * (o.sy || .05)); bp[i * 3 + 2] = z + (Math.random() - .5) * (o.sz || .05);
        const big = o.foam ? .025 + Math.random() * .045 : .004 + Math.pow(Math.random(), 3) * (o.big || .025);
        bs[i] = o.kind === 2 ? .003 + Math.random() * Math.random() * .008 : big; ba[i] = 1; bk[i] = o.kind || (o.foam ? 1 : 0);
        bv[i * 3] = (o.vx || 0) + (Math.random() - .5) * (o.jx || .3); bv[i * 3 + 1] = (o.vy || 0) + (Math.random() - .3) * (o.jy || .4); bv[i * 3 + 2] = (Math.random() - .5) * (o.jz || .3);
        blife[i] = o.kind === 2 ? 1.7 : o.foam ? 1.5 + Math.random() * 1.5 : 4;
      }
    }

    // fishing line
    const lineG = new THREE.BufferGeometry(); lineG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const line = new THREE.Line(lineG, new THREE.LineBasicMaterial({ color: 0xe8f1e6, transparent: true, opacity: .55 }));
    line.frustumCulled = false; scene.add(line);

    // force arrows
    const arrows = {
      drag: new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(), 1, 0xff7b54, .08, .05),
      lift: new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 1, 0xffd23f, .08, .05),
      buoy: new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1, 0x7ae582, .08, .05),
      line: new THREE.ArrowHelper(new THREE.Vector3(1, .1, 0), new THREE.Vector3(), 1, 0xe9f1ff, .08, .05)
    };
    Object.values(arrows).forEach(a => { a.visible = false; scene.add(a); });

    const pivot = new THREE.Group(); scene.add(pivot);
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.enabled = false; controls.minDistance = .5; controls.maxDistance = 8;
    const S = { scene, camera, controls, pivot, U, sim: null, model: null, ctrl: { reel: 1.5, current: 0, style: 'steady', cadence: .8 }, speed: 1, paused: false, cam: 'quarter', forces: false, events: [] };
    const camPos = new THREE.Vector3(1.5, -1, 1.5), camLook = new THREE.Vector3(0, -1, 0), focus = new THREE.Vector3(0, -1, 0);
    S.setModel = function (cfg, keepState) {
      if (S.model) { pivot.remove(S.model); P.model.dispose(S.model); }
      const m = P.model.build(cfg);
      const body = m.userData.body;
      body.material.onBeforeCompile = null;
      causticify(body.material, U, .7, 1.6, true);
      body.material.envMapIntensity = 1.7;
      m.scale.setScalar(1 / 12);
      const dm = m.userData.dm;
      const below = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)], above = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
      m.traverse(o => { if (o.isMesh) { if (o !== body) o.material = o.material.clone(); o.material.clippingPlanes = below; if (o !== body && o.material.metalness === 1) { o.material.metalness = .8; o.material.roughness = Math.max(o.material.roughness, .3); o.material.envMapIntensity = 1.5; } } });
      if (S.mirror) { scene.remove(S.mirror); S.mirror.traverse(o => o.isMesh && o.material.dispose()); }
      const mir = m.clone(true);
      mir.traverse(o => { o.matrixAutoUpdate = false; if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = above; o.material.onBeforeCompile = () => { }; o.castShadow = false; } });
      S.mirror = mir; scene.add(mir);
      S.pairsA = []; S.pairsB = []; m.traverse(o => S.pairsA.push(o)); mir.traverse(o => S.pairsB.push(o));
      S.model = m; pivot.add(m);
      if (!S.sim) S.sim = new P.phys.Sim(cfg); else { S.sim.set(cfg); if (!keepState) S.sim.reset(); }
      m.position.x = -(dm.L / 2 - S.sim.d.pivot * dm.L) / 12;
    };
    S.onResize = (w, h) => { bubMat.uniforms.scale.value = h / (2 * Math.tan(camera.fov * Math.PI / 360)); };
    const MIRROR = new THREE.Matrix4().makeScale(1, -1, 1);
    const qTmp = new THREE.Quaternion(), qInv = new THREE.Quaternion(), vTmp = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
    S.update = function (dtR) {
      const dt = S.paused ? 0 : dtR * S.speed;
      U.t.value += dt;
      const sim = S.sim; if (!sim) return;
      if (dt > 0) sim.step(dt, S.ctrl);
      U.flow.value.x = sim.water; // caustics + surface ride with the water
      const d = sim.d;
      // pose
      pivot.position.set(sim.sx || 0, sim.z, sim.lat);
      pivot.rotation.set(sim.roll + sim.spin, -sim.yaw, -sim.pitch, 'YZX');
      if (S.model && S.model.userData.rear) S.model.userData.rear.rotation.y = -(sim.jr || 0);
      // ground scroll
      tt.offset.x = (sim.ground / 2) % 1; tw.offset.x = tt.offset.x;
      // particles drift with the water
      const pa = pg.attributes.position.array;
      for (let i = 0; i < NP; i++) {
        let x = pa[i * 3] - sim.U * dt + Math.sin(U.t.value * .3 + i) * .002;
        if (x < -8) x += 16; if (x > 8) x -= 16;
        pa[i * 3] = x; pa[i * 3 + 1] += Math.sin(U.t.value * .5 + i * 1.7) * .0006;
      }
      pg.attributes.position.needsUpdate = true;
      // rays drift
      for (const r of rays) {
        r.position.x -= sim.U * dt * .5; if (r.position.x < -9) r.position.x += 18;
        r.rotation.set(0, Math.atan2(camera.position.x - r.position.x, camera.position.z - r.position.z), r.userData.tilt);
      }
      // events -> bubbles, foam, ripples
      const m = S.model;
      m.updateMatrixWorld(true);
      const L = d.L / 12;
      const head = new THREE.Vector3(L * (1 - d.pivot), 0, 0).applyQuaternion(pivot.quaternion).add(pivot.position);
      const tail = new THREE.Vector3(-L * d.pivot, 0, 0).applyQuaternion(pivot.quaternion).add(pivot.position);
      // wake: the tail sheds turbulence sideways as it swings, which draws the vortex street behind the plug
      if (dt > 0) {
        const tvz = (tail.z - (S.ptz === undefined ? tail.z : S.ptz)) / dt, tvy = (tail.y - (S.pty === undefined ? tail.y : S.pty)) / dt;
        S.ptz = tail.z; S.pty = tail.y;
        S.wakeAcc = (S.wakeAcc || 0) + dt * Math.min(140, sim.U * 60);
        while (S.wakeAcc > 1 && tail.y < -.08) { S.wakeAcc -= 1; spawn(tail.x, tail.y, tail.z, 1, { kind: 2, sx: .03, sy: .05, sz: .04, jx: .01, jy: .12, jz: .14, vy: tvy * .3 }); bv[bi * 3 + 2] = Math.max(-1.2, Math.min(1.2, tvz * .55)); }
        if (S.wakeAcc > 3) S.wakeAcc = 0;
      }
      let ri = Math.floor(U.t.value * 10) % 4;
      for (const e of sim.events.splice(0)) {
        if (e.type === 'splash' || e.type === 'pop') {
          spawn(head.x, -.05, head.z, e.type === 'pop' ? 70 : 45, { sx: .25, sy: .3, sz: .25, vx: -sim.U * .5, vy: -.6, jy: .9, big: .03 });
          if (e.type === 'pop') spawn(head.x + .12, -.04, head.z, 50, { sx: .3, sy: .18, sz: .3, vx: 1.4, vy: -.35, jy: .5, big: .035 }); // the cup throws water ahead
          spawn(head.x, -.01, head.z, e.type === 'pop' ? 60 : 40, { foam: true, sx: .4, sz: .4, vx: -sim.U * .3, jy: 0 });
          ripples[ri % 4].set(head.x, head.z, U.t.value, e.s); ri++;
        } else if (e.type === 'chug') {
          spawn(head.x, -.03, head.z, 14, { sx: .12, sy: .1, vy: -.3, big: .02 });
          ripples[ri % 4].set(head.x, head.z, U.t.value, e.s * .5); ri++;
        } else if (e.type === 'wake') {
          spawn(tail.x, -.02, tail.z, 2, { foam: true, sx: .1, sz: .15, jy: 0 });
          if (Math.random() < .3) spawn(tail.x, sim.z, tail.z, 2, { big: .01 });
        } else if (e.type === 'bubbles') {
          spawn(head.x, sim.z + .02, head.z, e.n, { big: .012, sx: .03 });
        }
      }
      // integrate bubbles
      for (let i = 0; i < NB; i++) {
        if (ba[i] <= 0) continue;
        blife[i] -= dt;
        if (bk[i] > 1.5) { // wake turbulence: carried back with the water, spreading and fading
          bp[i * 3] -= sim.U * dt * .92; bp[i * 3 + 2] += bv[i * 3 + 2] * dt; bp[i * 3 + 1] += bv[i * 3 + 1] * dt;
          bv[i * 3 + 2] *= 1 - Math.min(1, dt * 1.6); bv[i * 3 + 1] *= 1 - Math.min(1, dt * 1.6);
          bp[i * 3 + 1] += dt * .05; ba[i] = Math.max(0, Math.min(1, blife[i] / 1.2)); if (blife[i] <= 0) ba[i] = 0;
        } else if (bk[i] > .5) { // foam rides on the surface and drifts back
          bp[i * 3] -= sim.U * dt * .9; bp[i * 3 + 1] = -.012; bp[i * 3 + 2] += bv[i * 3 + 2] * dt * .2;
          ba[i] = Math.max(0, Math.min(1, blife[i] / 1.2));
        } else {
          const rise = .35 + bs[i] * 25;
          bv[i * 3 + 1] += (rise - bv[i * 3 + 1]) * Math.min(1, dt * 3);
          bv[i * 3] += (-sim.U - bv[i * 3]) * Math.min(1, dt * 2.5);
          bp[i * 3] += bv[i * 3] * dt + Math.sin(U.t.value * 9 + i) * .002;
          bp[i * 3 + 1] += bv[i * 3 + 1] * dt; bp[i * 3 + 2] += bv[i * 3 + 2] * dt;
          bv[i * 3 + 2] *= .97;
          if (bp[i * 3 + 1] > -.005 || blife[i] <= 0) ba[i] = 0;
        }
      }
      bg.attributes.position.needsUpdate = bg.attributes.size.needsUpdate = bg.attributes.alpha.needsUpdate = bg.attributes.kind.needsUpdate = true;
      // hooks hang and trail
      m.getWorldQuaternion(qTmp); qInv.copy(qTmp).invert();
      for (const h of m.userData.hooks) {
        const k = h.userData.tail ? 2.2 : .55;
        vTmp.set(-k * sim.U * sim.U - (h.userData.tail ? .15 : 0), -1, Math.sin(U.t.value * 3 + h.id) * .05 * sim.U).normalize().applyQuaternion(qInv);
        const target = new THREE.Quaternion().setFromUnitVectors(down, vTmp);
        h.quaternion.slerp(target, Math.min(1, dtR * 7));
      }
      // mirror image on the underside of the surface (total internal reflection)
      if (S.mirror) {
        S.mirror.matrix.multiplyMatrices(MIRROR, m.matrixWorld);
        for (let i = 1; i < S.pairsA.length; i++) S.pairsB[i].matrix.copy(S.pairsA[i].matrix);
        S.mirror.visible = sim.z > -1.2;
      }
      // line from tie toward the angler
      const tie = m.userData.tie; tie.getWorldPosition(vTmp);
      const la = lineG.attributes.position.array;
      la[0] = vTmp.x; la[1] = vTmp.y; la[2] = vTmp.z; la[3] = vTmp.x + 14; la[4] = .0; la[5] = vTmp.z * .2;
      lineG.attributes.position.needsUpdate = true;
      // shadow camera follows
      sun.position.set(pivot.position.x + 1.5, 10, pivot.position.z + 2.5); sun.target.position.copy(pivot.position);
      U.sun.value = .85 + .15 * Math.sin(U.t.value * 1.3) * Math.sin(U.t.value * .7);
      // forces
      for (const k in arrows) arrows[k].visible = S.forces;
      if (S.forces) {
        const Um = sim.U * .3048, q = .5 * 1025 * Um * Um;
        const sc = 4;
        const drag = q * (.35 * d.Af + d.CdLip * d.Al);
        arrows.drag.position.copy(tail); arrows.drag.setLength(Math.max(.05, drag * sc), .06, .04);
        arrows.line.position.copy(head); arrows.line.setDirection(new THREE.Vector3(1, .12, 0).normalize()); arrows.line.setLength(Math.max(.05, drag * sc), .06, .04);
        const net = d.net * .278 * (sim.z > -d.R / 12 ? .4 : 1);
        arrows.buoy.position.copy(pivot.position); arrows.buoy.setDirection(new THREE.Vector3(0, Math.sign(net) || 1, 0)); arrows.buoy.setLength(Math.max(.05, Math.abs(net) * sc * 1.2), .06, .04);
        const lat = q * (d.Kd + d.Al + .0002) * Math.sin(sim.yaw) * -1;
        arrows.lift.position.copy(head); arrows.lift.setDirection(new THREE.Vector3(0, 0, Math.sign(lat) || 1)); arrows.lift.setLength(Math.max(.03, Math.abs(lat) * sc * 6), .05, .035);
      }
      // camera
      focus.lerp(pivot.position, Math.min(1, dtR * 1.4));
      const fy = Math.min(focus.y, -.15);
      const off = { quarter: [.85, .16, .95], side: [.05, .02, 1.3], head: [1.4, .05, .15], below: [.2, -1.1, .4], chase: [-1.2, .25, .35] }[S.cam];
      if (S.cam === 'free') {
        controls.enabled = true; controls.target.lerp(pivot.position, Math.min(1, dtR * 3)); controls.update();
      } else {
        controls.enabled = false;
        const zf = S.zoom || 1;
        camPos.lerp(vTmp.set(focus.x + off[0] * zf, fy + off[1] * zf, focus.z * .6 + off[2] * zf), Math.min(1, dtR * 2.5));
        camPos.y = Math.min(camPos.y, -.06);
        camera.position.copy(camPos);
        const tt2 = U.t.value; camera.position.x += Math.sin(tt2 * .43) * .018; camera.position.y += Math.sin(tt2 * .57 + 1) * .012; camera.position.z += Math.cos(tt2 * .37) * .015;
        camLook.lerp(vTmp.set(focus.x, S.cam === 'below' ? focus.y : fy, focus.z), Math.min(1, dtR * 3));
        camera.lookAt(camLook);
      }
    };
    S.snapshot = function (w, h, cfg) {
      S.setModel(cfg); S.cam = 'quarter'; S.ctrl.style = 'steady'; S.resetCam();
      for (let i = 0; i < 260; i++) S.update(1 / 60);
      const keep = { size: renderer.getSize(new THREE.Vector2()), asp: camera.aspect, pr: renderer.getPixelRatio() };
      const ex = renderer.toneMappingExposure; renderer.toneMappingExposure = 1;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/jpeg', .86);
      renderer.toneMappingExposure = ex;
      renderer.setPixelRatio(keep.pr); renderer.setSize(keep.size.x, keep.size.y, false); camera.aspect = keep.asp; camera.updateProjectionMatrix();
      return url;
    };
    S.resetCam = function () {
      if (!S.sim) return;
      focus.set(0, S.sim.z, 0);
      camLook.copy(focus);
      const off = { quarter: [.85, .16, .95], side: [.05, .02, 1.3], head: [1.4, .05, .15], below: [.2, -1.1, .4], chase: [-1.2, .25, .35], free: [.9, .2, 1] }[S.cam];
      camPos.set(off[0], Math.min(-.06, Math.min(S.sim.z, -.15) + off[1]), off[2]);
      if (S.cam === 'free') { camera.position.copy(camPos); controls.target.copy(focus); }
    };
    return S;
  }
})(window.P);
