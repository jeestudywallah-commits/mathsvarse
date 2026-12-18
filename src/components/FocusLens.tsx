'use client';
import React, { useEffect, useRef, useState } from 'react';
import './FocusLens.css';

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec2 center;
uniform vec2 rangeUV;
uniform float bend;
uniform float split;
uniform float diameter;
out vec4 color;
void main(){
 vec2 d = gl_FragCoord.xy / diameter * 2.0 - 1.0;
 d.y *= -1.0;
 float r = length(d);
 float fringe = smoothstep(0.52, 1.0, r);
 float lip = smoothstep(0.86, 1.0, r);
 vec2 delta = d * rangeUV;
 vec2 p = center + delta * (1.0 + bend * (0.14 * fringe + 0.38 * lip * lip));
 vec2 chroma = delta * split * (0.022 * fringe + 0.091 * lip);
 vec3 tex = vec3(
   texture(photo, clamp(p + chroma, vec2(0.0), vec2(1.0))).r,
   texture(photo, clamp(p, vec2(0.0), vec2(1.0))).g,
   texture(photo, clamp(p - chroma, vec2(0.0), vec2(1.0))).b
 );
 float azimuth = dot(d, vec2(-0.49, -0.87));
 float light = pow(abs(azimuth), 6.0);
 float crescent = exp(-abs(r - 0.978) * 100.0);
 float fleck = smoothstep(0.68, 0.98, azimuth) * (1.0 - smoothstep(0.0, 1.0, abs(r - 0.905) * 16.0));
 tex *= 1.0 - 0.21 * lip;
 tex = mix(tex, vec3(0.91, 0.965, 1.0), min(1.0, crescent * (0.44 + light) + 0.4 * fleck + fringe * max(0.0, azimuth) * 0.065));
 color = vec4(tex, 1.0);
}`;

const VERTEX = `#version 300 es
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

function createProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;
  const attach = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  };
  attach(gl.VERTEX_SHADER, VERTEX);
  attach(gl.FRAGMENT_SHADER, FRAGMENT);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  return program;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b));

interface MagnifierController {
  draw: (
    cx: number,
    cy: number,
    rangeX: number,
    rangeY: number,
    diameterPx: number,
    bendVal: number,
    splitVal: number
  ) => void;
  dispose: () => void;
}

function createMagnifier(el: HTMLCanvasElement, img: HTMLImageElement): MagnifierController | null {
  const gl = el.getContext('webgl2', { antialias: false, depth: false, alpha: false });
  if (!gl) return null;
  const program = createProgram(gl);
  if (!program) return null;
  const texture = gl.createTexture();
  if (!texture) {
    gl.deleteProgram(program);
    return null;
  }

  const dispose = () => {
    gl.deleteTexture(texture);
    gl.useProgram(null);
    gl.deleteProgram(program);
  };

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  } catch {
    dispose();
    return null;
  }

  const uPhoto = gl.getUniformLocation(program, 'photo');
  const uCenter = gl.getUniformLocation(program, 'center');
  const uRange = gl.getUniformLocation(program, 'rangeUV');
  const uBend = gl.getUniformLocation(program, 'bend');
  const uSplit = gl.getUniformLocation(program, 'split');
  const uDiam = gl.getUniformLocation(program, 'diameter');

  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(uPhoto, 0);

  const draw = (
    cx: number,
    cy: number,
    rangeX: number,
    rangeY: number,
    diameterPx: number,
    bendVal: number,
    splitVal: number
  ) => {
    if (el.width !== diameterPx || el.height !== diameterPx) {
      el.width = diameterPx;
      el.height = diameterPx;
    }
    gl.viewport(0, 0, diameterPx, diameterPx);
    gl.uniform2f(uCenter, cx, cy);
    gl.uniform2f(uRange, rangeX, rangeY);
    gl.uniform1f(uBend, bendVal);
    gl.uniform1f(uSplit, splitVal);
    gl.uniform1f(uDiam, diameterPx);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return { draw, dispose };
}

export interface FocusLensProps {
  src: string;
  alt?: string;
  diameter?: number;
  zoom?: number;
  bend?: number;
  split?: number;
  className?: string;
}

export const FocusLens: React.FC<FocusLensProps> = ({
  src,
  alt = 'Magnified 3D inspection view',
  diameter = 168,
  zoom = 2.4,
  bend = 0.85,
  split = 0.65,
  className = '',
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const magRef = useRef<MagnifierController | null>(null);

  const [active, setActive] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.5 });
  const [fallbackMode, setFallbackMode] = useState(false);

  const posRef = useRef(pos);
  posRef.current = pos;

  useEffect(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !src) return;

    let cancelled = false;
    const setup = () => {
      if (cancelled) return;
      magRef.current?.dispose();
      const ctrl = createMagnifier(canvas, img);
      if (!ctrl) {
        setFallbackMode(true);
        return;
      }
      setFallbackMode(false);
      magRef.current = ctrl;
      renderAt(posRef.current.x, posRef.current.y);
    };

    if (img.complete && img.naturalWidth > 0) {
      setup();
    } else {
      img.addEventListener('load', setup, { once: true });
    }

    return () => {
      cancelled = true;
      img.removeEventListener('load', setup);
      magRef.current?.dispose();
      magRef.current = null;
    };
  }, [src]);

  const renderAt = (nx: number, ny: number) => {
    const wrap = wrapRef.current;
    const mag = magRef.current;
    const img = imgRef.current;
    if (!wrap || !img) return;
    const rect = wrap.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    if (mag) {
      const rPx = diameter / 2;
      const rx = rPx / (w * zoom);
      const ry = rPx / (h * zoom);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      mag.draw(nx, ny, rx, ry, Math.round(diameter * dpr), bend, split);
    }
  };

  useEffect(() => {
    if (active) {
      renderAt(pos.x, pos.y);
    }
  }, [pos, active, diameter, zoom, bend, split]);

  const updateFromClient = (clientX: number, clientY: number) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const nx = clamp((clientX - rect.left) / Math.max(1, rect.width), 0.02, 0.98);
    const ny = clamp((clientY - rect.top) / Math.max(1, rect.height), 0.02, 0.98);
    setPos({ x: nx, y: ny });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinned) return;
    setActive(true);
    updateFromClient(e.clientX, e.clientY);
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    updateFromClient(e.clientX, e.clientY);
    setActive(true);
    setPinned((p) => !p);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = 0.04;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActive(true);
      setPos((p) => ({ ...p, x: clamp(p.x - step, 0.02, 0.98) }));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActive(true);
      setPos((p) => ({ ...p, x: clamp(p.x + step, 0.02, 0.98) }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(true);
      setPos((p) => ({ ...p, y: clamp(p.y - step, 0.02, 0.98) }));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(true);
      setPos((p) => ({ ...p, y: clamp(p.y + step, 0.02, 0.98) }));
    } else if (e.key === ' ') {
      e.preventDefault();
      setPinned((p) => !p);
    } else if (e.key === 'Escape') {
      setPinned(false);
    }
  };

  const wrapRect = wrapRef.current?.getBoundingClientRect();
  const lensX = (wrapRect?.width ?? 600) * pos.x - diameter / 2;
  const lensY = (wrapRect?.height ?? 400) * pos.y - diameter / 2;

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      role="region"
      aria-label="Magnifier Lens Inspector"
      onPointerMove={handlePointerMove}
      onPointerDown={(e) => {
        setActive(true);
        updateFromClient(e.clientX, e.clientY);
      }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`focus-lens-wrap ${pinned ? 'is-pinned' : ''} ${className}`}
    >
      <img ref={imgRef} src={src} alt={alt} className="focus-lens-img" />

      {!fallbackMode ? (
        <canvas
          ref={canvasRef}
          className={`focus-lens-glass ${active ? 'is-active' : ''} ${pinned ? 'is-pinned' : ''}`}
          style={{
            width: diameter,
            height: diameter,
            transform: `translate3d(${lensX}px, ${lensY}px, 0)`,
          }}
        />
      ) : (
        <div
          className={`focus-lens-glass ${active ? 'is-active' : ''} ${pinned ? 'is-pinned' : ''}`}
          style={{
            width: diameter,
            height: diameter,
            transform: `translate3d(${lensX}px, ${lensY}px, 0)`,
            backgroundImage: `url(${src})`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: `${(wrapRect?.width ?? 600) * zoom}px ${(wrapRect?.height ?? 400) * zoom}px`,
            backgroundPosition: `${pos.x * 100}% ${pos.y * 100}%`,
          }}
        />
      )}

      <div className="focus-lens-hint">
        {pinned ? 'Lens Pinned (Click to move)' : 'Move to zoom · Click to pin'}
      </div>
    </div>
  );
};
