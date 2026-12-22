import { MeshBasicMaterial, MeshStandardMaterial, type Material } from 'three';

/**
 * The one colour to change for another paint. White is a placeholder until the owner
 * confirms the car's real colour.
 */
const PAINT = '#d3d7db';

/**
 * The car is drawn into a picture first. three.js leaves such pictures unfinished (linear
 * and not tone mapped), so these finish the colours here, exactly as on the screen.
 */
function finish<M extends Material>(material: M): M {
  const toned = material.toneMapped;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', (toned ? '#include <tonemapping_pars_fragment>\n' : '') + 'void main() {')
      .replace(
        '#include <tonemapping_fragment>',
        toned ? 'gl_FragColor.rgb = NeutralToneMapping(gl_FragColor.rgb);' : '',
      )
      .replace('#include <colorspace_fragment>', 'gl_FragColor = sRGBTransferOETF(gl_FragColor);');
  };
  material.customProgramCacheKey = () => `finished-${toned}`;
  return material;
}

type Extra = ConstructorParameters<typeof MeshStandardMaterial>[0];
const surface = (color: string | number, roughness: number, metalness = 0, extra: Extra = {}) =>
  finish(new MeshStandardMaterial({ color, roughness, metalness, ...extra }));
const light = (color: number) => finish(new MeshBasicMaterial({ color, toneMapped: false }));

/**
 * Materials by the names in car.glb, which scripts/lighten-car.mjs gives them. Every
 * triangle there faces the camera, so only one side is drawn.
 */
export function createMaterials() {
  const tail = surface(0x8a0f0d, 0.3, 0, {
    transparent: true,
    opacity: 0.5,
    emissive: 0x8a0500,
    emissiveIntensity: 0.7,
    envMapIntensity: 0.35,
  });
  const byName: Record<string, Material> = {
    paint: surface(PAINT, 0.32, 0.05, { envMapIntensity: 0.94 }),
    glass: surface(0x0a0d0f, 0.15, 0, { envMapIntensity: 1.5 }),
    // Matte, because a shiny roof washes out to white from these cameras.
    roof: surface(0x12171b, 0.75, 0, { envMapIntensity: 0.12 }),
    tail,
    lampL: tail,
    lampR: tail,
    tailLit: light(0xff2418),
    tailCover: surface(0x8a0f0d, 0.4, 0, { transparent: true, opacity: 0.12, depthWrite: false }),
    chrome: surface(0xcfd4d8, 0.28, 0.9),
    grey: surface(0x8a9094, 0.4, 0.6),
    mirror: surface(0x9fb0bb, 0.15, 0.6),
    headlight: surface(0xdfe6ea, 0.3),
    headlightCover: surface(0x000000, 0.1, 0, { transparent: true, opacity: 0.35 }),
    black: surface(0x0d0f10, 0.72),
  };
  return { byName, other: surface(0x0d0f10, 0.72), tail, lit: light(0xffa11a) };
}
