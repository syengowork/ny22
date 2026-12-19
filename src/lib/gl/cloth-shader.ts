import * as THREE from 'three';

export interface ClothUniforms {
  uTime: { value: number };
  uFlipVel: { value: number };
  uSwayVel: { value: number };
  uStiffness: { value: number };
  uMass: { value: number };
  uPhase: { value: number };
}

/**
 * GPU vertex shader for hanging garments (glTF Y-up space: X=width, Y=vertical, Z=front-to-back depth).
 * Reads aClothWeight (remapped from glTF COLOR_0 in models.ts):
 *   .x = vertical hang flexibility (0 at hanger -> 1 at bottom hem)
 *   .y = lateral edge flexibility (0 at center -> 1 at side seams/cuffs)
 *   .z = region mask (0 = torso, 1 = sleeve for independent cuff flutter)
 * Updates BOTH vertex positions and analytical surface normals so lighting tracks cloth ripples.
 */
export function attachClothShader(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  stiffness = 0.38,
  phase = 0,
  mass = 0.38
): ClothUniforms {
  const uniforms: ClothUniforms = {
    uTime: { value: 0 },
    uFlipVel: { value: 0 },
    uSwayVel: { value: 0 },
    uStiffness: { value: stiffness },
    uMass: { value: mass },
    uPhase: { value: phase },
  };

  material.userData.clothUniforms = uniforms;
  material.customProgramCacheKey = () => 'naiyetu-cloth-v2';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uFlipVel = uniforms.uFlipVel;
    shader.uniforms.uSwayVel = uniforms.uSwayVel;
    shader.uniforms.uStiffness = uniforms.uStiffness;
    shader.uniforms.uMass = uniforms.uMass;
    shader.uniforms.uPhase = uniforms.uPhase;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      attribute vec3 aClothWeight;
      uniform float uTime;
      uniform float uFlipVel;
      uniform float uSwayVel;
      uniform float uStiffness;
      uniform float uMass;
      uniform float uPhase;

      void nyClothDisplace(vec3 p, vec3 w, out vec3 delta, out float lagAngle, out vec2 billowSlope) {
        float cw = w.x;
        float edge = w.y;
        float isSleeve = w.z;
        float w2 = cw * cw;
        float invMass = clamp(0.42 / max(uMass, 0.22), 0.45, 1.35);
        float flex = (1.0 - clamp(uStiffness, 0.0, 0.85) * 0.62) * sqrt(invMass);

        // 1. Front-to-back studio airflow billowing (Z is front-to-back in glTF Y-up space)
        float phaseA = uTime * 1.75 + uPhase + p.x * 5.0 - p.y * 4.2;
        float phaseB = uTime * 1.10 + uPhase * 1.6 + p.x * 7.8;
        float billowAmp = (0.011 + 0.008 * isSleeve) * w2 * flex;
        float dzAir = (sin(phaseA) + 0.42 * cos(phaseB)) * billowAmp;

        // Analytical partial derivatives of front-to-back billowing for accurate shading normals
        float dDzDx = (5.0 * cos(phaseA) - 0.42 * 7.8 * sin(phaseB)) * billowAmp;
        float dDzDy = (-4.2 * cos(phaseA)) * billowAmp;

        // 2. Angular flip lag (hem & sleeves trail behind hanger rotation)
        float sleeveBoost = 1.0 + 0.35 * isSleeve;
        lagAngle = clamp(-uFlipVel * 0.075, -0.38, 0.38) * w2 * flex * sleeveBoost;

        // 3. Independent sleeve cuff flutter & hem trailing under motion
        float flutterAmp = min(abs(uFlipVel) + abs(uSwayVel) * 0.5, 6.0) * (0.0042 + 0.0045 * isSleeve) * cw * (0.30 + edge) * flex;
        float phaseF = uTime * (6.8 + 1.8 * isSleeve) + uPhase + p.y * 9.0;
        float dzFlutter = sin(phaseF) * flutterAmp;
        dDzDy += 9.0 * cos(phaseF) * flutterAmp;

        // 4. Lateral rail-slide inertia drag
        float dxDrag = clamp(-uSwayVel * 0.036, -0.12, 0.12) * w2 * flex * sleeveBoost;

        delta = vec3(dxDrag, 0.0, dzAir + dzFlutter);
        billowSlope = vec2(dDzDx, dDzDy);
      }
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      {
        vec3 _nyDeltaN;
        float _nyLagN;
        vec2 _nySlopeN;
        nyClothDisplace(position, aClothWeight, _nyDeltaN, _nyLagN, _nySlopeN);

        // Rotate normal for angular twist lag around vertical Y axis
        float cn = cos(_nyLagN);
        float sn = sin(_nyLagN);
        objectNormal.xz = vec2(
          objectNormal.x * cn - objectNormal.z * sn,
          objectNormal.x * sn + objectNormal.z * cn
        );

        // Perturb normal analytically from front-to-back billowing slope
        objectNormal = normalize(objectNormal + vec3(-_nySlopeN.x, -_nySlopeN.y, 0.0) * 0.65);
      }
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        vec3 _nyDelta;
        float _nyLag;
        vec2 _nySlope;
        nyClothDisplace(transformed, aClothWeight, _nyDelta, _nyLag, _nySlope);

        float ca = cos(_nyLag);
        float sa = sin(_nyLag);
        transformed.xz = vec2(
          transformed.x * ca - transformed.z * sa,
          transformed.x * sa + transformed.z * ca
        );
        transformed += _nyDelta;
      }
      `
    );
  };

  material.needsUpdate = true;
  return uniforms;
}