import './gate-scene.css';
import backUrl from './gate/gate-back.webp';
import frontUrl from './gate/gate-front.webp';
import { GATE_LIVE_HTML } from './gate/gateLiveHtml';

/**
 * Decorative 3D-in-CSS scene for the staff login page: cars stop at the security
 * gate, the barrier lifts, they drive through. Plain CSS animation (no WebGL).
 *
 * Performance: the static scenery (ground, road, trees, booth, ...) is two flat
 * images rendered from the same camera, so the browser only has to sort the few
 * moving 3D layers (cars, barrier arm, lights) each frame instead of ~500.
 * The "reduce motion" setting shows a still frame.
 */
export function GateScene() {
  return (
    <div className="gb3" aria-hidden="true">
      <div className="gb3-box">
        <img className="gb3-back" src={backUrl} alt="" width={1600} height={600} decoding="async" draggable={false} />
        <div className="gb3-persp">
          {/* Static markup that ships with the app; no user data goes into it. */}
          <div className="gb3-stage" dangerouslySetInnerHTML={{ __html: GATE_LIVE_HTML }} />
        </div>
        <img className="gb3-front" src={frontUrl} alt="" width={36} height={32} decoding="async" draggable={false} />
      </div>
    </div>
  );
}
