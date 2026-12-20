import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { lensOn } from "../play/events";

// renderer.info is reset before every render. Sample after the scene, without
// forcing another frame or patching the browser's WebGL methods.
export default function FrameStats() {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const original = scene.onAfterRender;
    const report: typeof original = function (...args) {
      original.apply(scene, args);
      const count = String(gl.info.render.calls);
      if (gl.domElement.dataset.draws !== count) {
        gl.domElement.dataset.draws = count;
      }
    };
    function update() {
      scene.onAfterRender = lensOn() ? report : original;
      if (!lensOn()) {
        delete gl.domElement.dataset.draws;
      }
      invalidate();
    }
    update();
    window.addEventListener("play:lens", update);
    return () => {
      window.removeEventListener("play:lens", update);
      scene.onAfterRender = original;
      delete gl.domElement.dataset.draws;
    };
  }, [gl, scene, invalidate]);
  return null;
}
