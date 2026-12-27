// Camera isometrica: arrastar move, roda ou pinca aproxima, Q e E giram.
import * as THREE from './lib/three.module.js';

const TOMBO = 0.6;   // inclinacao, em radianos

export function criarCamera(tela, terreno) {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1200), meio = terreno.N / 2;
  const e = { x: 0, z: 0, vao: 13, giro: Math.PI / 4 }, alvo = { ...e };
  const c = { camera, centro: new THREE.Vector3(), vao: e.vao, sobra: new THREE.Vector2(), olhar: new THREE.Vector2() };
  const limitar = () => {
    alvo.vao = Math.min(240, Math.max(4, alvo.vao));
    for (const k of ['x', 'z']) alvo[k] = Math.min(meio, Math.max(-meio, alvo[k]));
  };
  c.ir = (o, ja) => { Object.assign(alvo, o); limitar(); if (ja) Object.assign(e, alvo); };
  c.mover = (dx, dy) => {
    const k = alvo.vao / tela.clientHeight, s = Math.sin(e.giro), q = Math.cos(e.giro), v = dy * k / Math.sin(TOMBO);
    alvo.x -= dx * k * q + v * s; alvo.z -= -dx * k * s + v * q; limitar();
  };
  /** linhas = altura da imagem em pixels de arte; a camera anda de pixel em pixel. */
  c.quadro = (dt, linhas) => {
    const f = 1 - Math.exp(-dt * 9);
    for (const k in e) e[k] += (alvo[k] - e[k]) * f;
    const prop = tela.clientWidth / tela.clientHeight;
    c.centro.set(e.x, Math.max(0, terreno.altura(e.x + meio, e.z + meio)), e.z);
    const passo = e.vao / linhas, dir = new THREE.Vector3(Math.cos(e.giro), 0, -Math.sin(e.giro));
    const cima = new THREE.Vector3(-Math.sin(e.giro) * Math.sin(TOMBO), Math.cos(TOMBO), -Math.cos(e.giro) * Math.sin(TOMBO));
    const resto = [dir, cima].map((v) => { const q = c.centro.dot(v), d = Math.round(q / passo) * passo - q; c.centro.addScaledVector(v, d); return -d / passo; });
    c.sobra.set(...resto); c.olhar.set(-Math.sin(e.giro), -Math.cos(e.giro));
    camera.top = e.vao / 2; camera.bottom = -camera.top; camera.right = camera.top * prop; camera.left = -camera.right;
    camera.position.copy(c.centro).add(new THREE.Vector3(Math.sin(e.giro) * Math.cos(TOMBO), Math.sin(TOMBO), Math.cos(e.giro) * Math.cos(TOMBO)).multiplyScalar(400));
    camera.lookAt(c.centro); camera.updateProjectionMatrix(); c.vao = e.vao;
  };

  const dedos = new Map(); let pinca = 0;
  tela.addEventListener('contextmenu', (ev) => ev.preventDefault());
  tela.addEventListener('pointerdown', (ev) => { tela.setPointerCapture(ev.pointerId); dedos.set(ev.pointerId, ev); pinca = 0; });
  for (const n of ['pointerup', 'pointercancel']) tela.addEventListener(n, (ev) => { dedos.delete(ev.pointerId); pinca = 0; });
  tela.addEventListener('pointermove', (ev) => {
    const antes = dedos.get(ev.pointerId); if (!antes) return;
    const dx = ev.clientX - antes.clientX, dy = ev.clientY - antes.clientY; dedos.set(ev.pointerId, ev);
    if (dedos.size === 2) {
      const [p, q] = [...dedos.values()], d = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY);
      if (pinca) alvo.vao *= pinca / d; pinca = d; c.mover(dx / 2, dy / 2);
    } else if (ev.buttons & 2 || ev.shiftKey) alvo.giro -= dx * 0.006;
    else c.mover(dx, dy);
  });
  tela.addEventListener('wheel', (ev) => { ev.preventDefault(); alvo.vao *= Math.exp(Math.sign(ev.deltaY) * Math.min(0.25, Math.abs(ev.deltaY) * 0.0016)); limitar(); }, { passive: false });
  addEventListener('keydown', (ev) => {
    const p = 60, k = ev.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') c.mover(p, 0); else if (k === 'arrowright' || k === 'd') c.mover(-p, 0);
    else if (k === 'arrowup' || k === 'w') c.mover(0, p); else if (k === 'arrowdown' || k === 's') c.mover(0, -p);
    else if (k === 'q') alvo.giro -= Math.PI / 4; else if (k === 'e') alvo.giro += Math.PI / 4;
  });
  return c;
}
