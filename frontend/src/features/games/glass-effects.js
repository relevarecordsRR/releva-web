const randomBetween = (min, max) => min + Math.random() * (max - min);

export function createGlassEffects(canvas, bottles) {
  const context = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const textures = new Map();
  let particles = [];
  let frame = 0;
  let last = 0;
  let scale = 1;

  for (const bottle of bottles) {
    const background = getComputedStyle(bottle.querySelector('.glass')).backgroundImage;
    const url = background.match(/^url\("([^"]+)"\)$/)?.[1];
    if (!url || textures.has(background)) continue;
    const image = new Image();
    image.src = url;
    textures.set(background, image);
  }

  function clearCanvas() {
    context?.clearRect(0, 0, canvas.width / scale, canvas.height / scale);
  }

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    particles = [];
    clearCanvas();
  }

  function draw(fragment) {
    const { x, y, size, age, life, color, ring, angle, shape } = fragment;
    const fade = 1 - age / life;
    context.save();
    context.translate(x, y);
    context.globalAlpha = fade;

    if (ring) {
      context.strokeStyle = color;
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.lineWidth = 1.6;
      context.globalAlpha *= 0.72;
      context.beginPath();
      context.ellipse(0, 0, size * (1.25 - fade), size * (1 - fade) + 1, 0, 0, Math.PI * 2);
      context.stroke();
    } else {
      context.rotate(angle);
      context.scale(Math.cos(angle * 1.7) * 0.7 + 0.3, 1);
      context.fillStyle = color;
      context.strokeStyle = '#ff8596';
      context.lineWidth = 0.85;
      context.beginPath();
      context.moveTo(-size * 0.5, -size * 0.6);
      context.lineTo(size * shape, -size * 0.15);
      context.lineTo(size * 0.12, size);
      context.lineTo(-size * 0.35, size * 0.3);
      context.closePath();
      context.fill();
      context.stroke();
      if (fragment.texture) {
        const { texture, sampleX, sampleY, sampleSize } = fragment;
        context.clip();
        context.filter = fragment.tint;
        context.drawImage(texture, sampleX, sampleY, sampleSize, sampleSize, -size, -size, size * 2, size * 2);
      }
    }
    context.restore();
  }

  function animate(now) {
    const delta = Math.min((now - last) / 1000, 0.035);
    last = now;
    clearCanvas();
    particles = particles.filter((fragment) => {
      fragment.age += delta;
      if (fragment.age >= fragment.life) return false;
      if (!fragment.ring) {
        fragment.vy += 630 * delta;
        fragment.x += fragment.vx * delta;
        fragment.y += fragment.vy * delta;
        fragment.angle += fragment.spin * delta;
        if (fragment.y > fragment.floor && fragment.vy > 0) {
          fragment.y = fragment.floor;
          fragment.vy *= -0.32;
          fragment.vx *= 0.67;
          fragment.spin *= 0.62;
        }
      }
      draw(fragment);
      return true;
    });
    frame = particles.length ? requestAnimationFrame(animate) : 0;
  }

  function shatter(bottle) {
    if (!context || reducedMotion.matches) return;
    const scene = canvas.getBoundingClientRect();
    if (!scene.width || !scene.height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(scene.width * ratio);
    const height = Math.round(scene.height * ratio);
    if (canvas.width !== width || canvas.height !== height || scale !== ratio) {
      clear();
      canvas.width = width;
      canvas.height = height;
      scale = ratio;
      context.setTransform(scale, 0, 0, scale, 0, 0);
    }

    const glassElement = bottle.querySelector('.glass');
    const glass = glassElement.getBoundingClientRect();
    const x = glass.left + glass.width / 2 - scene.left;
    const y = glass.top + glass.height * 0.56 - scene.top;
    const floor = glass.bottom - scene.top;
    const style = getComputedStyle(bottle);
    const color = style.getPropertyValue('--particle-color').trim();
    const tint = style.getPropertyValue('--particle-tint').trim();
    const image = textures.get(getComputedStyle(glassElement).backgroundImage);
    const texture = image?.complete && image.naturalWidth ? image : null;
    const sampleSize = texture ? texture.naturalWidth * 0.22 : 0;
    particles.push({ ring: true, x, y, size: glass.width * 1.8, age: 0, life: 0.36, color });
    for (let index = 0; index < 49; index++) {
      particles.push({
        x: x + randomBetween(-glass.width / 5, glass.width / 5),
        y: y + randomBetween(-glass.height / 3, glass.height / 3),
        vx: randomBetween(-260, 260),
        vy: randomBetween(-310, 45),
        floor,
        size: randomBetween(2, 9),
        angle: randomBetween(0, Math.PI * 2),
        spin: randomBetween(-14, 14),
        shape: randomBetween(0.12, 0.95),
        age: 0,
        life: randomBetween(0.6, 1.25),
        color: index % 5 ? color : '#ff9dad',
        texture: index % 5 ? texture : null,
        tint,
        sampleSize,
        sampleX: texture ? randomBetween(texture.naturalWidth * 0.22, texture.naturalWidth * 0.55) : 0,
        sampleY: texture ? randomBetween(texture.naturalHeight * 0.25, texture.naturalHeight * 0.78) : 0,
      });
    }
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  return { shatter, clear };
}
