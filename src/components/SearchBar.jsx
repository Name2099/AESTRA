
function SearchBar({ searchTerm, setSearchTerm }) {
  const handleSearch = (event) => {
    event.preventDefault();

    document.getElementById("discover")
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
  };

  return (
    <form
      className="search-section"
      id="search"
      onSubmit={handleSearch}
    >
      <p>FIND YOUR INSPIRATION</p>

      <span className="aestra-search-icon" aria-hidden="true">
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        >
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 5 5" />
        </svg>
      </span>

      <input
        type="search"
        placeholder="Search images, styles, ideas..."
        aria-label="Search images"
        enterKeyHint="search"
        value={searchTerm}
        onChange={(event) =>
          setSearchTerm(event.target.value)
        }
      />

      <button type="submit" aria-label="Search">
        <span className="aestra-search-desktop-text">
          Search
        </span>

        <span className="aestra-search-mobile-arrow">
          <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 12h16M14 6l6 6-6 6" />
          </svg>
        </span>
      </button>
    </form>
  );
}

export default SearchBar;
