import * as THREE from 'three';

export interface ClothUniforms {
  uTime: { value: number };
  uFlipVel: { value: number };
  uSwayVel: { value: number };
  uStiffness: { value: number };
  uPhase: { value: number };
}

export function attachClothShader(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  stiffness = 0.38,
  phase = 0
): ClothUniforms {
  const uniforms: ClothUniforms = {
    uTime: { value: 0 },
    uFlipVel: { value: 0 },
    uSwayVel: { value: 0 },
    uStiffness: { value: stiffness },
    uPhase: { value: phase },
  };

  material.userData.clothUniforms = uniforms;
  material.customProgramCacheKey = () => 'naiyetu-cloth-v1';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uFlipVel = uniforms.uFlipVel;
    shader.uniforms.uSwayVel = uniforms.uSwayVel;
    shader.uniforms.uStiffness = uniforms.uStiffness;
    shader.uniforms.uPhase = uniforms.uPhase;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      attribute vec3 aClothWeight;
      uniform float uTime;
      uniform float uFlipVel;
      uniform float uSwayVel;
      uniform float uStiffness;
      uniform float uPhase;
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      {
        float cwN = aClothWeight.x;
        float flexN = 1.0 - clamp(uStiffness, 0.0, 0.85) * 0.65;
        float lagN = clamp(-uFlipVel * 0.085, -0.42, 0.42) * (cwN * cwN) * flexN;
        float cn = cos(lagN);
        float sn = sin(lagN);
        objectNormal.xz = vec2(
          objectNormal.x * cn - objectNormal.z * sn,
          objectNormal.x * sn + objectNormal.z * cn
        );
      }
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        float cw = aClothWeight.x;
        float edge = aClothWeight.y;
        float w2 = cw * cw;
        float flex = 1.0 - clamp(uStiffness, 0.0, 0.85) * 0.65;

        // 1. Continuous gentle studio air draft traveling vertically down the fabric
        float draft = sin(uTime * 1.85 + uPhase + transformed.x * 5.2 - transformed.y * 4.4) * 0.012
                    + cos(uTime * 1.15 + uPhase * 1.7 + transformed.x * 8.4) * 0.005;

        // 2. Angular flip lag: bottom hem trails smoothly behind hanger shoulders
        float lagAngle = clamp(-uFlipVel * 0.085, -0.42, 0.42) * w2 * flex;
        float ca = cos(lagAngle);
        float sa = sin(lagAngle);
        transformed.xz = vec2(
          transformed.x * ca - transformed.z * sa,
          transformed.x * sa + transformed.z * ca
        );

        // 3. Edge flutter & slide inertia drag
        float flutter = sin(uTime * 7.2 + uPhase + transformed.y * 9.5) * min(abs(uFlipVel), 6.0) * 0.0055 * cw * (0.35 + edge);
        transformed.z += (draft + flutter) * w2 * flex;
        transformed.x += clamp(-uSwayVel * 0.042, -0.14, 0.14) * w2 * flex;
      }
      `
    );
  };

  material.needsUpdate = true;
  return uniforms;
}