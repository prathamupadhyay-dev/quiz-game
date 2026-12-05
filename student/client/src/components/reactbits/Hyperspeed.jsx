import React, { useEffect, useRef } from 'react';

/**
 * React Bits - Hyperspeed
 * High-performance canvas-based 3D silver starfield & warp tunnel.
 * Smoothly accelerates on screen transitions without resetting star positions.
 */
export default function Hyperspeed({
  isWarping = false,
  starCount = 460,
  speed = 1.35,
  warpSpeed = 34,
  starColor = '#FFFFFF',
  trailColor = '#E4E4E7',
  className = ''
}) {
  const canvasRef = useRef(null);
  const animFrameId = useRef(null);
  const currentSpeedRef = useRef(speed);
  const starsRef = useRef([]);
  const isWarpingPropRef = useRef(isWarping);
  const eventWarpUntilRef = useRef(0);
  const configRef = useRef({ speed, warpSpeed, starColor, trailColor });

  useEffect(() => {
    isWarpingPropRef.current = isWarping;
  }, [isWarping]);

  useEffect(() => {
    configRef.current = { speed, warpSpeed, starColor, trailColor };
  }, [speed, warpSpeed, starColor, trailColor]);

  useEffect(() => {
    const handleWarpEvent = (e) => {
      const duration = Number(e?.detail?.duration) || 550;
      eventWarpUntilRef.current = Math.max(eventWarpUntilRef.current, Date.now() + duration);
    };
    window.addEventListener('zync:warp', handleWarpEvent);
    return () => window.removeEventListener('zync:warp', handleWarpEvent);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const silverPalette = ['#FFFFFF', '#E4E4E7', '#D4D4D8', '#A1A1AA'];
    const maxDepth = 1500;

    starsRef.current = Array.from({ length: starCount }, () => ({
      x: (Math.random() - 0.5) * width * 2,
      y: (Math.random() - 0.5) * height * 2,
      z: Math.random() * maxDepth,
      prevZ: maxDepth,
      size: Math.random() * 1.6 + 0.5,
      hue: silverPalette[Math.floor(Math.random() * silverPalette.length)]
    }));

    const render = () => {
      const { speed: baseSpeed, warpSpeed: maxWarp, trailColor: warpColor } = configRef.current;
      const warpingNow = isWarpingPropRef.current || Date.now() < eventWarpUntilRef.current;

      const targetSpeed = warpingNow ? maxWarp : baseSpeed;
      currentSpeedRef.current += (targetSpeed - currentSpeedRef.current) * 0.1;
      const curSpeed = currentSpeedRef.current;

      const cx = width / 2;
      const cy = height / 2;

      ctx.fillStyle = warpingNow ? 'rgba(0, 0, 0, 0.28)' : 'rgba(0, 0, 0, 0.84)';
      ctx.fillRect(0, 0, width, height);

      const fov = 350;

      for (let i = 0; i < starsRef.current.length; i++) {
        const star = starsRef.current[i];
        star.prevZ = star.z;
        star.z -= curSpeed;

        if (star.z <= 0) {
          star.z = maxDepth;
          star.prevZ = maxDepth;
          star.x = (Math.random() - 0.5) * width * 2;
          star.y = (Math.random() - 0.5) * height * 2;
        }

        const k = fov / star.z;
        const px = star.x * k + cx;
        const py = star.y * k + cy;

        if (px >= 0 && px <= width && py >= 0 && py <= height) {
          const prevK = fov / star.prevZ;
          const prevPx = star.x * prevK + cx;
          const prevPy = star.y * prevK + cy;

          const alpha = Math.min(1, (1 - star.z / maxDepth) * 1.45);

          ctx.beginPath();
          ctx.moveTo(prevPx, prevPy);
          ctx.lineTo(px, py);
          ctx.strokeStyle = warpingNow ? warpColor : star.hue;
          ctx.lineWidth = warpingNow ? star.size * 2.1 : star.size;
          ctx.globalAlpha = alpha;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(px, py, star.size * (warpingNow ? 1.55 : 1), 0, Math.PI * 2);
          ctx.fillStyle = star.hue;
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      animFrameId.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
    };
  }, [starCount]);

  return (
    <canvas
      ref={canvasRef}
      className={`fixed inset-0 w-full h-full pointer-events-none z-0 ${className}`}
    />
  );
}
