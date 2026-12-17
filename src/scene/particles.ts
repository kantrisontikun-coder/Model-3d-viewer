import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Scene } from "@babylonjs/core/scene";

import { upstreamRes } from "../shared/upstream";

/** Stage particles with upstream settings (sceneBuilder.ts:269-291). */
export function createStageParticles(scene: Scene): ParticleSystem {
    const ps = new ParticleSystem("particles", 2000, scene);
    ps.particleTexture = new Texture(upstreamRes("res/assets/flare.png"), scene);
    ps.emitter = Vector3.Zero();
    ps.minEmitBox = new Vector3(-25, -15, -25);
    ps.maxEmitBox = new Vector3(25, 10, 25);
    ps.color1 = new Color4(1, 1, 1, 0.9);
    ps.color2 = new Color4(0.5, 0.5, 0.5, 0.9);
    ps.colorDead = new Color4(0.1, 0.1, 0.1, 0);
    ps.minSize = 0.1;
    ps.maxSize = 0.4;
    ps.minLifeTime = 0.3;
    ps.maxLifeTime = 1.5;
    ps.emitRate = 40;
    ps.blendMode = ParticleSystem.BLENDMODE_ONEONE;
    ps.gravity = new Vector3(0, -9.81, 0);
    ps.direction1 = new Vector3(-7, 8, 3);
    ps.direction2 = new Vector3(7, 8, -3);
    ps.minAngularSpeed = 0;
    ps.maxAngularSpeed = Math.PI;
    ps.minEmitPower = 1;
    ps.maxEmitPower = 3;
    ps.updateSpeed = 0.005;
    ps.renderingGroupId = 1;
    return ps;
}
