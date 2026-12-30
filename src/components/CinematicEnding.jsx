
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

function CinematicEnding() {
  const sectionRef = useRef(null);
  const [visible, setVisible] = useState(() => !("IntersectionObserver" in window));

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  return (
    <footer
      ref={sectionRef}
      className={`cinematic-ending ${visible ? "is-visible" : ""}`}
    >
      <div className="ending-glow" aria-hidden="true" />

      <div className="ending-content">
        <p className="ending-eyebrow">
          AESTRA — THE ART OF DISCOVERY
        </p>

        <h2 className="ending-title">
          Endless
          <span> inspiration.</span>
        </h2>

        <p className="ending-description">
          Discover what moves you.
          <br />
          Create what inspires others.
        </p>

        <Link to="/explore" className="ending-explore">
          Explore More <span aria-hidden="true">↗</span>
        </Link>
      </div>

      <div className="ending-bottom">
        <Link to="/" className="ending-brand">
          AESTRA<span>.</span>
        </Link>

        <p>
          © {new Date().getFullYear()} AESTRA
          <span className="ending-separator"> · </span>
          Images via{" "}
          <a
            href="https://pixabay.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Pixabay
          </a>
        </p>

        <button
          type="button"
          className="ending-top"
          onClick={scrollToTop}
          aria-label="Back to top"
        >
          ↑
        </button>
      </div>
    </footer>
  );
}

export default CinematicEnding;
