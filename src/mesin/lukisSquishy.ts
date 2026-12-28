import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Group,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';
import type { Badan } from './badan';
import type { Bantal } from './bantal';

const VERTEX = /* glsl */ `
  attribute vec3 normalAsal;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vNormalAsal;
  void main() {
    vUv = uv;
    vNormal = mat3(modelMatrix) * normal;
    vNormalAsal = normalAsal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/*
 * Gambar dari desain sudah punya terang dan gelap sendiri. Cahaya di sini hanya
 * menambahkan perubahan terhadap bentuk asal, jadi squishy yang diam tampak
 * persis seperti gambarnya dan lekukan jari tetap terlihat.
 */
const FRAGMENT = /* glsl */ `
  uniform sampler2D gambar;
  uniform float kilap;
  uniform float timbul;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vNormalAsal;
  const vec3 CAHAYA = vec3(-0.36, 0.56, 0.745);
  void main() {
    vec4 warna = texture2D(gambar, vUv);
    if (warna.a < 0.03) discard;
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 asal = normalize(vNormalAsal);
    float beda = dot(n, CAHAYA) - dot(asal, CAHAYA);
    float terang = 1.0 + 0.5 * beda + timbul * (dot(asal, CAHAYA) - 0.745);
    vec3 pantul = reflect(-CAHAYA, n);
    float kilat = pow(max(pantul.z, 0.0), 26.0) * kilap * smoothstep(0.02, 0.25, abs(beda));
    gl_FragColor = vec4(warna.rgb * clamp(terang, 0.35, 1.35) + kilat, warna.a);
  }
`;

export interface Letak {
  x: number;
  y: number;
  /** Lebar badan dalam piksel layar. */
  ukuran: number;
  putaran: number;
  miringX: number;
  miringY: number;
}

/** Menggambar satu squishy dengan Three.js di kanvas transparan. */
export class LukisSquishy {
  readonly kanvas = document.createElement('canvas');
  private renderer: WebGLRenderer;
  private adegan = new Scene();
  private lensa = new OrthographicCamera(0, 1, 0, -1, -4000, 4000);
  private grup = new Group();
  private bahan?: ShaderMaterial;
  private depan?: BufferGeometry;
  private belakang?: BufferGeometry;

  constructor() {
    this.renderer = new WebGLRenderer({ canvas: this.kanvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0, 0);
    this.adegan.add(this.grup);
  }

  ukur(lebar: number, tinggi: number, rasio: number) {
    this.renderer.setSize(Math.round(lebar * rasio), Math.round(tinggi * rasio), false);
    this.lensa.right = lebar;
    this.lensa.bottom = -tinggi;
    this.lensa.updateProjectionMatrix();
  }

  pasang(bantal: Bantal, { kilap, timbul }: { kilap: number; timbul: number }) {
    this.lepas();
    const tekstur = new CanvasTexture(bantal.tekstur);
    tekstur.colorSpace = NoColorSpace;
    tekstur.minFilter = LinearMipmapLinearFilter;
    tekstur.anisotropy = 4;
    this.bahan = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { gambar: { value: tekstur }, kilap: { value: kilap }, timbul: { value: timbul } },
      transparent: true,
      side: DoubleSide,
    });

    const buat = (sisi: 1 | -1) => {
      const g = new BufferGeometry();
      const posisi = bantal.asal.slice();
      if (sisi < 0) for (let i = 2; i < posisi.length; i += 3) posisi[i] *= -1;
      g.setAttribute('position', new BufferAttribute(posisi, 3).setUsage(DynamicDrawUsage));
      g.setAttribute('uv', new BufferAttribute(bantal.uv, 2));
      const indeks = sisi > 0 ? bantal.indeks : bantal.indeks.slice().reverse();
      g.setIndex(new BufferAttribute(indeks, 1));
      g.computeVertexNormals();
      g.setAttribute('normalAsal', g.getAttribute('normal').clone());
      const mesh = new Mesh(g, this.bahan);
      mesh.frustumCulled = false;
      mesh.renderOrder = sisi; // Sisi belakang dulu, supaya tepi transparannya menyatu.
      this.grup.add(mesh);
      return g;
    };
    this.belakang = buat(-1);
    this.depan = buat(1);
  }

  gambar(badan: Badan, letak: Letak) {
    for (const [g, posisi] of [
      [this.depan, badan.depan],
      [this.belakang, badan.belakang],
    ] as const) {
      if (!g) return;
      const p = g.getAttribute('position') as BufferAttribute;
      p.copyArray(posisi);
      p.needsUpdate = true;
      g.computeVertexNormals();
    }
    this.grup.position.set(letak.x, -letak.y, 0);
    this.grup.setRotationFromEuler(new Euler(letak.miringY, letak.miringX, -letak.putaran, 'XYZ'));
    this.grup.scale.setScalar(Math.max(letak.ukuran, 0.001));
    this.renderer.render(this.adegan, this.lensa);
  }

  private lepas() {
    this.grup.clear();
    this.depan?.dispose();
    this.belakang?.dispose();
    (this.bahan?.uniforms.gambar.value as CanvasTexture | undefined)?.dispose();
    this.bahan?.dispose();
    this.depan = this.belakang = this.bahan = undefined;
  }

  tutup() {
    this.lepas();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
