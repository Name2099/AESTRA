
import { useState } from "react";
import SearchBar from "./SearchBar";
import Gallery from "./Gallery";

const exploreCategories = [
  "All",
  "Nature",
  "Fashion",
  "Architecture",
  "Travel",
  "Photography",
  "Art",
  "Interiors",
];

function Explore() {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");

  const handleCategoryClick = (category) => {
    setActiveCategory(category);
    setSearchTerm(category === "All" ? "" : category.toLowerCase());
  };

  const handleSearch = (value) => {
    setSearchTerm(value);
    setActiveCategory("All");
  };

  return (
    <main className="explore-page">
      <header className="explore-header">
        <p className="explore-eyebrow">
          AESTRA / VISUAL DISCOVERY
        </p>

        <h1>
          Explore <span>inspiration.</span>
        </h1>

        <p className="explore-subtitle">
          A universe of creativity, curated for your imagination.
          Discover images, ideas, and styles that move you.
        </p>
      </header>

      <div className="explore-search">
        <SearchBar
          searchTerm={searchTerm}
          setSearchTerm={handleSearch}
        />
      </div>

      <div className="explore-filters">
        {exploreCategories.map((category) => (
          <button
            key={category}
            type="button"
            className={
              activeCategory === category
                ? "explore-filter active"
                : "explore-filter"
            }
            onClick={() => handleCategoryClick(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <section className="explore-results">
        <div className="explore-results-heading">
          <h2>
            {activeCategory === "All"
              ? "Discover the extraordinary"
              : `${activeCategory} inspiration`}
          </h2>

          <span>CURATED VISUALS</span>
        </div>

        <Gallery searchTerm={searchTerm} />
      </section>
    </main>
  );
}

export default Explore;
