import { DoubleSide, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, type Material } from 'three';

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
  finish(new MeshStandardMaterial({ color, roughness, metalness, side: DoubleSide, ...extra }));
const light = (color: number) => finish(new MeshBasicMaterial({ color, side: DoubleSide, toneMapped: false }));

/** Materials by the names in the model file. */
export function createMaterials() {
  const paint = finish(
    new MeshPhysicalMaterial({
      color: PAINT,
      roughness: 0.36,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      side: DoubleSide,
    }),
  );
  const glass = finish(
    new MeshPhysicalMaterial({
      color: 0x06090b,
      roughness: 0.16,
      envMapIntensity: 0.75,
      clearcoat: 0.5,
      clearcoatRoughness: 0.15,
      side: DoubleSide,
    }),
  );
  const tail = surface(0x8a0f0d, 0.3, 0, {
    transparent: true,
    opacity: 0.5,
    emissive: 0x8a0500,
    emissiveIntensity: 0.7,
    envMapIntensity: 0.35,
  });
  const chrome = surface(0xcfd4d8, 0.28, 0.9);
  const grey = surface(0x8a9094, 0.4, 0.6);
  const headlight = surface(0xdfe6ea, 0.3);
  const byName: Record<string, Material> = {
    CarPaint: paint,
    glas: glass,
    glass_surr: glass,
    glass_Alph: glass,
    // Matte, because a shiny roof washes out to white from these cameras.
    roof_glass: surface(0x12171b, 0.75, 0, { envMapIntensity: 0.12 }),
    red_glass: tail,
    orange_glass: tail,
    TL_Map: tail,
    lampL: tail,
    lampR: tail,
    Tail_Light_Emis: light(0xff2418),
    TL_Alpha: surface(0x8a0f0d, 0.4, 0, { transparent: true, opacity: 0.12, depthWrite: false }),
    Chrome_Map_B: chrome,
    Chrome_Rim: chrome,
    chrome_Light: chrome,
    Badge: chrome,
    Metal_Map_TL: grey,
    Metal_Map_B: grey,
    caliper1: surface(0x5c6266, 0.5, 0.7),
    tire: surface(0x0c0d0e, 0.92),
    Black_Plastic_Map_B: surface(0x0d0f10, 0.75),
    Under: surface(0x101214, 0.85),
    joints: surface(0x14181b, 0.8),
    mirrors: surface(0x9fb0bb, 0.15, 0.6),
    Map_C: surface(0x15181b, 0.7),
    HL_Map: headlight,
    Metal_Map_HL: headlight,
    Light_Glass: surface(0x000000, 0.1, 0, { transparent: true, opacity: 0.35 }),
  };
  return { byName, other: surface(0x0a0b0c, 0.55), tail, lit: light(0xffa11a) };
}
