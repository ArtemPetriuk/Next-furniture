import * as THREE from "three";

/**
 * Текстури малюються на canvas у браузері: жодних файлів для завантаження.
 * Кожна створюється один раз і далі береться з кешу.
 */
const cache = new Map<string, THREE.CanvasTexture>();

const makeTexture = (
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  { srgb = false, repeat = 1 }: { srgb?: boolean; repeat?: number } = {},
) => {
  const cached = cache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 4;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, texture);
  return texture;
};

/** Псевдовипадкові числа з зерном: текстура однакова при кожному відкритті. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

/** Дрібне плетіння тканини/велюру (карта рельєфу). */
export const fabricBump = () =>
  makeTexture(
    "fabric",
    256,
    (ctx, size) => {
      const rand = seeded(7);
      const img = ctx.createImageData(size, size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          // Нитки в двох напрямках + шум
          const weave = (Math.sin(x * 1.6) + Math.sin(y * 1.6)) * 18;
          const v = 128 + weave + (rand() - 0.5) * 60;
          const i = (y * size + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    { repeat: 6 },
  );

/** Горіх: волокна вздовж дошки (колір). */
export const walnutMap = () =>
  makeTexture(
    "walnut",
    512,
    (ctx, size) => {
      const rand = seeded(3);
      ctx.fillStyle = "#7b4a2c";
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 170; i++) {
        const y0 = rand() * size;
        const amp = 2 + rand() * 8;
        const freq = 0.004 + rand() * 0.01;
        const phase = rand() * Math.PI * 2;
        const dark = rand() > 0.45;
        ctx.strokeStyle = dark
          ? `rgba(52,28,15,${0.08 + rand() * 0.25})`
          : `rgba(170,112,70,${0.06 + rand() * 0.16})`;
        ctx.lineWidth = 0.6 + rand() * 2.4;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 8) {
          const y = y0 + Math.sin(x * freq * Math.PI * 2 + phase) * amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    { srgb: true, repeat: 1 },
  );


/**
 * Зерно шкіри (карта нормалей): дрібні «камінці» з борозенками між ними,
 * як у тисненої екошкіри. Комірки Вороного на сітці, що повторюється без швів.
 */
export const leatherNormal = () =>
  makeTexture("leather", 512, (ctx, size) => {
    const rand = seeded(11);
    const cells = 56; // ~9 px на камінець
    const step = size / cells;
    const pts = new Float32Array(cells * cells * 2);
    for (let i = 0; i < cells * cells; i++) {
      pts[i * 2] = rand();
      pts[i * 2 + 1] = rand();
    }

    // Висота: F2 − F1 (відстань до межі комірки) → камінці опуклі, борозенки вузькі
    const height = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const cy = Math.floor(y / step);
      for (let x = 0; x < size; x++) {
        const cx = Math.floor(x / step);
        let f1 = Infinity;
        let f2 = Infinity;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const gx = (cx + ox + cells) % cells;
            const gy = (cy + oy + cells) % cells;
            const k = (gy * cells + gx) * 2;
            const px = (cx + ox + pts[k]) * step;
            const py = (cy + oy + pts[k + 1]) * step;
            const d = (px - x) ** 2 + (py - y) ** 2;
            if (d < f1) {
              f2 = f1;
              f1 = d;
            } else if (d < f2) f2 = d;
          }
        }
        const edge = (Math.sqrt(f2) - Math.sqrt(f1)) / step;
        height[y * size + x] = Math.min(1, edge * 2.2) ** 0.6 + (rand() - 0.5) * 0.08;
      }
    }

    // Нормалі з градієнта висоти (з урахуванням повтору)
    const img = ctx.createImageData(size, size);
    const at = (x: number, y: number) =>
      height[((y + size) % size) * size + ((x + size) % size)];
    const strength = 2.2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
        const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
        const len = Math.hypot(dx, dy, 1);
        const i = (y * size + x) * 4;
        img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
        img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
        img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });

/**
 * Волокна дуба (сірі множники ~0.7–1.0, не колір): шафа множить на них свій колір,
 * тож та сама текстура годиться для будь-якого відтінку дерева. Волокна — вздовж v.
 */
export const oakGrain = () =>
  makeTexture("oak", 512, (ctx, size) => {
    const rand = seeded(5);
    ctx.fillStyle = "rgb(222,222,222)";
    ctx.fillRect(0, 0, size, size);
    // Поздовжні волокна з легкою хвилею; кінці збігаються, тож шву по v немає
    for (let i = 0; i < 150; i++) {
      const x0 = rand() * size;
      const amp = 1 + rand() * 6;
      const phase = rand() * Math.PI * 2;
      const waves = 1 + Math.floor(rand() * 2);
      const dark = rand() > 0.35;
      ctx.strokeStyle = dark
        ? `rgba(40,40,40,${0.05 + rand() * 0.16})`
        : `rgba(255,255,255,${0.05 + rand() * 0.12})`;
      ctx.lineWidth = 0.5 + rand() * 2.2;
      for (const shift of [-size, 0, size]) {
        ctx.beginPath();
        for (let y = 0; y <= size; y += 8) {
          const x = x0 + shift + Math.sin((y / size) * Math.PI * 2 * waves + phase) * amp;
          if (y === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    // Кілька «соборних» дуг, як на дубовому шпоні
    for (let f = 0; f < 4; f++) {
      const cx = rand() * size;
      const cy = rand() * size;
      for (let k = 1; k <= 7; k++) {
        ctx.strokeStyle = `rgba(40,40,40,${0.06 + rand() * 0.08})`;
        ctx.lineWidth = 0.8 + rand() * 1.2;
        const w = k * 5;
        ctx.beginPath();
        ctx.moveTo(cx - w, cy + 90 + k * 14);
        ctx.quadraticCurveTo(cx, cy - k * 10, cx + w, cy + 90 + k * 14);
        ctx.stroke();
      }
    }
  });

/**
 * Кімната для відображень у дзеркалі й склі (equirect, 360°): стеля, світлі стіни,
 * вікно, двері й дерев'яна підлога. Без неї дзеркало відбивало б порожнечу.
 */
export const roomEnv = () => {
  const texture = makeTexture(
    "room",
    512,
    (ctx, size) => {
      // Горизонт нижче середини: камера дивиться згори, і дзеркало мало б відбивати
      // лише підлогу (схоже на дерев'яну панель), а так у ньому видно стіни й вікно
      const horizon = size * 0.66;
      const wall = ctx.createLinearGradient(0, 0, 0, horizon);
      wall.addColorStop(0, "#fbfaf7");
      wall.addColorStop(0.3, "#eeeae3");
      wall.addColorStop(1, "#ddd6cb");
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, size, horizon);
      const floor = ctx.createLinearGradient(0, horizon, 0, size);
      floor.addColorStop(0, "#cfc6ba");
      floor.addColorStop(0.35, "#a88a6a");
      floor.addColorStop(1, "#7d5c40");
      ctx.fillStyle = floor;
      ctx.fillRect(0, horizon, size, size - horizon);
      // Плінтус
      ctx.fillStyle = "#f4f1ec";
      ctx.fillRect(0, horizon - 6, size, 6);
      // Предмети по колу кімнати, щоб у дзеркалі під будь-яким кутом щось було видно
      const rect = (color: string, u: number, v: number, w: number, h: number) => {
        ctx.fillStyle = color;
        ctx.fillRect(u * size, v * size, w * size, h * size);
      };
      for (const u0 of [0.06, 0.56]) {
        // Вікно з рамою й шторами
        rect("#c9bfb1", u0 - 0.025, 0.2, 0.025, 0.46);
        rect("#c9bfb1", u0 + 0.16, 0.2, 0.025, 0.46);
        rect("#ffffff", u0, 0.22, 0.16, 0.34);
        rect("#d9d3c9", u0 + 0.077, 0.22, 0.006, 0.34);
        rect("#d9d3c9", u0, 0.37, 0.16, 0.005);
        // Світлий комод під вікном (темне дерево в дзеркалі схоже на дерев'яну панель)
        rect("#e4ded5", u0 + 0.005, 0.56, 0.15, 0.1);
        rect("#bdb4a7", u0 + 0.005, 0.605, 0.15, 0.004);
      }
      for (const u0 of [0.31, 0.81]) {
        // Двері з лиштвою
        rect("#ffffff", u0 - 0.008, 0.27, 0.086, 0.39);
        rect("#ece8e1", u0, 0.28, 0.07, 0.38);
        rect("#b9b1a5", u0 + 0.058, 0.47, 0.006, 0.012);
        // Картина й рослина поруч
        rect("#7f8f86", u0 + 0.11, 0.3, 0.07, 0.09);
        rect("#f3efe8", u0 + 0.118, 0.31, 0.054, 0.07);
        ctx.fillStyle = "#5f7a52";
        ctx.beginPath();
        ctx.ellipse((u0 + 0.215) * size, 0.55 * size, 0.03 * size, 0.07 * size, 0, 0, Math.PI * 2);
        ctx.fill();
        rect("#b9a58c", u0 + 0.2, 0.6, 0.03, 0.06);
      }

      // Одне розмиття на все полотно (а не на кожен штрих — інакше сторінка зависає)
      const copy = document.createElement("canvas");
      copy.width = copy.height = size;
      copy.getContext("2d")!.drawImage(ctx.canvas, 0, 0);
      ctx.filter = "blur(2px)";
      ctx.drawImage(copy, 0, 0);
      ctx.filter = "none";
    },
    { srgb: true },
  );
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
};

/** Діагональні відблиски на дзеркалі (прозора текстура, накладається поверх). */
export const mirrorSheen = () =>
  makeTexture(
    "mirror-sheen",
    256,
    (ctx, size) => {
      ctx.clearRect(0, 0, size, size);
      const band = (from: number, width: number, alpha: number) => {
        const g = ctx.createLinearGradient(0, size, size, 0);
        g.addColorStop(Math.max(0, from - width), "rgba(255,255,255,0)");
        g.addColorStop(from, `rgba(255,255,255,${alpha})`);
        g.addColorStop(Math.min(1, from + width), "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      };
      band(0.38, 0.08, 0.32);
      band(0.5, 0.03, 0.22);
      band(0.68, 0.05, 0.14);
    },
    { srgb: true },
  );
