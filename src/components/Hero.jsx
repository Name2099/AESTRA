
import { Link } from "react-router-dom";

export default function Hero() {
  return (
    <section className="kukan-hero">
      <div className="kukan-top">
        <span>01 / VISUAL DISCOVERY</span>
        <span lang="ja">美の発見</span>
      </div>

      <div className="kukan-layout">
        <div className="kukan-copy">
          <h1>
              Discover a{" "}<br />
              world beyond{" "}<br />
              <span>ordinary.</span>
          </h1>

          <p>
            Explore extraordinary visuals, collect inspiration,
            and create your own creative world.
          </p>

          <div className="kukan-actions">
            <a href="#discover">
              Explore Collection <span>↗</span>
            </a>

            <Link to="/explore">
              Discover More →
            </Link>
          </div>
        </div>

        <figure className="kukan-art samurai-art">
          <div className="samurai-video-container">
            <video
              className="samurai-video"
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
            >
              <source
                src="/videos/samurai.mp4"
                type="video/mp4"
              />
            </video>

            <div className="samurai-overlay" />

            <div className="samurai-label">
              <span lang="ja">侍</span>
              <small>THE SILENT WARRIOR</small>
            </div>
          </div>

          <figcaption>
            <span>FIG. 01 — THE ART OF STILLNESS</span>
            <span lang="ja">静寂</span>
          </figcaption>
        </figure>
      </div>

      <div className="kukan-bottom">
        <span>CURATED FOR THE CURIOUS</span>

        <a href="#discover">
          SCROLL TO EXPLORE ↓
        </a>
      </div>
    </section>
  );
}
