import {useEffect, useRef, useState} from 'react';
import {fragmentSource, vertexSource} from './vault-shaders';

const MOTION_KEY = 'meridian-vault-motion';

export function useVaultMotion() {
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      let saved;
      try { saved = localStorage.getItem(MOTION_KEY); } catch {}
      setMotion(saved === null || saved === undefined ? !preference.matches : saved === 'on');
    };
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  return [motion, () => {
    const next = !motion;
    try { localStorage.setItem(MOTION_KEY, next ? 'on' : 'off'); } catch {}
    setMotion(next);
  }];
}

function compile(gl, type, code) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, code);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function setup(canvas) {
  const gl = canvas.getContext('webgl', {alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power'});
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (vertex) gl.attachShader(program, vertex);
  if (fragment) gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (vertex) gl.deleteShader(vertex);
  if (fragment) gl.deleteShader(fragment);
  if (!vertex || !fragment || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniforms = Object.fromEntries(['Resolution', 'Pointer', 'Time', 'Chapter', 'Orbit', 'Compact'].map(name => [name, gl.getUniformLocation(program, 'u' + name)]));
  return {gl, uniforms, dispose() {gl.deleteBuffer(buffer); gl.deleteProgram(program);}};
}

export function VaultVisual({chapter = 0, motion, compact = false, getChapter}) {
  const stage = useRef(null);
  const surface = useRef(null);
  const settings = useRef({chapter, motion, getChapter});
  const redraw = useRef(null);
  const [mode, setMode] = useState('still');

  useEffect(() => {
    settings.current = {chapter, motion, getChapter};
    redraw.current?.();
  }, [chapter, motion, getChapter]);

  useEffect(() => {
    const canvas = surface.current;
    const area = stage.current;
    let renderer;
    let frame = 0;
    let seen = false;
    let dirty = true;
    let drawn = false;
    let runningTime = 0;
    let lastDraw = 0;
    let position = 0;
    let orbit = 0;
    let desiredOrbit = 0;
    let drag = null;
    const pointer = [0, 0];
    const aim = [0, 0];
    const frameInterval = compact ? 1000 / 24 : 1000 / 30;

    function request() {
      if (!frame && renderer && seen && !document.hidden) frame = requestAnimationFrame(render);
    }

    function invalidate() {
      dirty = true;
      request();
    }

    function render(now) {
      frame = 0;
      if (!renderer || !seen || document.hidden) {lastDraw = 0; return;}
      const {motion: active, chapter: currentChapter, getChapter: read} = settings.current;
      if (dirty || (active && now - lastDraw >= frameInterval - 2)) {
        const targetChapter = read?.() ?? currentChapter;
        if (active) {
          runningTime += lastDraw ? Math.min(now - lastDraw, 65) * .001 : 0;
          position += (targetChapter - position) * .18;
          orbit += (desiredOrbit - orbit) * .23;
          pointer[0] += (aim[0] - pointer[0]) * .19;
          pointer[1] += (aim[1] - pointer[1]) * .19;
        } else {
          position = targetChapter;
          orbit = desiredOrbit;
          pointer[0] = 0;
          pointer[1] = 0;
        }
        const {gl, uniforms: u} = renderer;
        gl.uniform2f(u.Resolution, canvas.width, canvas.height);
        gl.uniform2f(u.Pointer, pointer[0], pointer[1]);
        gl.uniform1f(u.Time, runningTime);
        gl.uniform1f(u.Orbit, orbit);
        gl.uniform1f(u.Chapter, position);
        gl.uniform1f(u.Compact, Number(compact));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!drawn) {
          drawn = true;
          setMode('live');
        }
        dirty = false;
        lastDraw = now;
      }
      if (active) request();
      else lastDraw = 0;
    }

    function resize() {
      const {width, height} = area.getBoundingClientRect();
      if (width < 2 || height < 2) return;
      const budget = compact ? 205_000 : 390_000;
      const scale = Math.min(1.22, window.devicePixelRatio || 1, Math.sqrt(budget / (width * height)));
      const pixels = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
      if (canvas.width !== pixels[0]) canvas.width = pixels[0];
      if (canvas.height !== pixels[1]) canvas.height = pixels[1];
      renderer?.gl.viewport(0, 0, ...pixels);
      invalidate();
    }

    function enter() {
      if (renderer) return;
      try { renderer = setup(canvas); } catch { renderer = null; }
      resize();
    }

    function lose(event) {
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      renderer = null;
      drawn = false;
      setMode('still');
    }

    function move(event) {
      if (!settings.current.motion) return;
      if (drag && event.pointerId === drag.id) {
        desiredOrbit = drag.orbit + (event.clientX - drag.x) * -.010;
      } else if (event.pointerType === 'mouse') {
        const bounds = area.getBoundingClientRect();
        aim[0] = (event.clientX - bounds.left) / bounds.width * 2 - 1;
        aim[1] = (event.clientY - bounds.top) / bounds.height * -2 + 1;
      }
    }

    function grab(event) {
      if (!renderer || !settings.current.motion || !event.isPrimary || event.button !== 0) return;
      drag = {id: event.pointerId, x: event.clientX, orbit: desiredOrbit};
      area.setPointerCapture(event.pointerId);
      area.dataset.dragging = 'true';
    }

    function release() {
      drag = null;
      delete area.dataset.dragging;
    }

    function leave() {
      aim[0] = 0;
      aim[1] = 0;
    }

    const sizes = new ResizeObserver(resize);
    const visibility = new IntersectionObserver(entries => {
      seen = entries[0].isIntersecting;
      if (seen) {
        enter();
        invalidate();
      } else {
        lastDraw = 0;
      }
    });
    sizes.observe(area);
    visibility.observe(area);
    redraw.current = invalidate;
    document.addEventListener('visibilitychange', invalidate);
    canvas.addEventListener('webglcontextlost', lose);
    canvas.addEventListener('webglcontextrestored', enter);
    area.addEventListener('pointerdown', grab);
    area.addEventListener('pointermove', move);
    area.addEventListener('lostpointercapture', release);
    area.addEventListener('pointerleave', leave);

    return () => {
      cancelAnimationFrame(frame);
      redraw.current = null;
      sizes.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange', invalidate);
      canvas.removeEventListener('webglcontextlost', lose);
      canvas.removeEventListener('webglcontextrestored', enter);
      area.removeEventListener('pointerdown', grab);
      area.removeEventListener('pointermove', move);
      area.removeEventListener('lostpointercapture', release);
      area.removeEventListener('pointerleave', leave);
      renderer?.dispose();
    };
  }, [compact]);

  return <div className="vault-stage" ref={stage} data-mode={mode} data-motion={motion ? 'on' : 'off'} aria-hidden="true">
    <div className="vault-still"/>
    <canvas ref={surface}/>
    {!compact && motion && <span className="vault-gesture"><span/>Drag to rotate</span>}
  </div>;
}
