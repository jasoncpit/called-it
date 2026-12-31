import * as T from "three";
export function starShow(canvas) {
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 1, 0.1, 40);
  cam.position.z = 10;
  const group = new T.Group();
  scene.add(group);
  const mat = (color, roughness = 0.3) =>
    new T.MeshStandardMaterial({ color, roughness });
  const ink = mat(0x211333),
    pink = mat(0xff598e),
    milk = mat(0xffffff),
    gold = mat(0xffb000, 0.23);
  function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geo, material);
    parent.add(obj);
    obj.position.set(x, y, z);
    return obj;
  }
  const sphere = new T.SphereGeometry(1, 42, 28);
  function oval(parent, m, x, y, z, a, b = a, c = a) {
    let o = mesh(parent, sphere, m, x, y, z);
    o.scale.set(a, b, c);
    return o;
  }
  const shape = new T.Shape(),
    pts = Array.from({ length: 10 }, (_, i) => {
      const a = Math.PI / 2 + (i * Math.PI) / 5,
        r = i % 2 ? 1.04 : 2.03;
      return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    });
  const before = (i) => pts[i].clone().lerp(pts[(i + 9) % 10], 0.24);
  shape.moveTo(...before(0).toArray());
  pts.forEach((p, i) => {
    shape.quadraticCurveTo(
      p.x,
      p.y,
      ...p
        .clone()
        .lerp(pts[(i + 1) % 10], 0.24)
        .toArray(),
    );
    shape.lineTo(...before((i + 1) % 10).toArray());
  });
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelThickness: 0.38,
    bevelSize: 0.25,
    bevelSegments: 14,
    curveSegments: 16,
  });
  geo.center();
  mesh(group, geo, gold);
  for (let s of [-1, 1]) {
    oval(group, ink, s * 0.39, 0.02, 0.5, 0.108, 0.245, 0.09);
    oval(group, milk, s * 0.39 - 0.022, 0.118, 0.59, 0.031, 0.046, 0.02);
    oval(group, pink, s * 0.7, -0.24, 0.493, 0.158, 0.079, 0.035);
  }
  let smile = new T.QuadraticBezierCurve3(
    new T.Vector3(-0.31, -0.32, 0.5),
    new T.Vector3(0, -0.78, 0.53),
    new T.Vector3(0.31, -0.32, 0.5),
  );
  mesh(group, new T.TubeGeometry(smile, 30, 0.047, 10, false), ink);
  for (const s of [-1, 1]) oval(group, ink, s * 0.31, -0.32, 0.5, 0.048);
  const balls = [
    ["20", 0xf95b9f, -2.1, 1.47, 0.67],
    ["27", 0x37d7b0, 1.92, -1.55, 0.81],
    ["7", 0x8150ff, -1.94, -1.68, 0.5],
    ["5", 0x4892ff, 2.09, 1.62, 0.46],
  ].map(([num, color, x, y, r], i) => {
    let g = new T.Group();
    scene.add(g);
    oval(g, mat(color, 0.15), 0, 0, 0, r);
    const label = document.createElement("canvas");
    label.width = label.height = 256;
    const ctx = label.getContext("2d");
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.arc(128, 128, 126, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#201633";
    ctx.font = "1000 142px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(num, 128, 178);
    const tex = new T.CanvasTexture(label);
    tex.colorSpace = T.SRGBColorSpace;
    mesh(
      g,
      new T.PlaneGeometry(1.35 * r, 1.35 * r),
      new T.MeshBasicMaterial({ transparent: true, map: tex }),
      0,
      0,
      r + 0.005,
    );
    g.position.set(x, y, 0);
    g.rotation.z = i % 2 ? -0.26 : 0.32;
    return { g, x, y };
  });
  scene.add(new T.HemisphereLight(0xfff9ff, 0xffcae3, 1.84));
  for (let [x, y, z, intensity] of [
    [-4, 5, 4, 2.45],
    [4, 2, -3, 3],
    [1, -4, 3, 0.38],
  ]) {
    let l = new T.DirectionalLight(0xffffff, intensity);
    l.position.set(x, y, z);
    scene.add(l);
  }
  const resize = new ResizeObserver(() => {
    let w = canvas.clientWidth;
    if (w) gl.setSize(w, w, false);
  });
  resize.observe(canvas);
  let id,
    start = performance.now(),
    spin = 0,
    target = 0,
    dx = 0,
    dy = 0;
  const parent = canvas.parentElement;
  parent.onpointermove = (e) => {
    const b = parent.getBoundingClientRect();
    dx = (e.clientX - b.left) / b.width - 0.5;
    dy = (e.clientY - b.top) / b.height - 0.5;
  };
  parent.onclick = () => {
    target += Math.PI * 2;
  };
  function tick(now) {
    const t = (now - start) / 1000;
    spin += (target - spin) * 0.084;
    group.position.y = 0.13 * Math.sin(2.6 * t);
    group.rotation.set(
      0.14 * Math.cos(t * 2) + dy * 0.47,
      Math.sin(t * 1.5) * 0.33 + dx * 0.72 + spin - 5.95 * Math.exp(-t * 4.1),
      0.13 * Math.sin(t * 1.8) + 0.1,
    );
    group.scale.setScalar(1 - 0.92 * Math.exp(-5 * t) * Math.cos(9 * t));
    balls.forEach(({ g, x, y }, i) => {
      g.position.y = y + 0.14 * Math.sin(2 * t + i);
      g.position.x = x + 0.12 * Math.cos(1.3 * t + i);
      g.rotation.y = 0.22 * Math.cos(t + i);
    });
    gl.render(scene, cam);
    canvas.style.opacity = 1;
    parent.classList.add("rendered");
    id = requestAnimationFrame(tick);
  }
  id = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(id);
    resize.disconnect();
    parent.onclick = parent.onpointermove = null;
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
    gl.dispose();
  };
}
